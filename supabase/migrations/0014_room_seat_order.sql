alter table public.players
  add column if not exists seat_order integer;

-- Initialize the room roster's order from the current join order. Game rows and
-- finished game snapshots remain untouched.
with ranked_players as (
  select
    p.id,
    row_number() over (partition by p.room_id order by p.joined_at, p.id) - 1 as seat_order
  from public.players p
)
update public.players p
set seat_order = ranked_players.seat_order
from ranked_players
where p.id = ranked_players.id and p.seat_order is null;

alter table public.players
  alter column seat_order set not null;

create index if not exists players_room_seat_order_idx
  on public.players (room_id, seat_order, id);

create or replace function public.assign_player_seat_order()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.seat_order is null then
    -- Serialize appends for a room so simultaneous joins cannot take the same
    -- final position. Room mutations already lock this row in their RPCs.
    perform 1 from public.rooms r where r.id = new.room_id for update;
    select coalesce(max(p.seat_order), -1) + 1
      into new.seat_order
    from public.players p
    where p.room_id = new.room_id;
  end if;
  return new;
end;
$$;

drop trigger if exists players_assign_seat_order on public.players;
create trigger players_assign_seat_order
before insert on public.players
for each row execute function public.assign_player_seat_order();

create or replace function public.lobby_view_json(p_room_id uuid, p_player_id uuid)
returns jsonb
language sql
stable
set search_path = public
as $$
  select jsonb_build_object(
    'room', (
      select jsonb_build_object('id', r.id, 'code', r.code, 'status', r.status, 'ruleset_id', r.ruleset_id, 'created_at', r.created_at)
      from public.rooms r where r.id = p_room_id
    ),
    'current_player_id', p_player_id,
    'players', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'display_name', p.display_name, 'is_host', p.is_host,
        'is_ready', p.is_ready, 'is_bot', p.is_bot, 'joined_at', p.joined_at
      ) order by p.seat_order, p.id)
      from public.players p where p.room_id = p_room_id
    ), '[]'::jsonb),
    'game', (
      select jsonb_build_object(
        'id', g.id, 'ruleset_id', g.ruleset_id, 'ruleset_version', g.ruleset_version,
        'phase', g.phase, 'day_number', g.day_number, 'version', g.version,
        'public_state', g.public_state
      )
      from public.rooms r join public.games g on g.id = r.current_game_id
      where r.id = p_room_id
    ),
    'history', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', h.id, 'game_number', h.game_number, 'ruleset_id', h.ruleset_id,
        'ruleset_version', h.ruleset_version, 'day_number', h.day_number,
        'winner', h.winner, 'public_state', h.public_state, 'finished_at', h.finished_at
      ) order by h.game_number desc)
      from public.game_history h where h.room_id = p_room_id
    ), '[]'::jsonb)
  );
$$;

revoke all on function public.lobby_view_json(uuid, uuid) from public, anon, authenticated;
grant execute on function public.lobby_view_json(uuid, uuid) to service_role;

create or replace function public.load_room_context(
  p_code text,
  p_session_hash text,
  p_include_game boolean default false,
  p_include_players boolean default false,
  p_command_id uuid default null,
  p_rate_bucket text default null,
  p_rate_limit integer default null,
  p_rate_window integer default null
)
returns jsonb
language plpgsql
set search_path = public
as $$
declare
  v_rate record;
  v_room public.rooms%rowtype;
  v_player jsonb;
  v_game public.games%rowtype;
  v_result jsonb;
begin
  if p_rate_bucket is not null then
    select * into v_rate from public.consume_rate_limit(p_rate_bucket, p_rate_limit, p_rate_window);
    if not v_rate.allowed then
      return jsonb_build_object('rate_limited', true, 'retry_after_seconds', v_rate.retry_after_seconds);
    end if;
  end if;
  select * into v_room from public.rooms r where r.code = p_code;
  if not found then return jsonb_build_object('room', null); end if;

  select jsonb_build_object(
    'id', p.id, 'display_name', p.display_name, 'is_host', p.is_host,
    'is_ready', p.is_ready, 'is_bot', p.is_bot
  ) into v_player
  from public.players p
  where p.room_id = v_room.id and p.session_token_hash = p_session_hash
    and p.session_revoked_at is null and p.session_expires_at > now();
  v_result := jsonb_build_object(
    'room', jsonb_build_object('id', v_room.id, 'code', v_room.code, 'status', v_room.status, 'ruleset_id', v_room.ruleset_id),
    'player', v_player
  );
  if v_player is null then return v_result; end if;

  if p_include_game then
    select * into v_game from public.games g where g.id = v_room.current_game_id;
    if found then
      v_result := v_result || jsonb_build_object(
        'game', jsonb_build_object(
          'id', v_game.id, 'ruleset_id', v_game.ruleset_id, 'ruleset_version', v_game.ruleset_version,
          'phase', v_game.phase, 'day_number', v_game.day_number, 'version', v_game.version,
          'public_state', v_game.public_state, 'secret_state', v_game.secret_state,
          'random_seed', v_game.random_seed
        ),
        'command_seen', p_command_id is not null and exists (
          select 1 from public.game_events e where e.game_id = v_game.id and e.command_id = p_command_id
        )
      );
    end if;
  end if;
  if p_include_players then
    v_result := v_result || jsonb_build_object('players', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'display_name', p.display_name, 'is_host', p.is_host, 'is_bot', p.is_bot
      ) order by p.seat_order, p.id)
      from public.players p
      where p.room_id = v_room.id and p.session_revoked_at is null and p.session_expires_at > now()
    ), '[]'::jsonb));
  end if;
  return v_result;
end;
$$;

revoke all on function public.load_room_context(text, text, boolean, boolean, uuid, text, integer, integer) from public, anon, authenticated;
grant execute on function public.load_room_context(text, text, boolean, boolean, uuid, text, integer, integer) to service_role;

create or replace function public.reorder_room_players(
  p_room_id uuid,
  p_host_player_id uuid,
  p_player_ids uuid[]
)
returns void
language plpgsql
set search_path = public
as $$
declare
  room_status text;
  host_valid boolean;
  active_count integer;
begin
  select r.status into room_status
  from public.rooms r where r.id = p_room_id for update;
  if room_status not in ('lobby', 'finished') then
    raise exception using errcode = 'P0001', message = 'ROOM_NOT_REORDERABLE';
  end if;

  select p.is_host into host_valid
  from public.players p
  where p.id = p_host_player_id and p.room_id = p_room_id and p.is_bot = false
    and p.session_revoked_at is null and p.session_expires_at > now();
  if host_valid is distinct from true then
    raise exception using errcode = '42501', message = 'HOST_REQUIRED';
  end if;

  select count(*)::integer into active_count
  from public.players p where p.room_id = p_room_id;
  if cardinality(p_player_ids) is distinct from active_count
    or exists (
      select 1 from unnest(p_player_ids) requested(player_id)
      group by requested.player_id having count(*) > 1
    )
    or exists (
      select 1 from unnest(p_player_ids) requested(player_id)
      where not exists (
        select 1 from public.players p
        where p.id = requested.player_id and p.room_id = p_room_id
      )
    ) then
    raise exception using errcode = 'P0001', message = 'ROSTER_CHANGED';
  end if;

  update public.players p
  set seat_order = requested.position - 1
  from unnest(p_player_ids) with ordinality requested(player_id, position)
  where p.id = requested.player_id and p.room_id = p_room_id;
end;
$$;

revoke all on function public.reorder_room_players(uuid, uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.reorder_room_players(uuid, uuid, uuid[]) to service_role;
