import { assertEquals } from 'jsr:@std/assert@1.0.19';

import { canonicalFor, claudeCanonical, normalizeUrl, sourceKey } from './source_key.ts';

Deno.test('normalizes hosts, tracking params, hashes, and trailing slashes', () => {
  assertEquals(
    normalizeUrl('http://Cursor.com/changelog/voice/?utm_source=x&b=2&a=1#top'),
    'https://cursor.com/changelog/voice?a=1&b=2',
  );
});

Deno.test('guid wins over the link, and a url guid is canonicalized', () => {
  assertEquals(
    canonicalFor('entry-1', 'https://cursor.com/changelog/voice?utm_campaign=a'),
    'entry-1',
  );
  assertEquals(
    canonicalFor('https://cursor.com/changelog/voice/?utm_campaign=a#x', 'https://ignored.example'),
    'https://cursor.com/changelog/voice',
  );
});

Deno.test('source keys are stable for the same tool and canonical', async () => {
  const first = await sourceKey('cursor', 'https://cursor.com/changelog/voice');
  const second = await sourceKey('cursor', 'https://cursor.com/changelog/voice');
  const other = await sourceKey('figma', 'https://cursor.com/changelog/voice');
  assertEquals(first, second);
  assertEquals(first.startsWith('cursor:'), true);
  assertEquals(first.length, 'cursor:'.length + 24);
  assertEquals(other === first, false);
  assertEquals(claudeCanonical('2026-11-24', 'Install  Artifacts'), 'claude-release:2026-11-24:install artifacts');
});
