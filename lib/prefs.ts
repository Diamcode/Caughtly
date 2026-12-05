import { TOOL_CATALOG } from '@/constants/tools';
import type { Role, ToolId } from '@/data/types';

export type Prefs = {
  role: Role;
  tools: ToolId[];
  /** The single free-plan tool. Ignored when `isPro` is true. */
  trackedTool: ToolId | null;
  isPro: boolean;
  catchUpTime: string;
  notifications: boolean;
};

export const DEFAULT_PREFS: Prefs = {
  role: 'designer',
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
export function activeTools(prefs: Prefs): ToolId[] {
  if (prefs.tools.length === 0) return [];
  if (prefs.isPro) return prefs.tools;
  if (prefs.trackedTool && prefs.tools.includes(prefs.trackedTool)) {
    return [prefs.trackedTool];
  }
  return prefs.tools.slice(0, 1);
}

/** True when role or the tracked-tool set would change the briefing. */
export function briefingPrefsChanged(before: Prefs, after: Prefs): boolean {
  if (before.role !== after.role) return true;
  const previous = activeTools(before);
  const next = activeTools(after);
  if (previous.length !== next.length) return true;
  const seen = new Set(previous);
  return next.some((id) => !seen.has(id));
}

export function mergePrefs(current: Prefs, patch: Partial<Prefs>): Prefs {
  return { ...current, ...patch };
}

export function isToolLocked(prefs: Prefs, id: ToolId): boolean {
  if (prefs.isPro || !prefs.tools.includes(id)) return false;
  return !activeTools(prefs).includes(id);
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

export function catchUpTimeLabel(value: string) {
  const { hours, minutes } = parseCatchUpTime(value);
  const suffix = hours >= 12 ? 'PM' : 'AM';
  const hour = hours % 12 || 12;
  return `${hour}:${String(minutes).padStart(2, '0')} ${suffix}`;
}
