-- The restart function returns an output column named game_id. Qualify the
-- game_events column in the DELETE to avoid a PL/pgSQL name collision.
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

  -- Preserve the archived history, then clear the live event log for this run.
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
