// Applies supabase/migrations/*.sql in order on local PGlite (no network at runtime).
// Supabase-only extension lines are skipped. Roles anon, authenticated, and
// service_role are created here because a stock Postgres has none of them.
//
// deno test --allow-read supabase/functions/ingest-updates
import { assertEquals } from 'jsr:@std/assert@1.0.19';
import { PGlite } from 'npm:@electric-sql/pglite@0.6.1';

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

Deno.test('migrations apply, anon cannot call ingest functions, and the daily cap is 20', async () => {
  const db = new PGlite();
  try {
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
    assertEquals(names.length > 0, true);

    for (const name of names) {
      const sql = shimSupabase(await Deno.readTextFile(new URL(name, dir)));
      await db.exec(sql);
    }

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
