-- Daily retention for the ingest pipeline.
--
-- The function lives in schema ingest, which is not in the Data API.
-- pg_cron runs it as postgres (the migration owner) with a plain SELECT.
-- No service-role key and no HTTP call are involved.
--
-- Re-ingest is impossible after a delete. The feed window is 14 days
-- (LOOKBACK_MS in supabase/functions/ingest-updates/constants.ts).
-- public.updates is kept for 40 days and ingest.items for 30 days from
-- first seen, and 40 > 30 > 14. A removed updates row is already outside
-- the window, and its ingest.items row outlives that window too, so
-- source_key dedupe still sees it if the catalog row goes first.
-- Pending items whose published_at is still inside those 14 days are
-- kept even when created_at is older than 30 days.

create or replace function ingest.cleanup()
returns table (
  updates_deleted bigint,
  items_deleted bigint,
  source_runs_deleted bigint,
  ai_usage_deleted bigint
)
language plpgsql
security invoker
set search_path = ''
as $fn$
declare
  v_updates bigint;
  v_items bigint;
  v_runs bigint;
  v_usage bigint;
begin
  delete from public.updates
  where published_at < (current_date - 40);
  get diagnostics v_updates = row_count;

  delete from ingest.items
  where created_at < (pg_catalog.now() + pg_catalog.make_interval(days => -30))
    and not (
      status = 'pending'
      and published_at >= (pg_catalog.now() + pg_catalog.make_interval(days => -14))
    );
  get diagnostics v_items = row_count;

  delete from ingest.source_runs
  where started_at < (pg_catalog.now() + pg_catalog.make_interval(days => -30));
  get diagnostics v_runs = row_count;

  delete from ingest.ai_usage
  where usage_date < (current_date - 30);
  get diagnostics v_usage = row_count;

  return query
  select v_updates, v_items, v_runs, v_usage;
end;
$fn$;

revoke all on function ingest.cleanup() from public, anon, authenticated;

comment on function ingest.cleanup() is
  'Postgres cron only. Deletes catalog rows older than 40 days and ingest logs older than 30 days. Pending items still inside the 14-day feed window are kept. 40 > 30 > 14, so a deleted updates row cannot be ingested again.';
