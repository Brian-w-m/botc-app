alter table public.players
  add column if not exists avatar jsonb;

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
        'is_ready', p.is_ready, 'is_bot', p.is_bot, 'avatar', p.avatar, 'joined_at', p.joined_at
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

create or replace function public.set_player_avatar(p_code text, p_session_hash text, p_avatar jsonb)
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
  set avatar = p_avatar
  where p.room_id = v_room_id and p.session_token_hash = p_session_hash
    and p.session_revoked_at is null and p.session_expires_at > now()
  returning p.id into v_player_id;
  if v_player_id is null then
    return jsonb_build_object('status', 'unauthorized');
  end if;

  return jsonb_build_object('status', 'ok', 'lobby', public.lobby_view_json(v_room_id, v_player_id));
end;
$$;

revoke all on function public.set_player_avatar(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.set_player_avatar(text, text, jsonb) to service_role;
