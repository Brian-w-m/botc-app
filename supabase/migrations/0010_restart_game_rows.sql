-- Keep one games row per run and identify the active run explicitly.
alter table public.rooms add column if not exists current_game_id uuid;

update public.rooms r
set current_game_id = g.id
from public.games g
where g.room_id = r.id and r.current_game_id is null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'rooms_current_game_id_fkey'
      and conrelid = 'public.rooms'::regclass
  ) then
    alter table public.rooms
      add constraint rooms_current_game_id_fkey
      foreign key (current_game_id)
      references public.games(id)
      on delete set null;
  end if;
end;
$$;

alter table public.games drop constraint if exists games_room_id_key;
create index if not exists games_room_id_created_idx on public.games(room_id, created_at desc);

-- A restart retry receipt must outlive archival and deletion of game_events.
create table if not exists public.game_restart_commands (
  room_id uuid not null references public.rooms(id) on delete cascade,
  command_id uuid not null,
  game_id uuid not null references public.games(id) on delete cascade,
  game_version integer not null,
  created_at timestamptz not null default now(),
  primary key (room_id, command_id)
);

alter table public.game_restart_commands enable row level security;
revoke all on public.game_restart_commands from anon, authenticated;
grant select, insert, update, delete on public.game_restart_commands to service_role;

-- Reads that previously assumed exactly one games row now follow the room's
-- current_game_id pointer. Historical game rows remain available by id.
create or replace function public.lobby_view_json(p_room_id uuid, p_player_id uuid)
returns jsonb
language sql
stable
set search_path = public
as $$
  select jsonb_build_object(
    'room', (
      select jsonb_build_object('id', r.id, 'code', r.code, 'status', r.status, 'created_at', r.created_at)
      from public.rooms r where r.id = p_room_id
    ),
    'current_player_id', p_player_id,
    'players', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'display_name', p.display_name, 'is_host', p.is_host,
        'is_ready', p.is_ready, 'is_bot', p.is_bot, 'joined_at', p.joined_at
      ) order by p.joined_at)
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
    'room', jsonb_build_object('id', v_room.id, 'code', v_room.code, 'status', v_room.status),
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
      ) order by p.joined_at)
      from public.players p
      where p.room_id = v_room.id and p.session_revoked_at is null and p.session_expires_at > now()
    ), '[]'::jsonb));
  end if;
  return v_result;
end;
$$;

revoke all on function public.load_room_context(text, text, boolean, boolean, uuid, text, integer, integer) from public, anon, authenticated;
grant execute on function public.load_room_context(text, text, boolean, boolean, uuid, text, integer, integer) to service_role;

create or replace function public.start_room_game(
  p_room_id uuid,
  p_actor_player_id uuid,
  p_command_id uuid,
  p_ruleset_id text,
  p_ruleset_version text,
  p_min_players integer,
  p_max_players integer,
  p_phase text,
  p_day_number integer,
  p_public_state jsonb,
  p_secret_state jsonb,
  p_random_seed text
)
returns table (game_id uuid, game_version integer, duplicate boolean)
language plpgsql
set search_path = public
as $$
declare
  room_status text;
  existing_game_id uuid;
  actor_is_host boolean;
  player_count integer;
  new_game_id uuid;
begin
  select r.status, r.current_game_id into room_status, existing_game_id
  from public.rooms r where r.id = p_room_id for update;
  if not found then raise exception using errcode = 'P0001', message = 'ROOM_NOT_FOUND'; end if;
  if existing_game_id is not null then
    if exists (select 1 from public.game_events e where e.game_id = existing_game_id and e.command_id = p_command_id) then
      return query select existing_game_id, g.version, true from public.games g where g.id = existing_game_id;
      return;
    end if;
    raise exception using errcode = 'P0001', message = 'GAME_ALREADY_STARTED';
  end if;
  if room_status not in ('lobby', 'finished') then
    raise exception using errcode = 'P0001', message = 'ROOM_NOT_IN_LOBBY';
  end if;
  select p.is_host into actor_is_host from public.players p
  where p.id = p_actor_player_id and p.room_id = p_room_id and p.is_bot = false
    and p.session_revoked_at is null and p.session_expires_at > now();
  if actor_is_host is distinct from true then raise exception using errcode = '42501', message = 'HOST_REQUIRED'; end if;
  select count(*)::integer into player_count from public.players p
  where p.room_id = p_room_id and p.session_revoked_at is null and p.session_expires_at > now();
  if player_count < p_min_players then raise exception using errcode = 'P0001', message = 'NOT_ENOUGH_PLAYERS'; end if;
  if player_count > p_max_players then raise exception using errcode = 'P0001', message = 'TOO_MANY_PLAYERS'; end if;

  insert into public.games(room_id, ruleset_id, ruleset_version, phase, day_number, version,
    public_state, secret_state, random_seed)
  values (p_room_id, p_ruleset_id, p_ruleset_version, p_phase, p_day_number, 1,
    p_public_state, p_secret_state, p_random_seed)
  returning id into new_game_id;
  insert into public.game_events(game_id, command_id, version, actor_player_id, event_type, payload)
  values (new_game_id, p_command_id, 1, p_actor_player_id, 'GAME_STARTED',
    jsonb_build_object('public', jsonb_build_object('phase', p_phase, 'dayNumber', p_day_number)));
  update public.rooms set current_game_id = new_game_id, status = 'in_progress', updated_at = now()
  where id = p_room_id;
  return query select new_game_id, 1, false;
end;
$$;

revoke all on function public.start_room_game(uuid, uuid, uuid, text, text, integer, integer, text, integer, jsonb, jsonb, text) from public, anon, authenticated;
grant execute on function public.start_room_game(uuid, uuid, uuid, text, text, integer, integer, text, integer, jsonb, jsonb, text) to service_role;

create or replace function public.restart_room_game(
  p_room_id uuid,
  p_actor_player_id uuid,
  p_command_id uuid,
  p_ruleset_id text,
  p_ruleset_version text,
  p_min_players integer,
  p_max_players integer,
  p_phase text,
  p_day_number integer,
  p_public_state jsonb,
  p_secret_state jsonb,
  p_random_seed text
)
returns table (game_id uuid, game_version integer, duplicate boolean)
language plpgsql
set search_path = public
as $$
declare
  room_status text;
  actor_is_host boolean;
  player_count integer;
  existing_game_id uuid;
  current_version integer;
  new_version integer;
  prior_game_id uuid;
  prior_version integer;
  new_game_id uuid;
begin
  select r.status, r.current_game_id into room_status, existing_game_id
  from public.rooms r where r.id = p_room_id for update;
  if not found then raise exception using errcode = 'P0001', message = 'ROOM_NOT_FOUND'; end if;

  select c.game_id, c.game_version into prior_game_id, prior_version
  from public.game_restart_commands c where c.room_id = p_room_id and c.command_id = p_command_id;
  if found then return query select prior_game_id, prior_version, true; return; end if;

  select p.is_host into actor_is_host from public.players p
  where p.id = p_actor_player_id and p.room_id = p_room_id and p.is_bot = false
    and p.session_revoked_at is null and p.session_expires_at > now();
  if actor_is_host is distinct from true then raise exception using errcode = '42501', message = 'HOST_REQUIRED'; end if;
  if room_status is distinct from 'finished' then raise exception using errcode = 'P0001', message = 'GAME_NOT_FINISHED'; end if;
  if existing_game_id is null then raise exception using errcode = 'P0001', message = 'GAME_NOT_FOUND'; end if;
  select g.version into current_version from public.games g where g.id = existing_game_id and g.phase = 'finished' for update;
  if current_version is null then raise exception using errcode = 'P0001', message = 'GAME_NOT_FINISHED'; end if;

  select count(*)::integer into player_count from public.players p
  where p.room_id = p_room_id and p.session_revoked_at is null and p.session_expires_at > now();
  if player_count < p_min_players then raise exception using errcode = 'P0001', message = 'NOT_ENOUGH_PLAYERS'; end if;
  if player_count > p_max_players then raise exception using errcode = 'P0001', message = 'TOO_MANY_PLAYERS'; end if;

  insert into public.game_history(room_id, source_game_id, game_number, ruleset_id, ruleset_version,
    day_number, winner, public_state, events, started_at, finished_at)
  select g.room_id, g.id,
    coalesce((select max(h.game_number) + 1 from public.game_history h where h.room_id = g.room_id), 1),
    g.ruleset_id, g.ruleset_version, g.day_number, g.public_state ->> 'headline', g.public_state,
    coalesce((select jsonb_agg(jsonb_build_object('version', e.version, 'type', e.event_type,
      'payload', e.payload, 'createdAt', e.created_at) order by e.version)
      from public.game_events e where e.game_id = g.id), '[]'::jsonb),
    coalesce((select max(e.created_at) from public.game_events e where e.game_id = g.id
      and e.event_type in ('GAME_STARTED', 'GAME_RESTARTED')), g.created_at),
    coalesce(g.finished_at, now())
  from public.games g where g.id = existing_game_id and g.phase = 'finished';
  if not found then raise exception using errcode = 'P0001', message = 'GAME_NOT_FINISHED'; end if;

  -- The event log is copied before removal; the game row itself remains as
  -- the durable identity for this run and its archived history.
  delete from public.game_events e where e.game_id = existing_game_id;
  new_version := current_version + 1;
  insert into public.games(room_id, ruleset_id, ruleset_version, phase, day_number, version,
    public_state, secret_state, random_seed)
  values (p_room_id, p_ruleset_id, p_ruleset_version, p_phase, p_day_number, new_version,
    p_public_state, p_secret_state, p_random_seed)
  returning id into new_game_id;
  insert into public.game_events(game_id, command_id, version, actor_player_id, event_type, payload)
  values (new_game_id, p_command_id, new_version, p_actor_player_id, 'GAME_RESTARTED',
    jsonb_build_object('public', jsonb_build_object('phase', p_phase, 'dayNumber', p_day_number)));
  insert into public.game_restart_commands(room_id, command_id, game_id, game_version)
  values (p_room_id, p_command_id, new_game_id, new_version);
  update public.rooms set current_game_id = new_game_id, status = 'in_progress', updated_at = now()
  where id = p_room_id;
  return query select new_game_id, new_version, false;
end;
$$;

revoke all on function public.restart_room_game(uuid, uuid, uuid, text, text, integer, integer, text, integer, jsonb, jsonb, text) from public, anon, authenticated;
grant execute on function public.restart_room_game(uuid, uuid, uuid, text, text, integer, integer, text, integer, jsonb, jsonb, text) to service_role;
