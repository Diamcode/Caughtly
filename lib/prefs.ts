import { TOOL_CATALOG } from '@/constants/tools';
import type { Role, ToolId } from '@/data/types';

export type Prefs = {
  /** One or two roles. Order is the for-you tie-break. */
  roles: Role[];
  tools: ToolId[];
  /** The single free-plan tool. Ignored when `isPro` is true. */
  trackedTool: ToolId | null;
  isPro: boolean;
  catchUpTime: string;
  notifications: boolean;
};

export const MAX_ROLES = 2;

export const DEFAULT_PREFS: Prefs = {
  roles: ['designer'],
  tools: ['figma', 'chatgpt', 'midjourney'],
  trackedTool: 'figma',
  isPro: false,
  catchUpTime: '09:00',
  notifications: false,
};

export const PREFS_STORAGE_KEY = 'caughtly.prefs.v1';

export const ROLE_OPTIONS: { id: Role; label: string }[] = [
  { id: 'designer', label: 'Designer' },
  { id: 'engineer', label: 'Engineer' },
  { id: 'product', label: 'Product' },
  { id: 'founder', label: 'Founder' },
  { id: 'marketing', label: 'Marketing & content' },
  { id: 'other', label: 'Other' },
];

export const TOOL_OPTIONS: { id: ToolId; name: string }[] = TOOL_CATALOG.map(
  ({ id, name }) => ({ id, name })
);

export function toolNames(ids: ToolId[]) {
  const labels = TOOL_CATALOG.filter((t) => ids.includes(t.id)).map((t) => t.name);
  if (labels.length === 0) return 'None';
  return labels.join(', ');
}

export function isToolId(value: string): value is ToolId {
  return TOOL_CATALOG.some((tool) => tool.id === value);
}

export function mergeTools(current: ToolId[], extra?: ToolId | null): ToolId[] {
  if (!extra || current.includes(extra)) return current;
  return [...current, extra];
}

/** Tools the briefing actually filters on — 1 on Free, all on Pro. */
export function activeTools(prefs: Prefs, isPro: boolean): ToolId[] {
  if (prefs.tools.length === 0) return [];
  if (isPro) return prefs.tools;
  if (prefs.trackedTool && prefs.tools.includes(prefs.trackedTool)) {
    return [prefs.trackedTool];
  }
  return prefs.tools.slice(0, 1);
}

/** True when the role set or the tracked-tool set would change the briefing. */
export function briefingPrefsChanged(before: Prefs, after: Prefs, isPro: boolean): boolean {
  if (!sameRoleSet(before.roles, after.roles)) return true;
  const previous = activeTools(before, isPro);
  const next = activeTools(after, isPro);
  if (previous.length !== next.length) return true;
  const seen = new Set(previous);
  return next.some((id) => !seen.has(id));
}

export function isRole(value: string): value is Role {
  return ROLE_OPTIONS.some((option) => option.id === value);
}

/**
 * Reads the current prefs shape and the legacy single `role` field.
 * A `roles` array wins over a leftover `role`, including when it is empty.
 * Unknown ids are dropped. At most two are kept. An empty result is the default.
 */
export function normalizePrefs(raw: unknown): Prefs {
  const record = isRecord(raw) ? raw : {};
  const patch: Record<string, unknown> = { ...record };
  delete patch.role;
  delete patch.roles;
  return {
    ...mergePrefs(DEFAULT_PREFS, patch as Partial<Prefs>),
    roles: rolesFromRecord(record),
  };
}

/** True when saved JSON still has the legacy role field or an unnormalized list. */
export function prefsStorageNeedsRewrite(raw: unknown, next: Prefs): boolean {
  if (!isRecord(raw)) return false;
  if ('role' in raw) return true;
  if (!Array.isArray(raw.roles)) return true;
  if (raw.roles.length !== next.roles.length) return true;
  return raw.roles.some((role, index) => role !== next.roles[index]);
}

export function mergePrefs(current: Prefs, patch: Partial<Prefs>): Prefs {
  return { ...current, ...patch };
}

export function isToolLocked(prefs: Prefs, id: ToolId, isPro: boolean): boolean {
  if (isPro || !prefs.tools.includes(id)) return false;
  return !activeTools(prefs, isPro).includes(id);
}

export type ToolDraft = {
  tools: ToolId[];
  trackedTool: ToolId | null;
};

export type ToolDraftResult =
  | { action: 'update'; draft: ToolDraft }
  | { action: 'paywall'; pendingTool?: ToolId };

export function toolDraftFromPrefs(prefs: Prefs): ToolDraft {
  return {
    tools: [...prefs.tools],
    trackedTool: prefs.trackedTool,
  };
}

/** True when the draft would save the same tools list and tracked tool. */
export function sameToolDraft(prefs: Prefs, draft: ToolDraft): boolean {
  return (
    prefs.trackedTool === draft.trackedTool &&
    prefs.tools.length === draft.tools.length &&
    prefs.tools.every((tool, index) => tool === draft.tools[index])
  );
}

/**
 * One tap on Settings → Tools, applied to a local draft.
 * Free-plan locks and the second-tool paywall match the rules used before the draft.
 */
export function applyToolTap(
  prefs: Prefs,
  draft: ToolDraft,
  id: ToolId,
  isPro: boolean,
): ToolDraftResult {
  const view: Prefs = { ...prefs, tools: draft.tools, trackedTool: draft.trackedTool, isPro };
  if (isToolLocked(view, id, isPro)) return { action: 'paywall' };

  const tracked = activeTools(view, isPro);
  if (tracked.includes(id)) {
    const tools = draft.tools.filter((tool) => tool !== id);
    const stillTracked = draft.trackedTool != null && tools.includes(draft.trackedTool);
    return {
      action: 'update',
      draft: {
        tools,
        trackedTool: stillTracked ? draft.trackedTool : (tools[0] ?? null),
      },
    };
  }

  if (isPro || tracked.length === 0) {
    return {
      action: 'update',
      draft: {
        tools: [...draft.tools, id],
        trackedTool: isPro ? draft.trackedTool : id,
      },
    };
  }

  return { action: 'paywall', pendingTool: id };
}

export function parseCatchUpTime(value: string) {
  const [hours, minutes] = value.split(':').map(Number);
  return {
    hours: Number.isFinite(hours) ? hours : 9,
    minutes: Number.isFinite(minutes) ? minutes : 0,
  };
}

export function formatCatchUpTime(date: Date) {
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

export function dateFromCatchUpTime(value: string) {
  const { hours, minutes } = parseCatchUpTime(value);
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return date;
}

function sameRoleSet(a: Role[], b: Role[]): boolean {
  if (a.length !== b.length) return false;
  const seen = new Set(a);
  return b.every((role) => seen.has(role));
}

function rolesFromRecord(record: Record<string, unknown>): Role[] {
  if (Array.isArray(record.roles)) {
    const cleaned = cleanRoleList(record.roles);
    return cleaned.length > 0 ? cleaned : [...DEFAULT_PREFS.roles];
  }
  if (typeof record.role === 'string' && isRole(record.role)) return [record.role];
  return [...DEFAULT_PREFS.roles];
}

function cleanRoleList(value: unknown): Role[] {
  if (!Array.isArray(value)) return [];
  const out: Role[] = [];
  for (const item of value) {
    if (typeof item !== 'string' || !isRole(item) || out.includes(item)) continue;
    out.push(item);
    if (out.length === MAX_ROLES) break;
  }
  return out;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

export function catchUpTimeLabel(value: string) {
  const { hours, minutes } = parseCatchUpTime(value);
  const suffix = hours >= 12 ? 'PM' : 'AM';
  const hour = hours % 12 || 12;
  return `${hour}:${String(minutes).padStart(2, '0')} ${suffix}`;
}
