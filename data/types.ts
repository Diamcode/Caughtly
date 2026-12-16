export type Role =
  | 'designer'
  | 'engineer'
  | 'product'
  | 'founder'
  | 'marketing'
  | 'other';

export type ToolId =
  | 'chatgpt'
  | 'claude'
  | 'figma'
  | 'cursor'
  | 'midjourney'
  | 'notion'
  | 'linear'
  | 'github-copilot'
  | 'grokbot';

export type Impact = 'Big' | 'Useful' | 'Minor';

export type Update = {
  id: string;
  toolId: ToolId;
  toolName: string;
  title: string;
  summary: string;
  body: string;
  /** ISO date string, e.g. "2026-11-22" */
  publishedAt: string;
  /** Hour of day 0–23 from ingest. Display uses the calendar date only. */
  publishedHour: number;
  impact: Impact;
  /** Why it matters, keyed by role */
  forYou: Partial<Record<Role, string>>;
  /** What changed — 2–4 short bullets for the detail screen */
  changes: string[];
  /** Optional how-to steps */
  steps?: string[];
  /** Optional copyable prompt */
  prompt?: string;
  /** Official announcement / docs link */
  sourceUrl: string;
  /** Higher = more relevant for that role */
  relevance: Partial<Record<Role, number>>;
  roles: Role[];
  tags: string[];
  /** General importance 0–100. Null on rows written before the column existed. */
  importance: number | null;
};
