-- Private ingest log for the scheduled edge function.
-- Tables live in schema ingest, which is not added to the Data API.
-- public.ingest_* functions are the only entry points. They are security
-- invoker and executable by service_role only, so anon cannot read the log
-- even by calling them. A session advisory lock does not survive the
-- Supabase pooler, so runs take a lease row instead.

create schema if not exists ingest;

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net;

revoke all on schema ingest from public, anon, authenticated;
grant usage on schema ingest to service_role;

create table ingest.source_runs (
  id uuid primary key default gen_random_uuid(),
  source_id text not null,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status text not null default 'running',
  http_status integer,
  items_seen integer not null default 0,
  items_new integer not null default 0,
  items_rated integer not null default 0,
  items_published integer not null default 0,
  items_skipped integer not null default 0,
  error text,
  constraint source_runs_source_id_check check (
    source_id in ('figma', 'cursor', 'linear', 'notion', 'claude')
  ),
  constraint source_runs_status_check check (
    status in ('running', 'ok', 'empty', 'error', 'capped')
  ),
  constraint source_runs_counts_check check (
    items_seen >= 0
    and items_new >= 0
    and items_rated >= 0
    and items_published >= 0
    and items_skipped >= 0
  )
);

create index source_runs_source_started_idx
  on ingest.source_runs (source_id, started_at desc);

create table ingest.items (
  source_key text primary key,
  tool_id text not null,
  canonical_url text not null,
  guid text,
  title_raw text not null,
  body_raw text not null,
  published_at timestamptz not null,
  status text not null default 'pending',
  skip_reason text,
  error text,
  attempt_count integer not null default 0,
  model text,
  ai_result jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint items_tool_id_check check (
    tool_id in ('figma', 'cursor', 'linear', 'notion', 'claude')
  ),
  constraint items_status_check check (
    status in ('pending', 'published', 'skipped', 'error')
  ),
  constraint items_attempt_count_check check (attempt_count >= 0),
  constraint items_title_len_check check (char_length(title_raw) between 1 and 500),
  constraint items_body_len_check check (char_length(body_raw) <= 20000),
  constraint items_url_len_check check (char_length(canonical_url) between 1 and 2000)
);

create table ingest.ai_usage (
  usage_date date primary key,
  calls integer not null default 0,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  updated_at timestamptz not null default now(),
  constraint ai_usage_calls_check check (calls >= 0),
  constraint ai_usage_tokens_check check (input_tokens >= 0 and output_tokens >= 0)
);

create table ingest.run_lock (
  id integer primary key default 1,
  owner uuid,
  locked_until timestamptz not null default '-infinity',
  constraint run_lock_singleton_check check (id = 1)
);

insert into ingest.run_lock (id) values (1);

alter table ingest.source_runs enable row level security;
alter table ingest.items enable row level security;
alter table ingest.ai_usage enable row level security;
alter table ingest.run_lock enable row level security;

revoke all on ingest.source_runs, ingest.items, ingest.ai_usage, ingest.run_lock
  from public, anon, authenticated;
grant select, insert, update on ingest.source_runs, ingest.items, ingest.ai_usage, ingest.run_lock
  to service_role;

comment on schema ingest is
  'Service-role ingest log. Do not add this schema to the Data API exposed schemas.';

-- Lease instead of pg_try_advisory_lock: the pooler drops session locks.
create or replace function public.ingest_try_lock(p_owner uuid, p_lease_seconds integer)
returns boolean
language plpgsql
security invoker
set search_path = ingest, public, pg_temp
as $fn$
declare
  got uuid;
begin
  if p_lease_seconds < 1 or p_lease_seconds > 120 then
    raise exception 'lease out of range';
  end if;

  update ingest.run_lock
  set owner = p_owner,
      locked_until = now() + make_interval(secs => p_lease_seconds)
  where id = 1
    and (locked_until < now() or owner = p_owner)
  returning owner into got;

  return got = p_owner;
end;
$fn$;

create or replace function public.ingest_unlock(p_owner uuid)
returns void
language plpgsql
security invoker
set search_path = ingest, public, pg_temp
as $fn$
begin
  update ingest.run_lock
  set owner = null,
      locked_until = '-infinity'
  where id = 1
    and owner = p_owner;
end;
$fn$;

create or replace function public.ingest_start_run(p_source_id text)
returns uuid
language plpgsql
security invoker
set search_path = ingest, public, pg_temp
as $fn$
declare
  new_id uuid;
begin
  if p_source_id not in ('figma', 'cursor', 'linear', 'notion', 'claude') then
    raise exception 'unknown source';
  end if;

  insert into ingest.source_runs (source_id, status)
  values (p_source_id, 'running')
  returning id into new_id;

  return new_id;
end;
$fn$;

create or replace function public.ingest_finish_run(
  p_id uuid,
  p_status text,
  p_http_status integer,
  p_items_seen integer,
  p_items_new integer,
  p_items_rated integer,
  p_items_published integer,
  p_items_skipped integer,
  p_error text
)
returns void
language plpgsql
security invoker
set search_path = ingest, public, pg_temp
as $fn$
begin
  if p_status not in ('ok', 'empty', 'error', 'capped') then
    raise exception 'bad run status';
  end if;
  if p_items_seen < 0 or p_items_seen > 10000
    or p_items_new < 0 or p_items_new > 10000
    or p_items_rated < 0 or p_items_rated > 100
    or p_items_published < 0 or p_items_published > 100
    or p_items_skipped < 0 or p_items_skipped > 100
  then
    raise exception 'bad run counts';
  end if;

  update ingest.source_runs
  set status = p_status,
      finished_at = now(),
      http_status = p_http_status,
      items_seen = p_items_seen,
      items_new = p_items_new,
      items_rated = p_items_rated,
      items_published = p_items_published,
      items_skipped = p_items_skipped,
      error = left(p_error, 500)
  where id = p_id
    and status = 'running';
end;
$fn$;

-- Keys that must not be sent to the model again.
create or replace function public.ingest_terminal_keys(p_keys text[])
returns text[]
language sql
security invoker
stable
set search_path = ingest, public, pg_temp
as $fn$
  select coalesce(array_agg(k), '{}')
  from unnest(coalesce(p_keys, '{}')) as k
  where exists (
    select 1 from public.updates u where u.source_key = k
  )
  or exists (
    select 1
    from ingest.items i
    where i.source_key = k
      and (i.status in ('published', 'skipped') or i.attempt_count >= 2)
  );
$fn$;

create or replace function public.ingest_save_item(
  p_source_key text,
  p_tool_id text,
  p_canonical_url text,
  p_guid text,
  p_title_raw text,
  p_body_raw text,
  p_published_at timestamptz
)
returns void
language plpgsql
security invoker
set search_path = ingest, public, pg_temp
as $fn$
begin
  if p_tool_id not in ('figma', 'cursor', 'linear', 'notion', 'claude') then
    raise exception 'unknown tool';
  end if;
  if char_length(p_source_key) < 8 or char_length(p_source_key) > 80 then
    raise exception 'bad source key';
  end if;

  insert into ingest.items (
    source_key,
    tool_id,
    canonical_url,
    guid,
    title_raw,
    body_raw,
    published_at,
    status
  ) values (
    p_source_key,
    p_tool_id,
    left(p_canonical_url, 2000),
    left(p_guid, 500),
    left(p_title_raw, 500),
    left(p_body_raw, 20000),
    p_published_at,
    'pending'
  )
  on conflict (source_key) do update
  set canonical_url = excluded.canonical_url,
      guid = excluded.guid,
      title_raw = excluded.title_raw,
      body_raw = excluded.body_raw,
      published_at = excluded.published_at,
      status = 'pending',
      error = null,
      updated_at = now()
  where ingest.items.status in ('pending', 'error')
    and ingest.items.attempt_count < 2;
end;
$fn$;

create or replace function public.ingest_set_item(
  p_source_key text,
  p_status text,
  p_skip_reason text,
  p_error text,
  p_model text,
  p_ai jsonb,
  p_increment_attempt boolean
)
returns void
language plpgsql
security invoker
set search_path = ingest, public, pg_temp
as $fn$
begin
  if p_status not in ('pending', 'published', 'skipped', 'error') then
    raise exception 'bad item status';
  end if;

  update ingest.items
  set status = p_status,
      skip_reason = left(p_skip_reason, 300),
      error = left(p_error, 500),
      model = coalesce(p_model, model),
      ai_result = p_ai,
      attempt_count = attempt_count + case when p_increment_attempt then 1 else 0 end,
      updated_at = now()
  where source_key = p_source_key
    and status in ('pending', 'error');
end;
$fn$;

-- Returns the new call count, or null when the UTC day is already at p_max.
create or replace function public.ingest_reserve_ai_call(p_max integer)
returns integer
language plpgsql
security invoker
set search_path = ingest, public, pg_temp
as $fn$
declare
  n integer;
  day date := (timezone('utc', now()))::date;
begin
  if p_max < 1 or p_max > 20 then
    raise exception 'max calls out of range';
  end if;

  insert into ingest.ai_usage as u (usage_date, calls)
  values (day, 1)
  on conflict (usage_date) do update
  set calls = u.calls + 1,
      updated_at = now()
  where u.calls < p_max
  returning calls into n;

  return n;
end;
$fn$;

create or replace function public.ingest_release_ai_call()
returns void
language plpgsql
security invoker
set search_path = ingest, public, pg_temp
as $fn$
begin
  update ingest.ai_usage
  set calls = greatest(calls - 1, 0),
      updated_at = now()
  where usage_date = (timezone('utc', now()))::date
    and calls > 0;
end;
$fn$;

create or replace function public.ingest_add_ai_tokens(p_input integer, p_output integer)
returns void
language plpgsql
security invoker
set search_path = ingest, public, pg_temp
as $fn$
begin
  if p_input < 0 or p_output < 0 or p_input > 100000 or p_output > 10000 then
    raise exception 'token count out of range';
  end if;

  update ingest.ai_usage
  set input_tokens = input_tokens + p_input,
      output_tokens = output_tokens + p_output,
      updated_at = now()
  where usage_date = (timezone('utc', now()))::date;
end;
$fn$;

revoke all on function public.ingest_try_lock(uuid, integer) from public, anon, authenticated;
revoke all on function public.ingest_unlock(uuid) from public, anon, authenticated;
revoke all on function public.ingest_start_run(text) from public, anon, authenticated;
revoke all on function public.ingest_finish_run(uuid, text, integer, integer, integer, integer, integer, integer, text) from public, anon, authenticated;
revoke all on function public.ingest_terminal_keys(text[]) from public, anon, authenticated;
revoke all on function public.ingest_save_item(text, text, text, text, text, text, timestamptz) from public, anon, authenticated;
revoke all on function public.ingest_set_item(text, text, text, text, text, jsonb, boolean) from public, anon, authenticated;
revoke all on function public.ingest_reserve_ai_call(integer) from public, anon, authenticated;
revoke all on function public.ingest_release_ai_call() from public, anon, authenticated;
revoke all on function public.ingest_add_ai_tokens(integer, integer) from public, anon, authenticated;

grant execute on function public.ingest_try_lock(uuid, integer) to service_role;
grant execute on function public.ingest_unlock(uuid) to service_role;
grant execute on function public.ingest_start_run(text) to service_role;
grant execute on function public.ingest_finish_run(uuid, text, integer, integer, integer, integer, integer, integer, text) to service_role;
grant execute on function public.ingest_terminal_keys(text[]) to service_role;
grant execute on function public.ingest_save_item(text, text, text, text, text, text, timestamptz) to service_role;
grant execute on function public.ingest_set_item(text, text, text, text, text, jsonb, boolean) to service_role;
grant execute on function public.ingest_reserve_ai_call(integer) to service_role;
grant execute on function public.ingest_add_ai_tokens(integer, integer) to service_role;
grant execute on function public.ingest_release_ai_call() to service_role;

comment on function public.ingest_try_lock(uuid, integer) is
  'Service-role only. Lease the single ingest run slot.';
comment on function public.ingest_reserve_ai_call(integer) is
  'Service-role only. Reserve one model call for the UTC day, or return null at the cap.';
