import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.120.0';

import { LEASE_SECONDS, MAX_PER_DAY, MODEL } from './constants.ts';
import type { RatedUpdate } from './validate.ts';

export type RunPatch = {
  status: 'ok' | 'empty' | 'error' | 'capped';
  httpStatus: number | null;
  itemsSeen: number;
  itemsNew: number;
  itemsRated: number;
  itemsPublished: number;
  itemsSkipped: number;
  error: string | null;
};

export type PendingItem = {
  sourceKey: string;
  toolId: string;
  canonical: string;
  guid: string | null;
  title: string;
  body: string;
  publishedAt: string;
};

export type UpdateRow = {
  source_key: string;
  tool_id: string;
  tool_name: string;
  title: string;
  summary: string;
  body: string;
  published_at: string;
  published_hour: number;
  impact: RatedUpdate['impact'];
  for_you: RatedUpdate['forYou'];
  changes: string[];
  steps: string[] | null;
  prompt: string | null;
  source_url: string;
  relevance: RatedUpdate['relevance'];
  roles: string[];
  tags: string[];
};

export type IngestDb = {
  tryLock(owner: string): Promise<boolean>;
  unlock(owner: string): Promise<void>;
  startRun(sourceId: string): Promise<string>;
  finishRun(id: string, patch: RunPatch): Promise<void>;
  terminalKeys(keys: string[]): Promise<Set<string>>;
  saveItem(item: PendingItem): Promise<void>;
  setItem(input: {
    sourceKey: string;
    status: 'pending' | 'published' | 'skipped' | 'error';
    skipReason: string | null;
    error: string | null;
    ai: unknown;
    incrementAttempt: boolean;
  }): Promise<void>;
  reserveCall(): Promise<number | null>;
  releaseCall(): Promise<void>;
  addTokens(input: number, output: number): Promise<void>;
  publish(row: UpdateRow): Promise<void>;
};

function fail(error: { message: string } | null, label: string): void {
  if (error) throw new Error(label);
}

export function createDb(client: SupabaseClient): IngestDb {
  return {
    async tryLock(owner) {
      const { data, error } = await client.rpc('ingest_try_lock', {
        p_owner: owner,
        p_lease_seconds: LEASE_SECONDS,
      });
      fail(error, 'lock');
      return data === true;
    },
    async unlock(owner) {
      const { error } = await client.rpc('ingest_unlock', { p_owner: owner });
      fail(error, 'unlock');
    },
    async startRun(sourceId) {
      const { data, error } = await client.rpc('ingest_start_run', { p_source_id: sourceId });
      fail(error, 'start_run');
      if (typeof data !== 'string') throw new Error('start_run');
      return data;
    },
    async finishRun(id, patch) {
      const { error } = await client.rpc('ingest_finish_run', {
        p_id: id,
        p_status: patch.status,
        p_http_status: patch.httpStatus,
        p_items_seen: patch.itemsSeen,
        p_items_new: patch.itemsNew,
        p_items_rated: patch.itemsRated,
        p_items_published: patch.itemsPublished,
        p_items_skipped: patch.itemsSkipped,
        p_error: patch.error,
      });
      fail(error, 'finish_run');
    },
    async terminalKeys(keys) {
      const { data, error } = await client.rpc('ingest_terminal_keys', { p_keys: keys });
      fail(error, 'terminal_keys');
      return new Set(Array.isArray(data) ? data.filter((key) => typeof key === 'string') : []);
    },
    async saveItem(item) {
      const { error } = await client.rpc('ingest_save_item', {
        p_source_key: item.sourceKey,
        p_tool_id: item.toolId,
        p_canonical_url: item.canonical,
        p_guid: item.guid,
        p_title_raw: item.title,
        p_body_raw: item.body,
        p_published_at: item.publishedAt,
      });
      fail(error, 'save_item');
    },
    async setItem(input) {
      const { error } = await client.rpc('ingest_set_item', {
        p_source_key: input.sourceKey,
        p_status: input.status,
        p_skip_reason: input.skipReason,
        p_error: input.error,
        p_model: MODEL,
        p_ai: input.ai,
        p_increment_attempt: input.incrementAttempt,
      });
      fail(error, 'set_item');
    },
    async reserveCall() {
      const { data, error } = await client.rpc('ingest_reserve_ai_call', { p_max: MAX_PER_DAY });
      fail(error, 'reserve');
      return typeof data === 'number' ? data : null;
    },
    async releaseCall() {
      const { error } = await client.rpc('ingest_release_ai_call');
      fail(error, 'release');
    },
    async addTokens(input, output) {
      const { error } = await client.rpc('ingest_add_ai_tokens', {
        p_input: input,
        p_output: output,
      });
      fail(error, 'tokens');
    },
    async publish(row) {
      const { error } = await client.from('updates').upsert(row, {
        onConflict: 'source_key',
        ignoreDuplicates: true,
      });
      fail(error, 'publish');
    },
  };
}

export function createServiceClient(url: string, serviceRoleKey: string): SupabaseClient {
  return createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
