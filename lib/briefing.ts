import type { Impact, Role, ToolId, Update } from '../data/types';

export const RELEVANCE_MIN = 40;

export const WORTH_KNOWING_MIN = 80;

/** Today plus this many earlier days — Settings “updates this week”. */
export const WEEK_LOOKBACK_DAYS = 6;

export type DaySelection = {
  main: Update[];
  /** Picked-tool updates that do not qualify for the user's roles. */
  more: Update[];
  worthKnowing: Update | null;
};

export type VisibleOptions = {
  expanded: boolean;
};

export type SelectDayInput = {
  roles: Role[];
  pickedTools: ToolId[];
};

export type CardTakeaway = {
  text: string;
  /** True only when the winning role has a for-you line and relevance ≥ 40. */
  personalized: boolean;
};

/**
 * Line from the higher-scoring selected role.
 * A tie uses the earlier role in `roles`. A missing line uses the summary.
 */
export function forYouLine(update: Update, roles: Role[]): string {
  const best = higherScoringRole(update, roles);
  const line = best ? update.forYou[best]?.trim() : '';
  return line ? line : update.summary;
}

/**
 * Card subtitle: a role-matched for-you line only when that role is relevant
 * enough. Otherwise the summary, with no “For you” prefix in the UI.
 */
export function cardTakeaway(update: Update, roles: Role[]): CardTakeaway {
  const best = higherScoringRole(update, roles);
  const line = best ? update.forYou[best]?.trim() : '';
  const score = best ? (update.relevance[best] ?? 0) : 0;
  if (line && score >= RELEVANCE_MIN) {
    return { text: line, personalized: true };
  }
  return { text: update.summary, personalized: false };
}

/**
 * Cards for one day.
 * Picked tools decide where we look. Selected roles decide which of those
 * cards are in the briefing. With no picked tools, the day is empty.
 */
export function selectDay(
  items: Update[],
  isoDate: string,
  input: SelectDayInput
): DaySelection {
  const roles = uniqueRoles(input.roles);
  const picked = uniqueTools(input.pickedTools);
  const empty: DaySelection = { main: [], more: [], worthKnowing: null };
  if (roles.length === 0 || picked.length === 0) return empty;

  const day = items.filter((update) => update.publishedAt === isoDate);
  const pickedSet = new Set(picked);
  const compare = compareBriefingUpdates(roles);
  const ordered = day
    .filter((update) => pickedSet.has(update.toolId))
    .sort(compare);
  const qualifiers = ordered.filter((update) => qualifies(update, roles));
  const rest = ordered.filter((update) => !qualifies(update, roles));

  return {
    main: qualifiers,
    more: rest,
    worthKnowing: pickWorthKnowing(
      day.filter((update) => !pickedSet.has(update.toolId)),
      roles
    ),
  };
}

/** ISO dates from `WEEK_LOOKBACK_DAYS` ago through today, local calendar. */
export function weekIsoDates(from = new Date()): string[] {
  const origin = new Date(from);
  origin.setHours(12, 0, 0, 0);
  const days: string[] = [];
  for (let offset = -WEEK_LOOKBACK_DAYS; offset <= 0; offset += 1) {
    const date = new Date(origin);
    date.setDate(date.getDate() + offset);
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    days.push(`${y}-${m}-${d}`);
  }
  return days;
}

/**
 * How many catalog rows fall on this week’s dates for the tools Today uses.
 * Same source and tool filter as `selectDay`; roles are ignored (volume, not briefing).
 */
export function countFollowedUpdatesThisWeek(
  items: Update[],
  pickedTools: ToolId[],
  from = new Date()
): number {
  const picked = new Set(uniqueTools(pickedTools));
  if (picked.size === 0) return 0;
  const days = new Set(weekIsoDates(from));
  let count = 0;
  for (const update of items) {
    if (days.has(update.publishedAt) && picked.has(update.toolId)) count += 1;
  }
  return count;
}

/** Non-qualifying picked-tool updates plus the untracked-tool card, shown under one accordion. */
export function extraUpdates(selection: DaySelection): Update[] {
  if (selection.worthKnowing) return [...selection.more, selection.worthKnowing];
  return selection.more;
}

/** Order the user can move through: main, then extras when the accordion is open. */
export function visibleOrder(
  selection: DaySelection,
  opts: VisibleOptions
): Update[] {
  const ordered: Update[] = [...selection.main];
  if (opts.expanded) ordered.push(...extraUpdates(selection));
  return ordered;
}

export function nextInBriefing(
  selection: DaySelection,
  updateId: string,
  opts: VisibleOptions
): Update | undefined {
  const ordered = visibleOrder(selection, opts);
  const index = ordered.findIndex((update) => update.id === updateId);
  if (index < 0 || index >= ordered.length - 1) return undefined;
  return ordered[index + 1];
}

function pickWorthKnowing(candidates: Update[], roles: Role[]): Update | null {
  const otherOnly = soleOther(roles);
  const qualified = candidates.filter((update) => {
    if (update.impact !== 'Big') return false;
    if (otherOnly) return (update.importance ?? -1) >= WORTH_KNOWING_MIN;
    return effectiveScore(update, roles) >= WORTH_KNOWING_MIN;
  });
  if (qualified.length === 0) return null;
  return [...qualified].sort(compareBriefingUpdates(roles))[0];
}

function qualifies(update: Update, roles: Role[]): boolean {
  return roles.some(
    (role) =>
      update.roles.includes(role) && (update.relevance[role] ?? 0) >= RELEVANCE_MIN
  );
}

function effectiveScore(update: Update, roles: Role[]): number {
  let best = 0;
  for (const role of roles) {
    const score = update.relevance[role] ?? 0;
    if (score > best) best = score;
  }
  return best;
}

function higherScoringRole(update: Update, roles: Role[]): Role | null {
  let best: Role | null = null;
  let bestScore = -1;
  for (const role of roles) {
    const score = update.relevance[role] ?? 0;
    if (score > bestScore) {
      best = role;
      bestScore = score;
    }
  }
  return best;
}

function soleOther(roles: Role[]): boolean {
  return roles.length === 1 && roles[0] === 'other';
}

/** Same order as the Today briefing: impact, then role score, then hour. */
export function compareBriefingUpdates(roles: Role[]) {
  return soleOther(roles) ? compareOther : compareRanked(roles);
}

function compareRanked(roles: Role[]) {
  return (a: Update, b: Update) =>
    impactRank(b.impact) - impactRank(a.impact) ||
    effectiveScore(b, roles) - effectiveScore(a, roles) ||
    b.publishedHour - a.publishedHour ||
    compareId(a.id, b.id);
}

function compareOther(a: Update, b: Update): number {
  return (
    impactRank(b.impact) - impactRank(a.impact) ||
    (b.importance ?? 0) - (a.importance ?? 0) ||
    b.publishedHour - a.publishedHour ||
    compareId(a.id, b.id)
  );
}

function impactRank(impact: Impact): number {
  if (impact === 'Big') return 3;
  if (impact === 'Useful') return 2;
  return 1;
}

function compareId(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

function uniqueRoles(ids: Role[]): Role[] {
  const seen = new Set<Role>();
  const unique: Role[] = [];
  for (const id of ids) {
    if (seen.has(id)) continue;
    seen.add(id);
    unique.push(id);
  }
  return unique;
}

const QUIET_AUDIENCE: Record<Role, string> = {
  designer: 'designers',
  engineer: 'engineers',
  product: 'product',
  founder: 'founders',
  marketing: 'marketing',
  other: 'you',
};

const WORTH_FIELD: Record<Role, string | null> = {
  designer: 'design',
  engineer: 'engineering',
  product: 'product',
  founder: 'business',
  marketing: 'marketing',
  other: null,
};

/** Shown under the capybara when the top briefing is empty. */
export function quietDayLine(roles: Role[]): string {
  const unique = uniqueRoles(roles);
  if (unique.length === 1 && unique[0] === 'other') {
    return 'Nothing in your top briefing.';
  }
  if (unique.length !== 1) {
    return 'Quiet day for you. Nothing big changed in your tools.';
  }
  return `Quiet day for ${QUIET_AUDIENCE[unique[0]]}. Nothing big changed in your tools.`;
}

function roleFields(roles: Role[]): string[] {
  const fields: string[] = [];
  for (const role of uniqueRoles(roles)) {
    const field = WORTH_FIELD[role];
    if (field && !fields.includes(field)) fields.push(field);
  }
  return fields;
}

function outsideOf(roles: Role[]): string {
  const fields = roleFields(roles);
  if (fields.length === 0) return '';
  if (fields.length === 1) return ` outside of ${fields[0]}`;
  return ' outside of preferred fields';
}

/** Collapsed extras accordion. One field is named; two or more say preferred fields. */
export function moreUpdatesTitle(count: number, roles: Role[]): string {
  const noun = count === 1 ? 'other update' : 'other updates';
  return `Show ${count} ${noun}${outsideOf(roles)}`;
}

function uniqueTools(ids: ToolId[]): ToolId[] {
  const seen = new Set<ToolId>();
  const unique: ToolId[] = [];
  for (const id of ids) {
    if (seen.has(id)) continue;
    seen.add(id);
    unique.push(id);
  }
  return unique;
}
