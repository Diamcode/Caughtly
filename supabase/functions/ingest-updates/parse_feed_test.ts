import { assertEquals } from 'jsr:@std/assert@1.0.19';

import { parseFeed } from './parse_feed.ts';
import { canonicalFor } from './source_key.ts';

const NOW = new Date('2026-12-01T12:00:00Z');

Deno.test('parses RSS, drops undated and old items, and prefers encoded content', async () => {
  const xml = await Deno.readTextFile(new URL('./fixtures/sample.rss', import.meta.url));
  const items = parseFeed(xml, 'cursor', NOW);
  assertEquals(items.length, 1);
  assertEquals(items[0].title, 'Voice mode');
  assertEquals(items[0].body, 'Talk to agents.');
  assertEquals(items[0].guid, null);
  assertEquals(
    canonicalFor(items[0].guid, items[0].link),
    'https://cursor.com/changelog/voice',
  );
});

Deno.test('parses Atom, decodes entities, and strips html', async () => {
  const xml = await Deno.readTextFile(new URL('./fixtures/sample.atom', import.meta.url));
  const items = parseFeed(xml, 'figma', NOW);
  assertEquals(items.length, 1);
  assertEquals(items[0].title, 'Tokens & grids');
  assertEquals(items[0].body, 'Export CSS.');
  assertEquals(
    canonicalFor(items[0].guid, items[0].link),
    'https://www.figma.com/release-notes/tokens',
  );
});
