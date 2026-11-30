import { addDays, startOfDay, toIso } from '@/lib/dates';

import rawUpdates from './updates.json';
import type { Impact, Role, Update } from './types';

const DAY_MS = 24 * 60 * 60 * 1000;

function parseLocalIso(iso: string) {
  const y = Number(iso.slice(0, 4));
  const m = Number(iso.slice(5, 7));
  const d = Number(iso.slice(8, 10));
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

function rawList(): Update[] {
  const data = rawUpdates as Update[] | { default: Update[] };
  return Array.isArray(data) ? data : data.default;
}

/** Newest briefing uses the same local “today” as the Today pager. */
export function getUpdates(): Update[] {
  const items = rawList();
  if (items.length === 0) return [];

  const origin = startOfDay();
  const latest = items.reduce(
    (max, update) => (update.publishedAt > max ? update.publishedAt : max),
    items[0].publishedAt
  );
  const latestNoon = parseLocalIso(latest);

  return items.map((update) => {
    const daysAgo = Math.round(
      (latestNoon.getTime() - parseLocalIso(update.publishedAt).getTime()) /
        DAY_MS
    );
    return {
      ...update,
      publishedAt: toIso(addDays(origin, -daysAgo)),
    };
  });
}

/** Earliest published day in the user’s briefing history. */
export function firstUpdateIso(): string | null {
  const items = getUpdates();
  if (items.length === 0) return null;
  return items.reduce(
    (min, update) => (update.publishedAt < min ? update.publishedAt : min),
    items[0].publishedAt
  );
}

export const DEFAULT_ROLE: Role = 'designer';

export function getUpdateById(id: string): Update | undefined {
  return getUpdates().find((update) => update.id === id);
}

export function getUpdatesGroupedByDate(): { date: string; items: Update[] }[] {
  const byDate = new Map<string, Update[]>();

  for (const update of getUpdates()) {
    const list = byDate.get(update.publishedAt) ?? [];
    list.push(update);
    byDate.set(update.publishedAt, list);
  }

  return Array.from(byDate.entries())
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .map(([date, items]) => ({ date, items }));
}

/** Role-filtered briefing for a day. Big → Useful → Minor, then relevance. Max 5. */
export function getBriefingForDay(
  isoDate: string,
  role: Role,
  limit = 5
): Update[] {
  return getUpdates()
    .filter((u) => {
      if (u.publishedAt !== isoDate) return false;
      if (role === 'other') return true;
      return u.roles.includes(role) || Boolean(u.forYou[role]);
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
  updateId: string,
  role: Role
): Update | undefined {
  const current = getUpdateById(updateId);
  if (!current) return undefined;
  const dayList = getBriefingForDay(current.publishedAt, role, 5);
  const index = dayList.findIndex((u) => u.id === updateId);
  if (index < 0 || index >= dayList.length - 1) return undefined;
  return dayList[index + 1];
}

function impactRank(impact: Impact): number {
  if (impact === 'Big') return 3;
  if (impact === 'Useful') return 2;
  return 1;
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
