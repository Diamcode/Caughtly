/** How far back Today can swipe before sending people to Calendar.
 * 5 earlier days + today = 6 calendar days, matching the 6 unique chill poses. */
export const LOOKBACK_DAYS = 5;
/** Today is the last day. No future pages. */
export const LOOKAHEAD_DAYS = 0;

export function startOfDay(date = new Date()) {
  const d = new Date(date);
  d.setHours(12, 0, 0, 0);
  return d;
}

export function addDays(date: Date, days: number) {
  const d = startOfDay(date);
  d.setDate(d.getDate() + days);
  return d;
}

export function toIso(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function todayIso() {
  return toIso(startOfDay());
}

export function maxSelectableIso() {
  return todayIso();
}

export function isSelectableIso(iso: string, firstIso?: string | null) {
  if (iso > maxSelectableIso()) return false;
  if (firstIso && iso < firstIso) return false;
  return true;
}

function yearMonth(date: Date) {
  return date.getFullYear() * 12 + date.getMonth();
}

function yearMonthFromIso(iso: string) {
  const y = Number(iso.slice(0, 4));
  const m = Number(iso.slice(5, 7));
  return y * 12 + (m - 1);
}

/** Next month is only reachable if it still contains today. */
export function canAdvanceMonth(monthStart: Date) {
  const next = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 1, 12);
  return toIso(next) <= maxSelectableIso();
}

/** Previous month is only reachable if it still contains the first update. */
export function canRetreatMonth(monthStart: Date, firstIso: string | null) {
  if (!firstIso) return false;
  return yearMonth(monthStart) > yearMonthFromIso(firstIso);
}

export type SwipePage =
  | { kind: 'archive'; key: 'archive' }
  | { kind: 'day'; key: string; offset: number; iso: string; date: Date };

export function buildSwipePages(from = new Date()): SwipePage[] {
  const origin = startOfDay(from);
  const pages: SwipePage[] = [{ kind: 'archive', key: 'archive' }];

  for (let offset = -LOOKBACK_DAYS; offset <= LOOKAHEAD_DAYS; offset++) {
    const date = addDays(origin, offset);
    const iso = toIso(date);
    pages.push({ kind: 'day', key: iso, offset, iso, date });
  }

  return pages;
}

export function todayPageIndex() {
  return 1 + LOOKBACK_DAYS;
}
