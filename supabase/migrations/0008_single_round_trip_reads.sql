-- Collapse the API routes' sequential lookups (rooms -> players -> games -> ...)
-- into single RPC calls. Each PostgREST call is a full network round trip to the
-- database, so these functions cut most routes from 3-7 trips down to 1-2.

-- Rate-limit cleanup used to scan the whole table on every request. Run it on
-- roughly 1% of calls instead; expired buckets are harmless until removed.
create or replace function public.consume_rate_limit(
  p_bucket_key text,
  p_limit integer,
  p_window_seconds integer
)
returns table (allowed boolean, retry_after_seconds integer)
language plpgsql
set search_path = public
as $$
declare
  bucket_start timestamptz;
  current_count integer;
begin
  if p_limit < 1 or p_window_seconds < 1 then
    raise exception 'Rate limit and window must be positive';
  end if;

  bucket_start := to_timestamp(
    floor(extract(epoch from clock_timestamp()) / p_window_seconds) * p_window_seconds
  );

  insert into public.rate_limit_buckets as b(bucket_key, window_start, request_count)
  values (p_bucket_key, bucket_start, 1)
  on conflict (bucket_key, window_start)
  do update set request_count = b.request_count + 1
  returning request_count into current_count;

  if random() < 0.01 then
    delete from public.rate_limit_buckets b
    where b.window_start < now() - interval '2 days';
  end if;

  return query select
    current_count <= p_limit,
    greatest(1, ceil(extract(epoch from (bucket_start + make_interval(secs => p_window_seconds) - clock_timestamp())))::integer);
end;
$$;

revoke all on function public.consume_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_rate_limit(text, integer, integer) to service_role;

-- Everything the lobby screen shows, as one JSON document.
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
      from public.games g where g.room_id = p_room_id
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

-- GET /api/rooms/[code]: was 4 queries.
create or replace function public.get_lobby_view(p_code text, p_session_hash text)
returns jsonb
language plpgsql
stable
set search_path = public
as $$
declare
  v_room_id uuid;
  v_player_id uuid;
begin
  select r.id into v_room_id from public.rooms r where r.code = p_code;
  if v_room_id is null then
    return jsonb_build_object('status', 'room_not_found');
  end if;

  select p.id into v_player_id
  from public.players p
  where p.room_id = v_room_id and p.session_token_hash = p_session_hash
    and p.session_revoked_at is null and p.session_expires_at > now();
  if v_player_id is null then
    return jsonb_build_object('status', 'unauthorized');
  end if;

  return jsonb_build_object('status', 'ok', 'lobby', public.lobby_view_json(v_room_id, v_player_id));
end;
$$;

revoke all on function public.get_lobby_view(text, text) from public, anon, authenticated;
grant execute on function public.get_lobby_view(text, text) to service_role;

-- PATCH /api/rooms/[code]/ready: was 3 queries plus a client refetch of the lobby.
create or replace function public.set_player_ready(p_code text, p_session_hash text, p_ready boolean)
returns jsonb
language plpgsql
set search_path = public
as $$
declare
  v_room_id uuid;
  v_status text;
  v_player_id uuid;
begin
  select r.id, r.status into v_room_id, v_status from public.rooms r where r.code = p_code;
  if v_room_id is null then
    return jsonb_build_object('status', 'room_not_found');
  end if;
  if v_status not in ('lobby', 'finished') then
    return jsonb_build_object('status', 'locked');
  end if;

  update public.players p
  set is_ready = p_ready
  where p.room_id = v_room_id and p.session_token_hash = p_session_hash
    and p.session_revoked_at is null and p.session_expires_at > now()
  returning p.id into v_player_id;
  if v_player_id is null then
    return jsonb_build_object('status', 'unauthorized');
  end if;

  return jsonb_build_object('status', 'ok', 'lobby', public.lobby_view_json(v_room_id, v_player_id));
end;
$$;

revoke all on function public.set_player_ready(text, text, boolean) from public, anon, authenticated;
grant execute on function public.set_player_ready(text, text, boolean) to service_role;

-- Shared loader for the authenticated routes: optional rate limit, room, the
-- caller's player row, and optionally the game, the command idempotency check,
-- and the active player list. Replaces 2-5 sequential queries per route.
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
  if not found then
    return jsonb_build_object('room', null);
  end if;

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
  if v_player is null then
    return v_result;
  end if;

  if p_include_game then
    select * into v_game from public.games g where g.room_id = v_room.id;
    if found then
      v_result := v_result || jsonb_build_object(
        'game', jsonb_build_object(
          'id', v_game.id, 'ruleset_id', v_game.ruleset_id, 'ruleset_version', v_game.ruleset_version,
          'phase', v_game.phase, 'day_number', v_game.day_number, 'version', v_game.version,
          'public_state', v_game.public_state, 'secret_state', v_game.secret_state,
          'random_seed', v_game.random_seed
        ),
        'command_seen', p_command_id is not null and exists (
          select 1 from public.game_events e
          where e.game_id = v_game.id and e.command_id = p_command_id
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

-- POST /api/rooms/[code]/players: was rate limit + room lookup + join (3 queries).
create or replace function public.join_room_by_code(
  p_code text,
  p_display_name text,
  p_session_token_hash text,
  p_session_expires_at timestamptz,
  p_rate_bucket text,
  p_rate_limit integer,
  p_rate_window integer
)
returns jsonb
language plpgsql
set search_path = public
as $$
declare
  v_rate record;
  v_room_id uuid;
  v_status text;
  v_player_id uuid;
begin
  select * into v_rate from public.consume_rate_limit(p_rate_bucket, p_rate_limit, p_rate_window);
  if not v_rate.allowed then
    return jsonb_build_object('status', 'rate_limited', 'retry_after_seconds', v_rate.retry_after_seconds);
  end if;

  select r.id, r.status into v_room_id, v_status from public.rooms r where r.code = p_code;
  if v_room_id is null then
    return jsonb_build_object('status', 'room_not_found');
  end if;
  if v_status not in ('lobby', 'finished') then
    return jsonb_build_object('status', 'not_joinable');
  end if;

  begin
    v_player_id := public.join_room_lobby(v_room_id, p_display_name, p_session_token_hash, p_session_expires_at);
  exception
    when unique_violation then
      return jsonb_build_object('status', 'name_taken');
  end;

  return jsonb_build_object('status', 'ok', 'room_id', v_room_id, 'player_id', v_player_id);
end;
$$;

revoke all on function public.join_room_by_code(text, text, text, timestamptz, text, integer, integer) from public, anon, authenticated;
grant execute on function public.join_room_by_code(text, text, text, timestamptz, text, integer, integer) to service_role;

-- POST /api/rooms: room + host inserts in one transaction (was 2 queries, plus a
-- compensating delete on failure). A room-code collision raises 23505 for retry.
create or replace function public.create_room_with_host(
  p_code text,
  p_host_name text,
  p_session_token_hash text,
  p_session_expires_at timestamptz
)
returns uuid
language plpgsql
set search_path = public
as $$
declare
  v_room_id uuid;
begin
  insert into public.rooms(code, host_display_name, status)
  values (p_code, p_host_name, 'lobby')
  returning id into v_room_id;

  insert into public.players(room_id, display_name, session_token_hash, session_expires_at, is_host)
  values (v_room_id, p_host_name, p_session_token_hash, p_session_expires_at, true);

  return v_room_id;
end;
$$;

revoke all on function public.create_room_with_host(text, text, text, timestamptz) from public, anon, authenticated;
grant execute on function public.create_room_with_host(text, text, text, timestamptz) to service_role;
