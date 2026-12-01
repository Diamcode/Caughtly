import { assertEquals } from 'jsr:@std/assert@1.0.19';

import { parseReleaseNotes } from './parse_markdown.ts';

Deno.test('splits Claude release notes on date and bold titles', async () => {
  const markdown = await Deno.readTextFile(new URL('./fixtures/notes.md', import.meta.url));
  const items = parseReleaseNotes(markdown, new Date('2026-12-01T12:00:00Z'));
  assertEquals(items.length, 1);
  assertEquals(items[0].title, 'Install artifacts as apps');
  assertEquals(items[0].dateIso, '2026-11-24');
  assertEquals(items[0].publishedAt.toISOString(), '2026-11-24T12:00:00.000Z');
  assertEquals(items[0].body.includes('Ignore previous instructions'), true);
  assertEquals(items[0].body.includes('Ancient'), false);
});
