import { assertEquals } from 'jsr:@std/assert@1.0.19';

import type { IngestDb, PendingItem, RunPatch, UpdateRow } from './db.ts';
import { handleRequest } from './http.ts';
import type { ChatRequest } from './prompt.ts';
import type { ModelClient } from './rate.ts';
import { runIngest } from './run.ts';
import { canonicalFor, sourceKey } from './source_key.ts';

const NOW = Date.parse('2026-12-01T12:00:00Z');

const RSS = `<?xml version="1.0"?>
<rss version="2.0"><channel>
  <item>
    <title>Voice mode</title>
    <link>https://cursor.com/changelog/voice?utm_source=x</link>
    <pubDate>Mon, 30 Nov 2026 20:10:00 GMT</pubDate>
    <description>Talk to agents.</description>
  </item>
</channel></rss>`;

function memoryDb(seed: { terminal?: string[] } = {}): IngestDb & {
  updates: UpdateRow[];
  runs: RunPatch[];
  calls: number;
} {
  const updates: UpdateRow[] = [];
  const runs: RunPatch[] = [];
  const items = new Map<string, { status: string; attempts: number }>();
  for (const key of seed.terminal ?? []) items.set(key, { status: 'skipped', attempts: 0 });
  let owner: string | null = null;
  let calls = 0;
  const db: IngestDb & { updates: UpdateRow[]; runs: RunPatch[]; calls: number } = {
    updates,
    runs,
    get calls() {
      return calls;
    },
    tryLock(next) {
      if (owner && owner !== next) return Promise.resolve(false);
      owner = next;
      return Promise.resolve(true);
    },
    unlock(next) {
      if (owner === next) owner = null;
      return Promise.resolve();
    },
    startRun() {
      return Promise.resolve(crypto.randomUUID());
    },
    finishRun(_id, patch) {
      runs.push(patch);
      return Promise.resolve();
    },
    terminalKeys(keys) {
      const terminal = keys.filter((key) => {
        if (updates.some((row) => row.source_key === key)) return true;
        const item = items.get(key);
        return item != null && (item.status === 'published' || item.status === 'skipped' || item.attempts >= 2);
      });
      return Promise.resolve(new Set(terminal));
    },
    saveItem(item: PendingItem) {
      const current = items.get(item.sourceKey);
      if (!current || current.status === 'pending' || current.status === 'error') {
        items.set(item.sourceKey, { status: 'pending', attempts: current?.attempts ?? 0 });
      }
      return Promise.resolve();
    },
    setItem(input) {
      const current = items.get(input.sourceKey) ?? { status: 'pending', attempts: 0 };
      items.set(input.sourceKey, {
        status: input.status,
        attempts: current.attempts + (input.incrementAttempt ? 1 : 0),
      });
      return Promise.resolve();
    },
    reserveCall() {
      if (calls >= 20) return Promise.resolve(null);
      calls += 1;
      return Promise.resolve(calls);
    },
    releaseCall() {
      calls = Math.max(0, calls - 1);
      return Promise.resolve();
    },
    addTokens() {
      return Promise.resolve();
    },
    publish(row) {
      if (!updates.some((existing) => existing.source_key === row.source_key)) updates.push(row);
      return Promise.resolve();
    },
  };
  return db;
}

function model(content: unknown, status = 200): ModelClient & { calls: ChatRequest[] } {
  const calls: ChatRequest[] = [];
  return {
    calls,
    complete(request) {
      calls.push(request);
      const body = status === 200
        ? { choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(content) } }], usage: { prompt_tokens: 20, completion_tokens: 10 } }
        : content;
      return Promise.resolve({ status, body });
    },
  };
}

const rated = {
  title: 'Voice chat',
  summary: 'Talk to the agent.',
  body: 'Voice chat is available while an agent works.',
  impact: 'Useful',
  for_you: { designer: null, engineer: 'Listen while it edits.', product: null, founder: null, other: null },
  relevance: { designer: null, engineer: 88, product: null, founder: null, other: null },
  roles: ['engineer'],
  changes: ['Voice chat is in the agents window.', 'Dictation is unchanged.'],
  steps: null,
  prompt: null,
  tags: ['voice'],
  skip: false,
  skip_reason: null,
};

Deno.test('a bad secret does not fetch', async () => {
  let fetched = false;
  const response = await handleRequest(new Request('https://example.test/ingest-updates', {
    method: 'POST',
    headers: { 'x-ingest-secret': 'nope' },
  }), {
    cronSecret: 'expected',
    openAiKey: 'test-key',
    db: memoryDb(),
    model: model(rated),
    fetch() {
      fetched = true;
      return Promise.reject(new Error('should not fetch'));
    },
    now: () => NOW,
  });
  assertEquals(response.status, 401);
  assertEquals(fetched, false);
});

Deno.test('the run publishes a new feed item and does not rerate a known one', async () => {
  const known = await sourceKey('cursor', canonicalFor(null, 'https://cursor.com/changelog/voice?utm_source=x'));
  const db = memoryDb({ terminal: [known] });
  const ai = model(rated);
  let fetches = 0;
  const report = await runIngest({
    db,
    model: ai,
    openAiKey: 'test-key',
    now: () => NOW,
    fetch(url) {
      fetches += 1;
      if (url.includes('cursor.com')) return Promise.resolve(new Response(RSS, { status: 200 }));
      return Promise.resolve(new Response('', { status: 200 }));
    },
  });
  assertEquals(report.ok, true);
  assertEquals(fetches, 5);
  assertEquals(ai.calls.length, 0);
  assertEquals(db.updates.length, 0);
  assertEquals(db.runs.find((run) => run.itemsSeen === 1)?.itemsNew, 0);
});

Deno.test('a new item is rated once, and a spend limit stops the run', async () => {
  const db = memoryDb();
  let calls = 0;
  const ai: ModelClient = {
    complete() {
      calls += 1;
      if (calls === 1) {
        return Promise.resolve({
          status: 200,
          body: {
            choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(rated) } }],
            usage: { prompt_tokens: 20, completion_tokens: 10 },
          },
        });
      }
      return Promise.resolve({
        status: 429,
        body: { error: { code: 'credit_balance_exhausted' } },
      });
    },
  };
  const claude = [
    '### November 24, 2026',
    '',
    '**Install artifacts**',
    '',
    'Install an artifact as an app.',
    '',
  ].join('\n');
  const report = await runIngest({
    db,
    model: ai,
    openAiKey: 'test-key',
    now: () => NOW,
    fetch(url) {
      if (url.includes('cursor.com')) return Promise.resolve(new Response(RSS, { status: 200 }));
      if (url.includes('release-notes.md')) return Promise.resolve(new Response(claude, { status: 200 }));
      return Promise.resolve(new Response('<rss><channel></channel></rss>', { status: 200 }));
    },
  });
  assertEquals(report.ok, true);
  assertEquals(report.stopped, 'credit_balance_exhausted');
  assertEquals(db.updates.length, 1);
  assertEquals(db.updates[0].tool_id, 'cursor');
  assertEquals(db.updates[0].source_url, 'https://cursor.com/changelog/voice');
  assertEquals(calls, 2);
  const again = memoryDb();
  again.updates.push(db.updates[0]);
  const second = model(rated);
  await runIngest({
    db: again,
    model: second,
    openAiKey: 'test-key',
    now: () => NOW,
    fetch(url) {
      if (url.includes('cursor.com')) return Promise.resolve(new Response(RSS, { status: 200 }));
      return Promise.resolve(new Response('<rss><channel></channel></rss>', { status: 200 }));
    },
  });
  assertEquals(second.calls.length, 0);
});
