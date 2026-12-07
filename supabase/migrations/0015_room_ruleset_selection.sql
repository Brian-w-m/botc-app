create or replace function public.select_room_ruleset(
  p_room_id uuid,
  p_host_player_id uuid,
  p_ruleset_id text
)
returns void
language plpgsql
set search_path = public
as $$
declare
  room_status text;
  host_valid boolean;
begin
  select r.status into room_status
  from public.rooms r where r.id = p_room_id for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'ROOM_NOT_FOUND';
  end if;
  if room_status not in ('lobby', 'finished') then
    raise exception using errcode = 'P0001', message = 'ROOM_NOT_SELECTABLE';
  end if;

  select p.is_host into host_valid
  from public.players p
  where p.id = p_host_player_id and p.room_id = p_room_id and p.is_bot = false
    and p.session_revoked_at is null and p.session_expires_at > now();
  if host_valid is distinct from true then
    raise exception using errcode = '42501', message = 'HOST_REQUIRED';
  end if;

  update public.rooms
  set ruleset_id = p_ruleset_id, updated_at = now()
  where id = p_room_id;
end;
$$;

revoke all on function public.select_room_ruleset(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.select_room_ruleset(uuid, uuid, text) to service_role;
