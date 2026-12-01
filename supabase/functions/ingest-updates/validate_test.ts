import { assertEquals } from 'jsr:@std/assert@1.0.19';

import { validateAiOutput } from './validate.ts';

function good(overrides: Record<string, unknown> = {}) {
  return {
    title: 'Voice chat with agents',
    summary: 'You can talk to an agent while it works.',
    body: 'Cursor added a two-way voice conversation in the agents window.',
    impact: 'Useful',
    for_you: {
      designer: null,
      engineer: 'Ask what the agent is doing without typing.',
      product: null,
      founder: null,
      other: null,
    },
    relevance: { designer: 10, engineer: 90, product: 20, founder: null, other: null },
    roles: ['engineer'],
    changes: ['Voice chat works in the agents window.', 'Dictation is unchanged.'],
    steps: ['Update Cursor.', 'Open an agent and start a voice chat.'],
    prompt: null,
    tags: ['Voice', 'agents'],
    skip: false,
    skip_reason: null,
    ...overrides,
  };
}

Deno.test('accepts a relevant item and drops roles under 40', () => {
  const verdict = validateAiOutput(good());
  assertEquals(verdict.ok, true);
  if (!verdict.ok || verdict.action !== 'publish') throw new Error('expected publish');
  assertEquals(verdict.value.roles, ['engineer']);
  assertEquals(verdict.value.relevance, { engineer: 90 });
  assertEquals(verdict.value.forYou.engineer, 'Ask what the agent is doing without typing.');
  assertEquals(verdict.value.tags, ['voice', 'agents']);
});

Deno.test('skips an explicit skip and an item nobody scores at 40', () => {
  const skipped = validateAiOutput(good({ skip: true, skip_reason: 'Billing only.' }));
  assertEquals(skipped, { ok: true, action: 'skip', reason: 'Billing only.' });

  const low = validateAiOutput(good({
    relevance: { designer: 10, engineer: 39, product: 0, founder: null, other: null },
  }));
  assertEquals(low, { ok: true, action: 'skip', reason: 'below relevance threshold' });
});

Deno.test('rejects a bad impact, a score of 101, and an unknown role', () => {
  assertEquals(validateAiOutput(good({ impact: 'Huge' })).ok, false);
  assertEquals(
    validateAiOutput(good({
      relevance: { designer: 101, engineer: 90, product: null, founder: null, other: null },
    })).ok,
    false,
  );
  assertEquals(validateAiOutput(good({ roles: ['admin'] })).ok, false);
});
