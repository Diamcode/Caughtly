-- Apply by hand in the SQL editor. Do not db push.
-- Existing rows keep importance null. No backfill.

alter table public.updates
  add column if not exists importance smallint;

alter table public.updates
  drop constraint if exists updates_importance_check;

alter table public.updates
  add constraint updates_importance_check
  check (importance is null or importance between 0 and 100);

comment on column public.updates.importance is
  'General importance 0-100 from the same rating call. Null on rows written before this column.';

alter table public.updates
  drop constraint if exists updates_roles_check;

alter table public.updates
  add constraint updates_roles_check
  check (
    roles <@ array[
      'designer', 'engineer', 'product', 'founder', 'marketing', 'other'
    ]::text[]
  );
