-- Apply by hand in the SQL editor. Do not db push.
-- Raises the UTC-day model-call cap from 20 to 40.
-- Does not retry failed items and does not change grants.

create or replace function public.ingest_reserve_ai_call()
returns integer
language plpgsql
security invoker
set search_path = ''
as $fn$
declare
  n integer;
  day date := (pg_catalog.timezone('utc', pg_catalog.now()))::date;
begin
  insert into ingest.ai_usage as u (usage_date, calls)
  values (day, 1)
  on conflict (usage_date) do update
  set calls = u.calls + 1,
      updated_at = pg_catalog.now()
  where u.calls < 40
  returning calls into n;

  return n;
end;
$fn$;

comment on function public.ingest_reserve_ai_call() is
  'Service-role only. Reserve one model call for the UTC day, or return null at 40.';
