import { IMPACTS, RELEVANCE_MIN, ROLES, type Impact, type Role } from './constants.ts';

export type RatedUpdate = {
  title: string;
  summary: string;
  body: string;
  impact: Impact;
  forYou: Partial<Record<Role, string>>;
  relevance: Partial<Record<Role, number>>;
  roles: Role[];
  changes: string[];
  steps: string[] | null;
  prompt: string | null;
  tags: string[];
  importance: number;
};

export type Verdict =
  | { ok: true; action: 'skip'; reason: string }
  | { ok: true; action: 'publish'; value: RatedUpdate }
  | { ok: false; reason: string };

function isRole(value: string): value is Role {
  return (ROLES as readonly string[]).includes(value);
}

function isImpact(value: string): value is Impact {
  return (IMPACTS as readonly string[]).includes(value);
}

function readImportance(value: unknown): number | 'bad' {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 100) {
    return 'bad';
  }
  return value;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function cleanString(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  if (!text || text.length > max) return null;
  return text;
}

/** Trim, then cut over-long text on a sentence boundary instead of rejecting it. */
function clipText(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  if (!text) return null;
  if (text.length <= max) return text;

  const minKeep = max < 80 ? Math.ceil(max / 2) : 40;
  const slice = text.slice(0, max);
  let end = -1;
  for (let i = slice.length - 1; i >= minKeep - 1; i--) {
    const ch = slice[i];
    if (ch === '.' || ch === '!' || ch === '?') {
      end = i;
      break;
    }
  }
  if (end >= 0) {
    const sentence = slice.slice(0, end + 1).trim();
    if (sentence) return sentence;
  }

  const word = slice.replace(/\s+\S*$/, '').trim();
  if (word) return word;
  return slice;
}

export function validateAiOutput(input: unknown): Verdict {
  const raw = asRecord(input);
  if (!raw) return { ok: false, reason: 'not_object' };
  if (typeof raw.skip !== 'boolean') return { ok: false, reason: 'skip' };
  if (raw.skip) {
    const reason = cleanString(raw.skip_reason, 300) ?? 'skipped';
    return { ok: true, action: 'skip', reason };
  }

  const title = clipText(raw.title, 120);
  const summary = clipText(raw.summary, 180);
  let body = clipText(raw.body, 800);
  if (!body && summary) body = summary;
  if (!title || !summary || !body) return { ok: false, reason: 'text' };
  if (typeof raw.impact !== 'string' || !isImpact(raw.impact)) {
    return { ok: false, reason: 'impact' };
  }

  const importance = readImportance(raw.importance);
  if (importance === 'bad') return { ok: false, reason: 'importance' };

  if (!Array.isArray(raw.roles) || raw.roles.some((role) => typeof role !== 'string' || !isRole(role))) {
    return { ok: false, reason: 'roles' };
  }

  const relevanceIn = asRecord(raw.relevance);
  const forYouIn = asRecord(raw.for_you);
  if (!relevanceIn || !forYouIn) return { ok: false, reason: 'maps' };

  const roles: Role[] = [];
  const relevance: Partial<Record<Role, number>> = {};
  const forYou: Partial<Record<Role, string>> = {};

  for (const role of ROLES) {
    const score = relevanceIn[role];
    if (score == null) continue;
    if (typeof score !== 'number' || !Number.isInteger(score) || score < 0 || score > 100) {
      return { ok: false, reason: 'relevance' };
    }
    if (score < RELEVANCE_MIN) continue;
    const line = forYouIn[role];
    if (line != null && (typeof line !== 'string' || line.trim().length > 200)) {
      return { ok: false, reason: 'for_you' };
    }
    roles.push(role);
    relevance[role] = score;
    if (typeof line === 'string' && line.trim()) forYou[role] = line.trim();
  }

  if (roles.length === 0) {
    return { ok: true, action: 'skip', reason: 'below relevance threshold' };
  }

  if (!Array.isArray(raw.changes)) return { ok: false, reason: 'changes' };
  const changes: string[] = [];
  for (const change of raw.changes) {
    if (typeof change !== 'string') return { ok: false, reason: 'changes' };
    const text = clipText(change, 160);
    if (!text) continue;
    changes.push(text);
    if (changes.length === 4) break;
  }
  if (changes.length < 1) return { ok: false, reason: 'changes' };

  let steps: string[] | null = null;
  if (raw.steps != null) {
    if (!Array.isArray(raw.steps) || raw.steps.length > 4) {
      return { ok: false, reason: 'steps' };
    }
    steps = [];
    for (const step of raw.steps) {
      const text = cleanString(step, 200);
      if (!text) return { ok: false, reason: 'steps' };
      steps.push(text);
    }
    if (steps.length === 0) steps = null;
  }

  let prompt: string | null = null;
  if (raw.prompt != null) {
    prompt = cleanString(raw.prompt, 500);
    if (!prompt) return { ok: false, reason: 'prompt' };
  }

  const tags: string[] = [];
  if (!Array.isArray(raw.tags)) return { ok: false, reason: 'tags' };
  for (const tag of raw.tags) {
    if (typeof tag !== 'string') return { ok: false, reason: 'tags' };
    const text = tag.trim().toLowerCase();
    if (!text || text.length > 24) continue;
    if (!tags.includes(text)) tags.push(text);
    if (tags.length === 5) break;
  }

  return {
    ok: true,
    action: 'publish',
    value: {
      title,
      summary,
      body,
      impact: raw.impact,
      forYou,
      relevance,
      roles,
      changes,
      steps,
      prompt,
      tags,
      importance,
    },
  };
}
