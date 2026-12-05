import { assertEquals } from 'jsr:@std/assert@1.0.19';

import { parseFeed, parseFeedPage } from './parse_feed.ts';
import { canonicalIdentity, sourceUrlFor } from './source_key.ts';

const NOW = new Date('2026-12-01T12:00:00Z');

Deno.test('parses RSS, drops undated and old items, and prefers encoded content', async () => {
  const xml = await Deno.readTextFile(new URL('./fixtures/sample.rss', import.meta.url));
  const items = parseFeed(xml, 'cursor', NOW);
  assertEquals(items.length, 1);
  assertEquals(items[0].title, 'Voice mode');
  assertEquals(items[0].body, 'Talk to agents.');
  assertEquals(items[0].guid, null);
  assertEquals(
    sourceUrlFor(items[0].link, items[0].guid, ['cursor.com', 'www.cursor.com']),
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
    sourceUrlFor(items[0].link, items[0].guid, ['www.figma.com', 'figma.com']),
    'https://www.figma.com/release-notes/tokens',
  );
});

Deno.test('keeps Copilot-labeled items and ignores a github.blog guid', async () => {
  const xml = await Deno.readTextFile(new URL('./fixtures/copilot.rss', import.meta.url));
  const now = new Date('2026-12-05T12:00:00Z');
  const page = parseFeedPage(xml, 'github-copilot', now, {
    domain: 'changelog-label',
    value: 'Copilot',
  });
  assertEquals(page.inWindow, 2);
  assertEquals(page.items.length, 1);
  assertEquals(page.items[0].title, 'GitHub Copilot in VS Code, November 2026 releases');
  assertEquals(
    sourceUrlFor(page.items[0].link, page.items[0].guid, ['blog.github.com']),
    'https://blog.github.com/changelog/2026-12-04-github-copilot-in-visual-studio-code-november-2026-releases',
  );
  assertEquals(
    canonicalIdentity(
      page.items[0].guid,
      'https://blog.github.com/changelog/2026-12-04-github-copilot-in-visual-studio-code-november-2026-releases',
      ['blog.github.com'],
    ),
    'https://blog.github.com/changelog/2026-12-04-github-copilot-in-visual-studio-code-november-2026-releases',
  );
});

Deno.test('grok items stay distinct when the fragment is kept', async () => {
  const xml = await Deno.readTextFile(new URL('./fixtures/grok.rss', import.meta.url));
  const now = new Date('2026-12-05T12:00:00Z');
  const items = parseFeed(xml, 'grokbot', now);
  assertEquals(items.length, 2);
  assertEquals(items[0].link, 'https://grok.com/product/bot/changelog#ios-v1.30.0');
  assertEquals(items[1].link, 'https://grok.com/product/bot/changelog#v1.7.0');
  assertEquals(items[0].body.includes('Health data'), true);
});
