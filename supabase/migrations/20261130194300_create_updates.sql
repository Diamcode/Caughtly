-- Public catalog of tool updates.
-- Reads are anonymous. Writes come later from a server job using the service
-- role, which bypasses RLS. This migration does not grant write access.

create table public.updates (
  id uuid primary key default gen_random_uuid(),
  source_key text not null,
  tool_id text not null,
  tool_name text not null,
  title text not null,
  summary text not null,
  body text not null,
  published_at date not null,
  published_hour smallint not null,
  impact text not null,
  for_you jsonb not null default '{}'::jsonb,
  changes text[] not null default '{}',
  steps text[],
  prompt text,
  source_url text not null,
  relevance jsonb not null default '{}'::jsonb,
  roles text[] not null default '{}',
  tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint updates_source_key_key unique (source_key),
  constraint updates_published_hour_check check (published_hour between 0 and 23),
  constraint updates_impact_check check (impact in ('Big', 'Useful', 'Minor')),
  constraint updates_tool_id_check check (
    tool_id in (
      'chatgpt',
      'claude',
      'figma',
      'cursor',
      'midjourney',
      'notion',
      'linear',
      'github-copilot'
    )
  ),
  constraint updates_roles_check check (
    roles <@ array['designer', 'engineer', 'product', 'founder', 'other']::text[]
  ),
  constraint updates_for_you_object_check check (jsonb_typeof(for_you) = 'object'),
  constraint updates_relevance_object_check check (jsonb_typeof(relevance) = 'object')
);

create index updates_published_at_idx on public.updates (published_at desc);

create index updates_tool_id_idx on public.updates (tool_id);

alter table public.updates enable row level security;

revoke all on table public.updates from public, anon, authenticated;

grant usage on schema public to anon, authenticated;

grant select on table public.updates to anon, authenticated;

-- using (true) is only for this public catalog and must not be copied to user-owned tables.
create policy "updates are publicly readable"
  on public.updates
  for select
  to anon, authenticated
  using (true);

comment on policy "updates are publicly readable" on public.updates is
  'using (true) is only for this public catalog and must not be copied to user-owned tables.';
