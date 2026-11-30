import { isToolId } from '@/lib/prefs';
import { supabase } from '@/lib/supabase';

import type { Impact, Role, Update } from './types';

const ROLES: readonly Role[] = [
  'designer',
  'engineer',
  'product',
  'founder',
  'other',
];

const IMPACTS: readonly Impact[] = ['Big', 'Useful', 'Minor'];

type UpdateRow = {
  source_key: string;
  tool_id: string;
  tool_name: string;
  title: string;
  summary: string;
  body: string;
  published_at: string;
  published_hour: number;
  impact: string;
  for_you: unknown;
  changes: string[] | null;
  steps: string[] | null;
  prompt: string | null;
  source_url: string;
  relevance: unknown;
  roles: string[] | null;
  tags: string[] | null;
};

export const DEFAULT_ROLE: Role = 'designer';

/** Newest first, capped so a future ingest can't dump an unbounded catalog. */
export async function fetchUpdates(): Promise<Update[]> {
  if (!supabase) {
    throw new Error(
      'Supabase is not configured. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY.'
    );
  }

  const { data, error } = await supabase
    .from('updates')
    .select(
      'source_key, tool_id, tool_name, title, summary, body, published_at, published_hour, impact, for_you, changes, steps, prompt, source_url, relevance, roles, tags'
    )
    .order('published_at', { ascending: false })
    .order('published_hour', { ascending: true })
    .limit(200);

  if (error) {
    throw new Error(error.message);
  }

  return ((data ?? []) as UpdateRow[])
    .map(toUpdate)
    .filter((update): update is Update => update !== null);
}

export function firstUpdateIso(items: Update[]): string | null {
  if (items.length === 0) return null;
  return items.reduce(
    (min, update) => (update.publishedAt < min ? update.publishedAt : min),
    items[0].publishedAt
  );
}

export function getUpdateById(items: Update[], id: string): Update | undefined {
  return items.find((update) => update.id === id);
}

export function getUpdatesGroupedByDate(
  items: Update[]
): { date: string; items: Update[] }[] {
  const byDate = new Map<string, Update[]>();

  for (const update of items) {
    const list = byDate.get(update.publishedAt) ?? [];
    list.push(update);
    byDate.set(update.publishedAt, list);
  }

  return Array.from(byDate.entries())
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .map(([date, grouped]) => ({ date, items: grouped }));
}

/** Role-filtered briefing for a day. Big → Useful → Minor, then relevance. Max 5. */
export function getBriefingForDay(
  items: Update[],
  isoDate: string,
  role: Role,
  limit = 5
): Update[] {
  return items
    .filter((update) => {
      if (update.publishedAt !== isoDate) return false;
      if (role === 'other') return true;
      return update.roles.includes(role) || Boolean(update.forYou[role]);
    })
    .sort(
      (a, b) =>
        impactRank(b.impact) - impactRank(a.impact) ||
        (b.relevance[role] ?? 0) - (a.relevance[role] ?? 0)
    )
    .slice(0, limit);
}

/** Next item in the same day's briefing after this update (same role order). */
export function getNextInBriefing(
  items: Update[],
  updateId: string,
  role: Role
): Update | undefined {
  const current = getUpdateById(items, updateId);
  if (!current) return undefined;
  const dayList = getBriefingForDay(items, current.publishedAt, role, 5);
  const index = dayList.findIndex((update) => update.id === updateId);
  if (index < 0 || index >= dayList.length - 1) return undefined;
  return dayList[index + 1];
}

export function formatTimeAgo(
  publishedAt: string,
  publishedHour: number,
  now = new Date()
): string {
  const published = new Date(`${publishedAt}T00:00:00`);
  published.setHours(publishedHour, 0, 0, 0);

  const diffMs = Math.max(0, now.getTime() - published.getTime());
  const hours = Math.floor(diffMs / (1000 * 60 * 60));

  if (hours < 1) return 'now';
  if (hours < 24) return `${hours}h`;

  const days = Math.floor(hours / 24);
  return days === 1 ? '1d' : `${days}d`;
}

export function roleLabel(role: Role): string {
  const labels: Record<Role, string> = {
    designer: 'Designer',
    engineer: 'Engineer',
    product: 'Product',
    founder: 'Founder',
    other: 'Other',
  };
  return labels[role];
}

export function briefingSummary(count: number, role: Role): string {
  const label = roleLabel(role).toLowerCase();
  if (count === 0) return '';
  if (count === 1) return `1 thing changed for ${label}s today.`;
  return `${count} things changed for ${label}s today.`;
}

/** Personality headline for the day — lead with the top update’s “for you”. */
export function briefingHeadline(items: Update[], role: Role): string {
  if (items.length === 0) return '';
  const top = items[0];
  const forYou = (top.forYou[role] ?? top.summary).replace(/\.$/, '');
  const lead = `${top.toolName} — ${forYou}.`;
  if (items.length === 1) return lead;
  const rest = items.length - 1;
  return `${lead} Plus ${rest} smaller thing${rest === 1 ? '' : 's'}.`;
}

/** e.g. "2 min read · 5 updates" */
export function briefingMetaLine(count: number): string {
  if (count <= 0) return '';
  const minutes = Math.max(1, Math.round(count * 0.4));
  const read = minutes === 1 ? '1 min read' : `${minutes} min read`;
  const updates = count === 1 ? '1 update' : `${count} updates`;
  return `${read} · ${updates}`;
}

function toUpdate(row: UpdateRow): Update | null {
  if (!row || typeof row !== 'object') {
    return skipRow('Skipped an updates row that was not an object.');
  }

  const sourceKey = typeof row.source_key === 'string' ? row.source_key : 'unknown';

  if (typeof row.tool_id !== 'string' || !isToolId(row.tool_id)) {
    return skipRow(`Unknown tool_id “${String(row.tool_id)}” on ${sourceKey}.`);
  }
  if (typeof row.impact !== 'string' || !isImpact(row.impact)) {
    return skipRow(`Unknown impact “${String(row.impact)}” on ${sourceKey}.`);
  }

  const publishedAt = String(row.published_at).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(publishedAt)) {
    return skipRow(`Bad published_at on ${sourceKey}.`);
  }

  const publishedHour = Number(row.published_hour);
  if (!Number.isInteger(publishedHour) || publishedHour < 0 || publishedHour > 23) {
    return skipRow(`Bad published_hour on ${sourceKey}.`);
  }

  const steps = asStringArray(row.steps);

  return {
    id: row.source_key,
    toolId: row.tool_id,
    toolName: row.tool_name,
    title: row.title,
    summary: row.summary,
    body: row.body,
    publishedAt,
    publishedHour,
    impact: row.impact,
    forYou: asRoleStrings(row.for_you),
    changes: asStringArray(row.changes),
    steps: steps.length > 0 ? steps : undefined,
    prompt: row.prompt ?? undefined,
    sourceUrl: row.source_url,
    relevance: asRoleNumbers(row.relevance),
    roles: asRoles(row.roles),
    tags: asStringArray(row.tags),
  };
}

function skipRow(message: string): null {
  if (__DEV__) console.warn(message);
  return null;
}

function isImpact(value: string): value is Impact {
  return (IMPACTS as readonly string[]).includes(value);
}

function isRole(value: string): value is Role {
  return (ROLES as readonly string[]).includes(value);
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

function asRoles(value: unknown): Role[] {
  return asStringArray(value).filter(isRole);
}

function asRoleStrings(value: unknown): Partial<Record<Role, string>> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const out: Partial<Record<Role, string>> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (isRole(key) && typeof entry === 'string') out[key] = entry;
  }
  return out;
}

function asRoleNumbers(value: unknown): Partial<Record<Role, number>> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const out: Partial<Record<Role, number>> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (isRole(key) && typeof entry === 'number' && Number.isFinite(entry)) {
      out[key] = entry;
    }
  }
  return out;
}

function impactRank(impact: Impact): number {
  if (impact === 'Big') return 3;
  if (impact === 'Useful') return 2;
  return 1;
}
