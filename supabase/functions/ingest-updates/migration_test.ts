// Applies supabase/migrations/*.sql in order on local PGlite (no network at runtime).
// Supabase-only extension lines are skipped. Roles anon, authenticated, and
// service_role are created here because a stock Postgres has none of them.
//
// deno test --allow-read supabase/functions/ingest-updates
import { assertEquals } from 'jsr:@std/assert@1.0.19';
import { PGlite } from 'npm:@electric-sql/pglite@0.6.1';

import { LOOKBACK_MS } from './constants.ts';

const EXPECTED = [
  'ingest_add_ai_tokens',
  'ingest_finish_run',
  'ingest_reserve_ai_call',
  'ingest_save_item',
  'ingest_set_item',
  'ingest_start_run',
  'ingest_terminal_keys',
  'ingest_try_lock',
  'ingest_unlock',
];

function shimSupabase(sql: string): string {
  return sql.replace(/^create extension\b[^;]*;/gim, '-- shimmed extension');
}

async function applyMigrations(db: PGlite): Promise<void> {
  await db.exec(`
    create role anon nologin;
    create role authenticated nologin;
    create role service_role nologin bypassrls;
  `);
  const dir = new URL('../../migrations/', import.meta.url);
  const names: string[] = [];
  for await (const entry of Deno.readDir(dir)) {
    if (entry.isFile && entry.name.endsWith('.sql')) names.push(entry.name);
  }
  names.sort();
  if (names.length === 0) throw new Error('no migrations');
  for (const name of names) {
    const sql = shimSupabase(await Deno.readTextFile(new URL(name, dir)));
    await db.exec(sql);
  }
}

Deno.test('migrations apply, anon cannot call ingest functions, and the daily cap is 20', async () => {
  const db = new PGlite();
  try {
    await applyMigrations(db);

    const functions = await db.query<{ proname: string; anon_exec: boolean; auth_exec: boolean }>(`
      select p.proname,
             pg_catalog.has_function_privilege('anon', p.oid, 'execute') as anon_exec,
             pg_catalog.has_function_privilege('authenticated', p.oid, 'execute') as auth_exec
      from pg_catalog.pg_proc p
      join pg_catalog.pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname like 'ingest\\_%'
      order by p.proname
    `);
    assertEquals(functions.rows.map((row) => row.proname), EXPECTED);
    assertEquals(functions.rows.every((row) => row.anon_exec === false && row.auth_exec === false), true);

    await db.exec('set role anon');
    let denied = false;
    try {
      await db.query('select public.ingest_reserve_ai_call()');
    } catch (err) {
      denied = /permission denied/i.test(err instanceof Error ? err.message : String(err));
      if (!denied) throw err;
    } finally {
      await db.exec('reset role');
    }
    assertEquals(denied, true);

    await db.exec('set role service_role');
    const counts: Array<number | null> = [];
    try {
      for (let i = 0; i < 21; i++) {
        const row = await db.query<{ n: number | null }>('select public.ingest_reserve_ai_call() as n');
        counts.push(row.rows[0].n);
      }
    } finally {
      await db.exec('reset role');
    }
    assertEquals(counts.slice(0, 20), Array.from({ length: 20 }, (_, i) => i + 1));
    assertEquals(counts[20], null);
  } finally {
    await db.close();
  }
});

Deno.test('cleanup drops only expired rows and anon cannot run it', async () => {
  // 40-day catalog retention and 30-day item retention both outlast the
  // 14-day feed window, so deleting an old updates row cannot make that
  // item eligible to be rated again.
  const lookbackDays = LOOKBACK_MS / (24 * 60 * 60 * 1000);
  assertEquals(lookbackDays, 14);
  assertEquals(30 > lookbackDays && 40 > 30, true);

  const db = new PGlite();
  try {
    await applyMigrations(db);
    await db.exec(`
      insert into public.updates (
        source_key, tool_id, tool_name, title, summary, body,
        published_at, published_hour, impact, source_url
      ) values
        ('keep-update', 'cursor', 'Cursor', 't', 's', 'b', current_date - 10, 12, 'Minor', 'https://cursor.com/changelog/keep'),
        ('drop-update', 'cursor', 'Cursor', 't', 's', 'b', current_date - 41, 12, 'Minor', 'https://cursor.com/changelog/drop');

      insert into ingest.items (
        source_key, tool_id, canonical_url, title_raw, body_raw, published_at, status, created_at
      ) values
        ('keep-item', 'cursor', 'https://cursor.com/a', 't', 'b', now() - interval '2 days', 'published', now() - interval '2 days'),
        ('drop-update', 'cursor', 'https://cursor.com/changelog/drop', 't', 'b', now() - interval '41 days', 'published', now() - interval '20 days'),
        ('old-item', 'cursor', 'https://cursor.com/old', 't', 'b', now() - interval '41 days', 'published', now() - interval '31 days'),
        ('pending-in-window', 'cursor', 'https://cursor.com/pending', 't', 'b', now() - interval '3 days', 'pending', now() - interval '31 days'),
        ('pending-stale', 'cursor', 'https://cursor.com/stale', 't', 'b', now() - interval '20 days', 'pending', now() - interval '31 days');

      insert into ingest.source_runs (source_id, started_at, status) values
        ('cursor', now() - interval '2 days', 'ok'),
        ('cursor', now() - interval '31 days', 'ok');

      insert into ingest.ai_usage (usage_date, calls) values
        (current_date - 2, 1),
        (current_date - 31, 1);
    `);

    const deleted = await db.query<{
      updates_deleted: number;
      items_deleted: number;
      source_runs_deleted: number;
      ai_usage_deleted: number;
    }>('select * from ingest.cleanup()');
    assertEquals(deleted.rows[0], {
      updates_deleted: 1,
      items_deleted: 2,
      source_runs_deleted: 1,
      ai_usage_deleted: 1,
    });

    const updates = await db.query<{ source_key: string }>('select source_key from public.updates order by 1');
    assertEquals(updates.rows.map((row) => row.source_key), ['keep-update']);

    const items = await db.query<{ source_key: string }>('select source_key from ingest.items order by 1');
    assertEquals(items.rows.map((row) => row.source_key), ['drop-update', 'keep-item', 'pending-in-window']);

    const runs = await db.query<{ n: number }>(
      "select count(*)::int as n from ingest.source_runs where started_at > now() - interval '10 days'",
    );
    assertEquals(runs.rows[0].n, 1);
    const usage = await db.query<{ usage_date: string }>(
      'select usage_date::text from ingest.ai_usage order by 1',
    );
    assertEquals(usage.rows.length, 1);

    await db.exec('set role anon');
    let denied = false;
    try {
      await db.query('select * from ingest.cleanup()');
    } catch (err) {
      denied = /permission denied/i.test(err instanceof Error ? err.message : String(err));
      if (!denied) throw err;
    } finally {
      await db.exec('reset role');
    }
    assertEquals(denied, true);
  } finally {
    await db.close();
  }
});

Deno.test('new ingest tools are allowed and midjourney stays out of the job', async () => {
  const db = new PGlite();
  try {
    await applyMigrations(db);
    await db.exec(`
      insert into public.updates (
        source_key, tool_id, tool_name, title, summary, body,
        published_at, published_hour, impact, source_url
      ) values (
        'grok-row', 'grokbot', 'Grok Bot', 't', 's', 'b',
        current_date, 12, 'Minor', 'https://grok.com/product/bot/changelog#v1.7.0'
      );
    `);
    const catalog = await db.query<{ tool_id: string }>(
      "select tool_id from public.updates where source_key = 'grok-row'",
    );
    assertEquals(catalog.rows[0].tool_id, 'grokbot');

    let rejected = false;
    try {
      await db.exec(`
        insert into public.updates (
          source_key, tool_id, tool_name, title, summary, body,
          published_at, published_hour, impact, source_url
        ) values (
          'nope', 'not-a-tool', 'Nope', 't', 's', 'b',
          current_date, 12, 'Minor', 'https://example.com'
        );
      `);
    } catch (err) {
      rejected = /check/i.test(err instanceof Error ? err.message : String(err));
      if (!rejected) throw err;
    }
    assertEquals(rejected, true);

    await db.exec('set role service_role');
    const started = await db.query<{ id: string }>(
      "select public.ingest_start_run('grokbot')::text as id",
    );
    assertEquals(typeof started.rows[0].id, 'string');
    await db.query(
      `select public.ingest_save_item(
        'chatgpt:abc12345',
        'chatgpt',
        'https://help.openai.com/en/articles/6825453-chatgpt-release-notes',
        null,
        'Composer predictions',
        'Predictions are out of beta.',
        now()
      )`,
    );
    const saved = await db.query<{ tool_id: string }>(
      "select tool_id from ingest.items where source_key = 'chatgpt:abc12345'",
    );
    assertEquals(saved.rows[0].tool_id, 'chatgpt');

    let unknown = false;
    try {
      await db.query("select public.ingest_start_run('midjourney')");
    } catch (err) {
      unknown = /unknown source/i.test(err instanceof Error ? err.message : String(err));
      if (!unknown) throw err;
    }
    assertEquals(unknown, true);
  } finally {
    await db.exec('reset role');
    await db.close();
  }
});

Deno.test('marketing is an allowed role and importance is nullable 0 to 100', async () => {
  const db = new PGlite();
  try {
    await applyMigrations(db);
    await db.exec(`
      insert into public.updates (
        source_key, tool_id, tool_name, title, summary, body,
        published_at, published_hour, impact, source_url, roles, importance
      ) values
        (
          'marketing-row', 'claude', 'Claude', 't', 's', 'b',
          current_date, 12, 'Useful', 'https://claude.com/changelog/m',
          array['marketing'], 100
        ),
        (
          'legacy-row', 'cursor', 'Cursor', 't', 's', 'b',
          current_date, 11, 'Minor', 'https://cursor.com/changelog/legacy',
          array['engineer'], null
        );
    `);
    const rows = await db.query<{ source_key: string; importance: number | null }>(
      'select source_key, importance from public.updates order by source_key',
    );
    assertEquals(rows.rows, [
      { source_key: 'legacy-row', importance: null },
      { source_key: 'marketing-row', importance: 100 },
    ]);

    await db.exec(`
      insert into public.updates (
        source_key, tool_id, tool_name, title, summary, body,
        published_at, published_hour, impact, source_url
      ) values (
        'omitted', 'figma', 'Figma', 't', 's', 'b',
        current_date, 10, 'Minor', 'https://www.figma.com/release-notes/omitted'
      );
    `);
    const omitted = await db.query<{ importance: number | null }>(
      "select importance from public.updates where source_key = 'omitted'",
    );
    assertEquals(omitted.rows[0].importance, null);

    let badRole = false;
    try {
      await db.exec(`
        insert into public.updates (
          source_key, tool_id, tool_name, title, summary, body,
          published_at, published_hour, impact, source_url, roles
        ) values (
          'bad-role', 'cursor', 'Cursor', 't', 's', 'b',
          current_date, 9, 'Minor', 'https://cursor.com/changelog/bad',
          array['nope']
        );
      `);
    } catch (err) {
      badRole = /check/i.test(err instanceof Error ? err.message : String(err));
      if (!badRole) throw err;
    }
    assertEquals(badRole, true);

    let badScore = false;
    try {
      await db.exec(`
        insert into public.updates (
          source_key, tool_id, tool_name, title, summary, body,
          published_at, published_hour, impact, source_url, importance
        ) values (
          'bad-score', 'cursor', 'Cursor', 't', 's', 'b',
          current_date, 8, 'Minor', 'https://cursor.com/changelog/score',
          101
        );
      `);
    } catch (err) {
      badScore = /check/i.test(err instanceof Error ? err.message : String(err));
      if (!badScore) throw err;
    }
    assertEquals(badScore, true);
  } finally {
    await db.close();
  }
});

Deno.test('cleanup cron is a daily SQL call with no secret', async () => {
  const sql = await Deno.readTextFile(new URL('../../cron/ingest_updates.sql', import.meta.url));
  assertEquals(sql.includes("'ingest-cleanup-daily'"), true);
  assertEquals(sql.includes("'40 3 * * *'"), true);
  assertEquals(sql.includes('select ingest.cleanup()'), true);
});
