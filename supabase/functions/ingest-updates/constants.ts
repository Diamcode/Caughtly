export const MODEL = 'gpt-6-luna';
export const MAX_COMPLETION_TOKENS = 600;
export const MAX_PER_SOURCE = 3;
/** One first-pass slot for each ingest source. The daily cap stays 20. */
export const MAX_PER_RUN = 8;
/** GitHub's changelog feed is ten posts per page. Stop after this many pages. */
export const MAX_FEED_PAGES = 4;
export const MAX_PER_DAY = 20;
export const MAX_SOURCE_CHARS = 6000;
export const MAX_STORED_BODY = 20000;
export const RUN_DEADLINE_MS = 75_000;
export const FETCH_TIMEOUT_MS = 8_000;
export const LEASE_SECONDS = 90;
export const MAX_ATTEMPTS = 2;
export const RELEVANCE_MIN = 40;
export const LOOKBACK_MS = 14 * 24 * 60 * 60 * 1000;
export const FUTURE_SKEW_MS = 24 * 60 * 60 * 1000;

export const ROLES = ['designer', 'engineer', 'product', 'founder', 'marketing', 'other'] as const;
export type Role = (typeof ROLES)[number];

export const IMPACTS = ['Big', 'Useful', 'Minor'] as const;
export type Impact = (typeof IMPACTS)[number];

export const STOP_CODES = [
  'project_spend_limit_exceeded',
  'organization_spend_limit_exceeded',
  'organization_usage_limit_exceeded',
  'credit_balance_exhausted',
  'insufficient_quota',
] as const;

export const MAX_FEED_BYTES = 3 * 1024 * 1024;

export const USER_AGENT = 'CaughtlyIngest/1.0';
export const SOURCE_START = '<<<SOURCE';
export const SOURCE_END = 'SOURCE>>>';
