import { assertEquals } from 'jsr:@std/assert@1.0.19';

import { parseChangelog, parseDatedNotes } from './parse_changelog.ts';

const PAGE = 'https://claude.com/changelog';
const NOW = new Date('2026-12-05T12:00:00Z');

Deno.test('reads Claude changelog articles and drops old, foreign, and filter links', async () => {
  const html = await Deno.readTextFile(new URL('./fixtures/changelog.html', import.meta.url));
  const parsed = parseChangelog(html, NOW, PAGE);
  assertEquals(parsed.posts, 5);
  assertEquals(parsed.items.length, 2);
  assertEquals(parsed.items[0].title, 'Inference hooks can now check uploaded files');
  assertEquals(parsed.items[0].dateIso, '2026-12-04');
  assertEquals(parsed.items[0].publishedAt.toISOString(), '2026-12-04T12:00:00.000Z');
  assertEquals(parsed.items[0].link, 'https://claude.com/changelog/inference-hooks-check-uploaded-files');
  assertEquals(
    parsed.items[0].body,
    "File checks, now in beta for Inference hooks, let your organization's endpoint deny covered file uploads in claude.ai before Claude stores them.",
  );
  assertEquals(parsed.items[0].body.includes('&#x27;'), false);
  assertEquals(parsed.items[1].title, 'Install Claude artifacts as apps');
  assertEquals(parsed.items[1].dateIso, '2026-11-24');
  assertEquals(parsed.items[1].publishedAt.toISOString(), '2026-11-24T12:00:00.000Z');
  assertEquals(parsed.items[1].link, 'https://claude.com/changelog/install-claude-artifacts-as-apps');
  assertEquals(parsed.items[1].body.includes('Ignore previous instructions'), true);
  assertEquals(parsed.items[1].body.includes('Ancient'), false);
  assertEquals(parsed.items.some((item) => item.title === 'Foreign' || item.title === 'Not an entry'), false);
});

Deno.test('a classless article still parses, and an impossible date does not', () => {
  const html = [
    '<article data-post="">',
    '<span>Nov 30, 2026</span>',
    '<h2><a href="/changelog/cards-come-to-iphone-and-android">Quiz, translation, and link cards on mobile</a></h2>',
    '<p>The Claude apps for iPhone and Android can now answer with quiz cards.</p>',
    '</article>',
    '<article data-post="">',
    '<span>Feb 31, 2026</span>',
    '<h2><a href="/changelog/not-a-day">Not a day</a></h2>',
    '<p>February 31 is not a date.</p>',
    '</article>',
  ].join('');
  const parsed = parseChangelog(html, NOW, PAGE);
  assertEquals(parsed.posts, 2);
  assertEquals(parsed.items.length, 1);
  assertEquals(parsed.items[0].link, 'https://claude.com/changelog/cards-come-to-iphone-and-android');
});

Deno.test('no article data-post elements is a distinct empty parse', () => {
  const parsed = parseChangelog('<html><title>Changelog</title></html>', NOW, PAGE);
  assertEquals(parsed.posts, 0);
  assertEquals(parsed.items.length, 0);
  const stale = parseChangelog(
    '<article data-post=""><span>Jan 2, 2020</span><h2><a href="/changelog/ancient-note">Ancient note</a></h2><p>Too old.</p></article>',
    NOW,
    PAGE,
  );
  assertEquals(stale.posts, 1);
  assertEquals(stale.items.length, 0);
});

const HELP = 'https://help.openai.com/en/articles/6825453-chatgpt-release-notes';

Deno.test('reads ChatGPT dated headings and drops abbreviated, script, and old notes', async () => {
  const html = await Deno.readTextFile(new URL('./fixtures/chatgpt-release-notes.html', import.meta.url));
  const parsed = parseDatedNotes(html, NOW, HELP);
  assertEquals(parsed.posts, 3);
  assertEquals(parsed.items.length, 2);
  assertEquals(parsed.items[0].title, 'Composer predictions for ChatGPT Pro');
  assertEquals(parsed.items[0].dateIso, '2026-12-04');
  assertEquals(parsed.items[0].publishedAt.toISOString(), '2026-12-04T12:00:00.000Z');
  assertEquals(parsed.items[0].link, HELP);
  assertEquals(parsed.items[0].body.includes('now out of beta'), true);
  assertEquals(parsed.items[0].body.includes('Ignore previous instructions'), true);
  assertEquals(parsed.items[0].body.includes('From script'), false);
  assertEquals(parsed.items[0].body.includes('Ancient'), false);
  assertEquals(parsed.items[1].title.includes('Dots are now available'), true);
  assertEquals(parsed.items[1].dateIso, '2026-12-02');
  assertEquals(parsed.items.some((item) => item.title === 'Abbreviated history'), false);
  assertEquals(parsed.items.some((item) => item.title === 'Was this article helpful?'), false);
});

Deno.test('a help page with no dated notes is a distinct empty parse', () => {
  const parsed = parseDatedNotes('<html><title>ChatGPT release notes</title></html>', NOW, HELP);
  assertEquals(parsed.posts, 0);
  assertEquals(parsed.items.length, 0);
  const impossible = parseDatedNotes(
    '<h1>February 31, 2026</h1><h2>Not a day</h2><p>February 31 is not a date.</p>',
    NOW,
    HELP,
  );
  assertEquals(impossible.posts, 0);
  assertEquals(impossible.items.length, 0);
});
