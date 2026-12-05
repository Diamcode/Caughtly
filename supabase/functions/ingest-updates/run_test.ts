import { assertEquals, assertRejects } from 'jsr:@std/assert@1.0.19';

import type { IngestDb, PendingItem, RunPatch, UpdateRow } from './db.ts';
import { handleRequest } from './http.ts';
import type { ChatRequest } from './prompt.ts';
import type { ModelClient } from './rate.ts';
import { runIngest } from './run.ts';
import { officialHttpsUrl, sourceKey } from './source_key.ts';
import { MAX_FEED_BYTES } from './constants.ts';
import { readLimitedBody } from './fetch_body.ts';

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
  attemptsOf: (key: string) => number;
} {
  const updates: UpdateRow[] = [];
  const runs: RunPatch[] = [];
  const items = new Map<string, { status: string; attempts: number }>();
  for (const key of seed.terminal ?? []) items.set(key, { status: 'skipped', attempts: 0 });
  let owner: string | null = null;
  let calls = 0;
  const db: IngestDb & { updates: UpdateRow[]; runs: RunPatch[]; calls: number; attemptsOf: (key: string) => number } = {
    updates,
    runs,
    get calls() {
      return calls;
    },
    attemptsOf(key) {
      return items.get(key)?.attempts ?? 0;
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
    addTokens() {
      return Promise.resolve();
    },
    publish(row) {
      if (updates.some((existing) => existing.source_key === row.source_key)) return Promise.resolve(false);
      updates.push(row);
      return Promise.resolve(true);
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
  for_you: {
    designer: null,
    engineer: 'Listen while it edits.',
    product: null,
    founder: null,
    marketing: null,
    other: null,
  },
  relevance: {
    designer: null,
    engineer: 88,
    product: null,
    founder: null,
    marketing: null,
    other: null,
  },
  roles: ['engineer'],
  importance: 72,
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
  const known = await sourceKey(
    'cursor',
    officialHttpsUrl('https://cursor.com/changelog/voice?utm_source=x', ['cursor.com', 'www.cursor.com']) ?? '',
  );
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
  assertEquals(fetches, 8);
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
    '<article data-post="">',
    '<span>Nov 24, 2026</span>',
    '<h2><a href="/changelog/install-claude-artifacts-as-apps">Install artifacts</a></h2>',
    '<p>Install an artifact as an app.</p>',
    '</article>',
  ].join('');
  const slotZero = Date.parse('2026-12-01T00:30:00Z');
  const report = await runIngest({
    db,
    model: ai,
    openAiKey: 'test-key',
    now: () => slotZero,
    fetch(url) {
      if (url.includes('cursor.com')) return Promise.resolve(new Response(RSS, { status: 200 }));
      if (url.includes('claude.com/changelog')) return Promise.resolve(new Response(claude, { status: 200 }));
      return Promise.resolve(new Response('<rss><channel></channel></rss>', { status: 200 }));
    },
  });
  assertEquals(report.ok, true);
  assertEquals(report.stopped, 'credit_balance_exhausted');
  assertEquals(db.updates.length, 1);
  assertEquals(db.updates[0].tool_id, 'cursor');
  assertEquals(db.updates[0].source_url, 'https://cursor.com/changelog/voice');
  assertEquals(db.updates[0].importance, 72);
  assertEquals(calls, 2);
  const again = memoryDb();
  again.updates.push(db.updates[0]);
  const second = model(rated);
  await runIngest({
    db: again,
    model: second,
    openAiKey: 'test-key',
    now: () => slotZero,
    fetch(url) {
      if (url.includes('cursor.com')) return Promise.resolve(new Response(RSS, { status: 200 }));
      return Promise.resolve(new Response('<rss><channel></channel></rss>', { status: 200 }));
    },
  });
  assertEquals(second.calls.length, 0);
});

Deno.test('a model timeout is counted and stops the run', async () => {
  const db = memoryDb();
  const key = await sourceKey(
    'cursor',
    officialHttpsUrl('https://cursor.com/changelog/voice?utm_source=x', ['cursor.com', 'www.cursor.com']) ?? '',
  );
  const report = await runIngest({
    db,
    openAiKey: 'test-key',
    now: () => NOW,
    model: {
      complete() {
        return Promise.reject(new Error('aborted'));
      },
    },
    fetch(url) {
      if (url.includes('cursor.com')) return Promise.resolve(new Response(RSS, { status: 200 }));
      return Promise.resolve(new Response('<rss><channel></channel></rss>', { status: 200 }));
    },
  });
  assertEquals(report.stopped, 'timeout');
  assertEquals(db.calls, 1);
  assertEquals(db.attemptsOf(key), 1);
  assertEquals(db.updates.length, 0);
});

Deno.test('insufficient_quota stops without using an attempt', async () => {
  const db = memoryDb();
  const key = await sourceKey(
    'cursor',
    officialHttpsUrl('https://cursor.com/changelog/voice?utm_source=x', ['cursor.com', 'www.cursor.com']) ?? '',
  );
  const report = await runIngest({
    db,
    openAiKey: 'test-key',
    now: () => NOW,
    model: {
      complete() {
        return Promise.resolve({
          status: 429,
          body: { error: { code: 'insufficient_quota' } },
        });
      },
    },
    fetch(url) {
      if (url.includes('cursor.com')) return Promise.resolve(new Response(RSS, { status: 200 }));
      return Promise.resolve(new Response('<rss><channel></channel></rss>', { status: 200 }));
    },
  });
  assertEquals(report.stopped, 'insufficient_quota');
  assertEquals(db.calls, 1);
  assertEquals(db.attemptsOf(key), 0);
  assertEquals(db.updates.length, 0);
});

Deno.test('a retired-model 404 stops without using an attempt', async () => {
  const db = memoryDb();
  const key = await sourceKey(
    'cursor',
    officialHttpsUrl('https://cursor.com/changelog/voice?utm_source=x', ['cursor.com', 'www.cursor.com']) ?? '',
  );
  const report = await runIngest({
    db,
    openAiKey: 'test-key',
    now: () => NOW,
    model: {
      complete() {
        return Promise.resolve({ status: 404, body: { error: { code: 'model_not_found' } } });
      },
    },
    fetch(url) {
      if (url.includes('cursor.com')) return Promise.resolve(new Response(RSS, { status: 200 }));
      return Promise.resolve(new Response('<rss><channel></channel></rss>', { status: 200 }));
    },
  });
  assertEquals(report.stopped, 'model_not_found');
  assertEquals(db.calls, 1);
  assertEquals(db.attemptsOf(key), 0);
});

const BAD_RSS = `<?xml version="1.0"?>
<rss version="2.0"><channel>
  <item>
    <title>Script</title>
    <guid>not-https</guid>
    <link href="javascript:alert(1)"/>
    <pubDate>Mon, 30 Nov 2026 20:10:00 GMT</pubDate>
    <description>bad</description>
  </item>
  <item>
    <title>Foreign</title>
    <link>http://evil.example/phish</link>
    <pubDate>Mon, 30 Nov 2026 20:10:00 GMT</pubDate>
    <description>bad</description>
  </item>
</channel></rss>`;

Deno.test('javascript and foreign-host links are dropped before rating', async () => {
  const db = memoryDb();
  const ai = model(rated);
  const report = await runIngest({
    db,
    model: ai,
    openAiKey: 'test-key',
    now: () => NOW,
    fetch(url) {
      if (url.includes('cursor.com')) return Promise.resolve(new Response(BAD_RSS, { status: 200 }));
      return Promise.resolve(new Response('<rss><channel></channel></rss>', { status: 200 }));
    },
  });
  assertEquals(report.ok, true);
  assertEquals(ai.calls.length, 0);
  assertEquals(db.calls, 0);
  assertEquals(db.updates.length, 0);
  const cursor = report.sources?.find((source) => source.source === 'cursor');
  assertEquals(cursor?.seen, 0);
  assertEquals(cursor?.error, null);
  assertEquals(cursor?.status, 'empty');
  assertEquals(db.updates.some((row) => row.source_url.includes('javascript:')), false);
  assertEquals(db.updates.some((row) => row.source_url.includes('evil.example')), false);
  assertEquals(db.updates.some((row) => row.source_url.includes('rss.xml')), false);
});

Deno.test('feed items keep their entry link and claude items keep the changelog slug', async () => {
  const db = memoryDb();
  const ai = model(rated);
  const claude = [
    '<article data-post="">',
    '<span>Nov 24, 2026</span>',
    '<h2><a href="/changelog/install-claude-artifacts-as-apps">Install Claude artifacts as apps</a></h2>',
    '<p>Install a Claude artifact as a desktop app.</p>',
    '</article>',
    '<article data-post="">',
    '<span>Nov 30, 2026</span>',
    '<h2><a href="https://evil.example/changelog/phish">Foreign</a></h2>',
    '<p>Dropped.</p>',
    '</article>',
  ].join('');
  const report = await runIngest({
    db,
    model: ai,
    openAiKey: 'test-key',
    now: () => NOW,
    fetch(url) {
      if (url.includes('cursor.com')) return Promise.resolve(new Response(RSS, { status: 200 }));
      if (url.includes('claude.com/changelog')) return Promise.resolve(new Response(claude, { status: 200 }));
      return Promise.resolve(new Response('<rss><channel></channel></rss>', { status: 200 }));
    },
  });
  assertEquals(report.ok, true);
  assertEquals(ai.calls.length, 2);
  const links = db.updates.map((row) => [row.tool_id, row.source_url]).sort();
  assertEquals(links, [
    ['claude', 'https://claude.com/changelog/install-claude-artifacts-as-apps'],
    ['cursor', 'https://cursor.com/changelog/voice'],
  ]);
  assertEquals(db.updates.some((row) => row.source_url.includes('rss.xml')), false);
  assertEquals(db.updates.some((row) => row.source_url.includes('evil.example')), false);
});

Deno.test('a changelog with no posts is parse_empty, and an out-of-window post stays empty', async () => {
  const db = memoryDb();
  const ai = model(rated);
  const missing = await runIngest({
    db,
    model: ai,
    openAiKey: 'test-key',
    now: () => NOW,
    fetch(url) {
      if (url.includes('claude.com/changelog')) {
        return Promise.resolve(new Response('<html><title>Changelog</title></html>', { status: 200 }));
      }
      return Promise.resolve(new Response('<rss><channel></channel></rss>', { status: 200 }));
    },
  });
  const claude = missing.sources?.find((source) => source.source === 'claude');
  const figma = missing.sources?.find((source) => source.source === 'figma');
  assertEquals(claude?.error, 'parse_empty');
  assertEquals(claude?.status, 'error');
  assertEquals(claude?.seen, 0);
  assertEquals(figma?.error, null);
  assertEquals(figma?.status, 'empty');
  assertEquals(ai.calls.length, 0);

  const staleDb = memoryDb();
  const stale = await runIngest({
    db: staleDb,
    model: ai,
    openAiKey: 'test-key',
    now: () => NOW,
    fetch(url) {
      if (url.includes('claude.com/changelog')) {
        return Promise.resolve(new Response(
          '<article data-post=""><span>Jan 2, 2020</span><h2><a href="/changelog/ancient-note">Ancient note</a></h2><p>Too old.</p></article>',
          { status: 200 },
        ));
      }
      return Promise.resolve(new Response('<rss><channel></channel></rss>', { status: 200 }));
    },
  });
  const aged = stale.sources?.find((source) => source.source === 'claude');
  assertEquals(aged?.error, null);
  assertEquals(aged?.status, 'empty');
  assertEquals(aged?.seen, 0);
});

Deno.test('a redirect and an oversized feed are errors and are not rated', async () => {
  const db = memoryDb();
  const ai = model(rated);
  let sawManual = false;
  const report = await runIngest({
    db,
    model: ai,
    openAiKey: 'test-key',
    now: () => NOW,
    fetch(url, init) {
      sawManual = init.redirect === 'manual';
      if (url.includes('cursor.com')) {
        return Promise.resolve(new Response(null, { status: 302, headers: { location: 'https://evil.example' } }));
      }
      if (url.includes('figma.com')) {
        return Promise.resolve(new Response('nope', {
          status: 200,
          headers: { 'content-length': String(MAX_FEED_BYTES + 1) },
        }));
      }
      return Promise.resolve(new Response('<rss><channel></channel></rss>', { status: 200 }));
    },
  });
  assertEquals(sawManual, true);
  assertEquals(ai.calls.length, 0);
  assertEquals(db.runs.find((run) => run.error === 'redirect') != null, true);
  assertEquals(db.runs.find((run) => run.error === 'too_large') != null, true);
});

function rssItem(title: string, link: string, when: string, label: string): string {
  return `<item>
    <title>${title}</title>
    <link>${link}</link>
    <pubDate>${when}</pubDate>
    <category domain="changelog-label"><![CDATA[${label}]]></category>
    <description>${title} body.</description>
  </item>`;
}

Deno.test('copilot pages keep the Copilot label and stop when a page leaves the window', async () => {
  const db = memoryDb();
  const ai = model(rated);
  const fetched: string[] = [];
  const page1 = `<rss><channel>${rssItem(
    'Copilot one',
    'https://blog.github.com/changelog/copilot-one/',
    'Mon, 30 Nov 2026 12:00:00 GMT',
    'Copilot',
  )}${rssItem(
    'Billing',
    'https://blog.github.com/changelog/billing/',
    'Mon, 30 Nov 2026 12:00:00 GMT',
    'Account Management',
  )}</channel></rss>`;
  const page2 = `<rss><channel>${rssItem(
    'Copilot two',
    'https://blog.github.com/changelog/copilot-two/',
    'Tue, 24 Nov 2026 12:00:00 GMT',
    'Copilot',
  )}</channel></rss>`;
  const page3 = `<rss><channel>${rssItem(
    'Old copilot',
    'https://blog.github.com/changelog/old-copilot/',
    'Sun, 01 Nov 2026 12:00:00 GMT',
    'Copilot',
  )}</channel></rss>`;
  const report = await runIngest({
    db,
    model: ai,
    openAiKey: 'test-key',
    now: () => NOW,
    fetch(url) {
      if (!url.includes('blog.github.com/changelog/feed')) {
        return Promise.resolve(new Response('<rss><channel></channel></rss>', { status: 200 }));
      }
      fetched.push(url);
      if (url.includes('paged=3')) return Promise.resolve(new Response(page3, { status: 200 }));
      if (url.includes('paged=2')) return Promise.resolve(new Response(page2, { status: 200 }));
      if (url.includes('paged=')) return Promise.resolve(new Response('<rss><channel></channel></rss>', { status: 200 }));
      return Promise.resolve(new Response(page1, { status: 200 }));
    },
  });
  assertEquals(report.ok, true);
  assertEquals(fetched.some((url) => url.includes('paged=2')), true);
  assertEquals(fetched.some((url) => url.includes('paged=3')), true);
  assertEquals(fetched.some((url) => url.includes('paged=4')), false);
  const copilot = report.sources?.find((source) => source.source === 'github-copilot');
  assertEquals(copilot?.error, null);
  assertEquals(copilot?.seen, 2);
  assertEquals(ai.calls.length, 2);
  assertEquals(
    db.updates.map((row) => row.source_url).sort(),
    [
      'https://blog.github.com/changelog/copilot-one',
      'https://blog.github.com/changelog/copilot-two',
    ],
  );
});

Deno.test('a later changelog page redirect drops the source instead of rating page one', async () => {
  const db = memoryDb();
  const ai = model(rated);
  const page1 = `<rss><channel>${rssItem(
    'Copilot one',
    'https://blog.github.com/changelog/copilot-one/',
    'Mon, 30 Nov 2026 12:00:00 GMT',
    'Copilot',
  )}</channel></rss>`;
  const report = await runIngest({
    db,
    model: ai,
    openAiKey: 'test-key',
    now: () => NOW,
    fetch(url) {
      if (!url.includes('blog.github.com/changelog/feed')) {
        return Promise.resolve(new Response('<rss><channel></channel></rss>', { status: 200 }));
      }
      if (url.includes('paged=')) {
        return Promise.resolve(new Response(null, { status: 302, headers: { location: 'https://evil.example/feed' } }));
      }
      return Promise.resolve(new Response(page1, { status: 200 }));
    },
  });
  const copilot = report.sources?.find((source) => source.source === 'github-copilot');
  assertEquals(copilot?.error, 'redirect');
  assertEquals(copilot?.status, 'error');
  assertEquals(ai.calls.length, 0);
  assertEquals(db.updates.length, 0);
});

Deno.test('grok fragments stay distinct source urls', async () => {
  const db = memoryDb();
  const ai = model(rated);
  const rss = `<?xml version="1.0"?><rss><channel>
    <item>
      <title>Routine dialog</title>
      <link>https://grok.com/product/bot/changelog#v1.7.0</link>
      <guid>https://grok.com/product/bot/changelog#v1.7.0</guid>
      <pubDate>Thu, 03 Dec 2026 00:00:00 GMT</pubDate>
      <description>Routines open in a dialog.</description>
    </item>
    <item>
      <title>Apple Health</title>
      <link>https://grok.com/product/bot/changelog#ios-v1.30.0</link>
      <guid>https://grok.com/product/bot/changelog#ios-v1.30.0</guid>
      <pubDate>Fri, 04 Dec 2026 00:00:00 GMT</pubDate>
      <description>The Bot can read Health data.</description>
    </item>
  </channel></rss>`;
  const report = await runIngest({
    db,
    model: ai,
    openAiKey: 'test-key',
    now: () => Date.parse('2026-12-05T15:00:00Z'),
    fetch(url) {
      if (url.includes('grok.com/product/bot/changelog/rss.xml')) {
        return Promise.resolve(new Response(rss, { status: 200 }));
      }
      return Promise.resolve(new Response('<rss><channel></channel></rss>', { status: 200 }));
    },
  });
  assertEquals(report.ok, true);
  const grok = report.sources?.find((source) => source.source === 'grokbot');
  assertEquals(grok?.seen, 2);
  assertEquals(db.updates.length, 2);
  assertEquals(
    db.updates.map((row) => row.source_url).sort(),
    [
      'https://grok.com/product/bot/changelog#ios-v1.30.0',
      'https://grok.com/product/bot/changelog#v1.7.0',
    ],
  );
});

Deno.test('the cron slot changes which source is rated first', async () => {
  const feed = (link: string, title: string) => `<?xml version="1.0"?><rss><channel>
    <item>
      <title>${title}</title>
      <link>${link}</link>
      <pubDate>Mon, 30 Nov 2026 12:00:00 GMT</pubDate>
      <description>${title} body.</description>
    </item>
  </channel></rss>`;
  const run = async (now: number) => {
    const db = memoryDb();
    await runIngest({
      db,
      model: model(rated),
      openAiKey: 'test-key',
      now: () => now,
      fetch(url) {
        if (url.includes('figma.com')) {
          return Promise.resolve(new Response(feed('https://www.figma.com/release-notes/grids', 'Grids'), { status: 200 }));
        }
        if (url.includes('cursor.com')) {
          return Promise.resolve(new Response(feed('https://cursor.com/changelog/voice', 'Voice'), { status: 200 }));
        }
        return Promise.resolve(new Response('<rss><channel></channel></rss>', { status: 200 }));
      },
    });
    return db.updates[0]?.tool_id;
  };
  assertEquals(await run(Date.parse('2026-12-01T00:30:00Z')), 'figma');
  assertEquals(await run(Date.parse('2026-12-01T03:30:00Z')), 'cursor');
});

Deno.test('readLimitedBody rejects a stream over its cap', async () => {
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new Uint8Array(8));
      controller.close();
    },
  });
  await assertRejects(() => readLimitedBody(new Response(body), 4), Error, 'too_large');
});
