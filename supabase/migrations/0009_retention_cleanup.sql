-- Data retention: delete rooms (and, via ON DELETE CASCADE, their players,
-- games, game_events and game_history) once they have been inactive for 30
-- days. Runs monthly inside the database with pg_cron.
--
-- If the extension cannot be created from a migration on your project, enable
-- pg_cron once in Dashboard -> Database -> Extensions and re-run this file.
create extension if not exists pg_cron;

-- Supports the outer scan of stale rooms.
create index if not exists rooms_updated_at_idx on public.rooms (updated_at);

-- A room is inactive when its creation, last update, newest game event and
-- newest player join are all older than the cutoff. Using the newest activity
-- (not the oldest) keeps long-lived rooms that keep restarting games.
create or replace function public.purge_inactive_rooms(
  p_older_than interval default interval '30 days',
  p_batch_size integer default 500
)
returns integer
language plpgsql
set search_path = public
as $$
declare
  cutoff timestamptz := now() - p_older_than;
  batch_deleted integer;
  total_deleted integer := 0;
begin
  if p_older_than < interval '1 day' or p_batch_size < 1 then
    raise exception 'Retention must be at least one day and batch size positive';
  end if;

  -- Batches cap the total work per run (20 x p_batch_size rooms); anything left
  -- over is picked up by the next monthly run. Note: a function runs as a single
  -- transaction, so all batches commit together at the end and deleted rows stay
  -- locked until then. That is fine here because stale rooms are not in use.
  for i in 1..20 loop
    with stale as (
      select r.id
      from public.rooms r
      where r.created_at < cutoff
        and r.updated_at < cutoff
        and not exists (
          select 1
          from public.games g
          join public.game_events e on e.game_id = g.id
          where g.room_id = r.id and e.created_at >= cutoff
        )
        and not exists (
          select 1 from public.players p
          where p.room_id = r.id and p.joined_at >= cutoff
        )
      limit p_batch_size
    )
    delete from public.rooms r
    using stale
    where r.id = stale.id;

    get diagnostics batch_deleted = row_count;
    total_deleted := total_deleted + batch_deleted;
    exit when batch_deleted < p_batch_size;
  end loop;

  -- Rate-limit windows are at most an hour; two days is generous.
  delete from public.rate_limit_buckets b
  where b.window_start < now() - interval '2 days';

  return total_deleted;
end;
$$;

revoke all on function public.purge_inactive_rooms(interval, integer) from public, anon, authenticated;
grant execute on function public.purge_inactive_rooms(interval, integer) to service_role;

-- Bucket cleanup now happens in the monthly job, so requests never pay for it.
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

  return query select
    current_count <= p_limit,
    greatest(1, ceil(extract(epoch from (bucket_start + make_interval(secs => p_window_seconds) - clock_timestamp())))::integer);
end;
$$;

revoke all on function public.consume_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_rate_limit(text, integer, integer) to service_role;

-- 00:00 UTC on the 1st of every month. Unschedule first so this migration can
-- be re-run safely.
select cron.unschedule(jobid) from cron.job where jobname = 'purge-inactive-rooms';
select cron.schedule(
  'purge-inactive-rooms',
  '0 0 1 * *',
  $$select public.purge_inactive_rooms()$$
);
