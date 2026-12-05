-- Allow the ingest job to record ChatGPT, GitHub Copilot, and Grok Bot.
-- public.updates already allowed the first two. Midjourney stays on the
-- catalog check only: there is no server-readable source for it.
-- This file does not schedule cron and does not set a secret.

alter table public.updates drop constraint updates_tool_id_check;
alter table public.updates add constraint updates_tool_id_check check (
  tool_id in (
    'chatgpt',
    'claude',
    'figma',
    'cursor',
    'midjourney',
    'notion',
    'linear',
    'github-copilot',
    'grokbot'
  )
);

alter table ingest.source_runs drop constraint source_runs_source_id_check;
alter table ingest.source_runs add constraint source_runs_source_id_check check (
  source_id in (
    'figma',
    'cursor',
    'linear',
    'notion',
    'claude',
    'chatgpt',
    'github-copilot',
    'grokbot'
  )
);

alter table ingest.items drop constraint items_tool_id_check;
alter table ingest.items add constraint items_tool_id_check check (
  tool_id in (
    'figma',
    'cursor',
    'linear',
    'notion',
    'claude',
    'chatgpt',
    'github-copilot',
    'grokbot'
  )
);

create or replace function public.ingest_start_run(p_source_id text)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $fn$
declare
  new_id uuid;
begin
  if p_source_id not in (
    'figma',
    'cursor',
    'linear',
    'notion',
    'claude',
    'chatgpt',
    'github-copilot',
    'grokbot'
  ) then
    raise exception 'unknown source';
  end if;

  insert into ingest.source_runs (source_id, status)
  values (p_source_id, 'running')
  returning id into new_id;

  return new_id;
end;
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
set search_path = ''
as $fn$
begin
  if p_tool_id not in (
    'figma',
    'cursor',
    'linear',
    'notion',
    'claude',
    'chatgpt',
    'github-copilot',
    'grokbot'
  ) then
    raise exception 'unknown tool';
  end if;
  if pg_catalog.char_length(p_source_key) < 8 or pg_catalog.char_length(p_source_key) > 80 then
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
    pg_catalog.left(p_canonical_url, 2000),
    pg_catalog.left(p_guid, 500),
    pg_catalog.left(p_title_raw, 500),
    pg_catalog.left(p_body_raw, 20000),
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
      updated_at = pg_catalog.now()
  where ingest.items.status in ('pending', 'error')
    and ingest.items.attempt_count < 2;
end;
$fn$;
