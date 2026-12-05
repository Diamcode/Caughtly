import type { Impact, Role, ToolId, Update } from '../data/types';

/** Main briefing length. Role-matched cards past this cap move into More. */
export const BRIEFING_LIMIT = 5;

/** Free preview size for each tool inside More. */
export const FREE_MORE_PER_TOOL = 3;

/**
 * When true, cards past FREE_MORE_PER_TOOL stay locked behind the
 * placeholder paywall. While false, Show all expands them in place.
 */
export const PAYWALL_ENABLED = false;

export const WORTH_KNOWING_MIN_RELEVANCE = 80;

export type ToolMore = {
  toolId: ToolId;
  toolName: string;
  /** First FREE_MORE_PER_TOOL cards, role overflow ahead of other cards. */
  preview: Update[];
  /** Remaining cards for this tool. */
  rest: Update[];
};

export type DaySelection = {
  main: Update[];
  more: ToolMore[];
  worthKnowing: Update | null;
};

export type VisibleOptions = {
  expanded: ReadonlySet<ToolId>;
  paywallEnabled: boolean;
};

export type SelectDayInput = {
  role: Role;
  pickedTools: ToolId[];
  limit?: number;
  morePerTool?: number;
};

export function dayHasCards(selection: DaySelection): boolean {
  return (
    selection.main.length > 0 ||
    selection.more.length > 0 ||
    selection.worthKnowing != null
  );
}

/** Role line on a card. Falls back to the general summary. */
export function forYouLine(update: Update, role: Role): string {
  return update.forYou[role] ?? update.summary;
}

/**
 * Cards for one day.
 * Picked tools decide membership. Role decides the main-list order and the
 * for-you line. With no picked tools, the list falls back to the role filter.
 */
export function selectDay(
  items: Update[],
  isoDate: string,
  input: SelectDayInput
): DaySelection {
  const limit = input.limit ?? BRIEFING_LIMIT;
  const morePerTool = input.morePerTool ?? FREE_MORE_PER_TOOL;
  const day = items.filter((update) => update.publishedAt === isoDate);
  const picked = uniqueTools(input.pickedTools);

  if (picked.length === 0) {
    const pool =
      input.role === 'other'
        ? day
        : day.filter((update) => matchesRoleFallback(update, input.role));
    return {
      main: sortUpdates(pool, input.role).slice(0, limit),
      more: [],
      worthKnowing: null,
    };
  }

  const pickedSet = new Set(picked);
  const fromPicked = day.filter((update) => pickedSet.has(update.toolId));

  if (input.role === 'other') {
    return {
      main: sortUpdates(fromPicked, 'other').slice(0, limit),
      more: [],
      worthKnowing: null,
    };
  }

  const roleMatched = sortUpdates(
    fromPicked.filter((update) => update.roles.includes(input.role)),
    input.role
  );
  const nonRole = fromPicked.filter((update) => !update.roles.includes(input.role));
  const main = roleMatched.slice(0, limit);
  const overflow = roleMatched.slice(limit);

  return {
    main,
    more: buildMore(picked, overflow, nonRole, input.role, morePerTool),
    worthKnowing: pickWorthKnowing(
      day.filter((update) => !pickedSet.has(update.toolId)),
      input.role
    ),
  };
}

/** Order the user can move through: main, visible More, then worth knowing. */
export function visibleOrder(
  selection: DaySelection,
  opts: VisibleOptions
): Update[] {
  const ordered: Update[] = [...selection.main];
  for (const group of selection.more) {
    ordered.push(...group.preview);
    if (opts.expanded.has(group.toolId) && !opts.paywallEnabled) {
      ordered.push(...group.rest);
    }
  }
  if (selection.worthKnowing) ordered.push(selection.worthKnowing);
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

function buildMore(
  picked: ToolId[],
  overflow: Update[],
  nonRole: Update[],
  role: Role,
  morePerTool: number
): ToolMore[] {
  const groups: ToolMore[] = [];
  for (const toolId of picked) {
    const lead = overflow.filter((update) => update.toolId === toolId);
    const tail = sortUpdates(
      nonRole.filter((update) => update.toolId === toolId),
      role
    );
    const cards = [...lead, ...tail];
    if (cards.length === 0) continue;
    groups.push({
      toolId,
      toolName: cards[0].toolName,
      preview: cards.slice(0, morePerTool),
      rest: cards.slice(morePerTool),
    });
  }
  return groups;
}

function pickWorthKnowing(candidates: Update[], role: Role): Update | null {
  const qualified = candidates.filter(
    (update) =>
      update.impact === 'Big' &&
      (update.relevance[role] ?? 0) >= WORTH_KNOWING_MIN_RELEVANCE
  );
  if (qualified.length === 0) return null;
  return sortUpdates(qualified, role)[0];
}

function matchesRoleFallback(update: Update, role: Role): boolean {
  return update.roles.includes(role) || Boolean(update.forYou[role]);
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

function sortUpdates(items: Update[], role: Role): Update[] {
  return [...items].sort(role === 'other' ? compareByDate : compareRanked(role));
}

function compareRanked(role: Role) {
  return (a: Update, b: Update) =>
    impactRank(b.impact) - impactRank(a.impact) ||
    (b.relevance[role] ?? 0) - (a.relevance[role] ?? 0) ||
    compareIsoDesc(a.publishedAt, b.publishedAt) ||
    b.publishedHour - a.publishedHour ||
    compareId(a.id, b.id);
}

function compareByDate(a: Update, b: Update): number {
  return (
    impactRank(b.impact) - impactRank(a.impact) ||
    compareIsoDesc(a.publishedAt, b.publishedAt) ||
    b.publishedHour - a.publishedHour ||
    compareId(a.id, b.id)
  );
}

function impactRank(impact: Impact): number {
  if (impact === 'Big') return 3;
  if (impact === 'Useful') return 2;
  return 1;
}

function compareIsoDesc(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? 1 : -1;
}

function compareId(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}
