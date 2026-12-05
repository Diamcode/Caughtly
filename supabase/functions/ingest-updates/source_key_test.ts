import { assertEquals } from 'jsr:@std/assert@1.0.19';

import { canonicalIdentity, claudeCanonical, officialHttpsUrl, sourceKey, sourceUrlFor } from './source_key.ts';

const CURSOR = ['cursor.com', 'www.cursor.com'];

Deno.test('keeps https links on an allowed host and strips tracking', () => {
  assertEquals(
    officialHttpsUrl('https://Cursor.com/changelog/voice/?utm_source=x&b=2&a=1#top', CURSOR),
    'https://cursor.com/changelog/voice?a=1&b=2',
  );
});

Deno.test('upgrades http only on an allowed host', () => {
  assertEquals(officialHttpsUrl('javascript:alert(1)', CURSOR), null);
  assertEquals(officialHttpsUrl('http://evil.example/phish', CURSOR), null);
  assertEquals(officialHttpsUrl('https://evil.example/phish', CURSOR), null);
  assertEquals(
    officialHttpsUrl('http://cursor.com/changelog/voice', CURSOR),
    'https://cursor.com/changelog/voice',
  );
  assertEquals(
    sourceUrlFor('javascript:alert(1)', 'not-https', CURSOR),
    null,
  );
  assertEquals(
    sourceUrlFor('http://evil.example/phish', null, CURSOR),
    null,
  );
});

Deno.test('a non-url guid does not replace a valid link, and a bad guid is not a fallback', () => {
  assertEquals(
    sourceUrlFor('https://cursor.com/changelog/voice?utm_campaign=a', 'entry-1', CURSOR),
    'https://cursor.com/changelog/voice',
  );
  assertEquals(
    sourceUrlFor('javascript:alert(1)', 'https://www.cursor.com/changelog/voice/', CURSOR),
    'https://www.cursor.com/changelog/voice',
  );
});

Deno.test('a fragment is kept only when the source asks for it', async () => {
  const hosts = ['grok.com'];
  const dialog = 'https://grok.com/product/bot/changelog#v1.7.0';
  const health = 'https://grok.com/product/bot/changelog#ios-v1.30.0';
  assertEquals(officialHttpsUrl(dialog, hosts), 'https://grok.com/product/bot/changelog');
  assertEquals(officialHttpsUrl(dialog, hosts, true), dialog);
  assertEquals(officialHttpsUrl('https://evil.example/changelog#v1', hosts, true), null);
  assertEquals(officialHttpsUrl('javascript:alert(1)#v1', hosts, true), null);
  assertEquals(sourceUrlFor(dialog, health, hosts, true), dialog);
  assertEquals(canonicalIdentity(health, dialog, hosts, true), health);
  assertEquals(canonicalIdentity(health, dialog, hosts, false), 'https://grok.com/product/bot/changelog');
  const first = await sourceKey('grokbot', dialog);
  const second = await sourceKey('grokbot', health);
  assertEquals(first === second, false);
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
