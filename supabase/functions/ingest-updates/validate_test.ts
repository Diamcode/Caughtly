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
      marketing: null,
      other: null,
    },
    relevance: {
      designer: 10,
      engineer: 90,
      product: 20,
      founder: null,
      marketing: null,
      other: null,
    },
    roles: ['engineer'],
    importance: 64,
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
  assertEquals(verdict.value.importance, 64);
  assertEquals(verdict.value.tags, ['voice', 'agents']);
});

Deno.test('keeps marketing at 40 and drops it under 40', () => {
  const kept = validateAiOutput(good({
    relevance: { designer: null, engineer: null, product: null, founder: null, marketing: 40, other: null },
    for_you: {
      designer: null,
      engineer: null,
      product: null,
      founder: null,
      marketing: 'Turn the changelog into a launch post.',
      other: null,
    },
  }));
  assertEquals(kept.ok, true);
  if (!kept.ok || kept.action !== 'publish') throw new Error('expected publish');
  assertEquals(kept.value.roles, ['marketing']);
  assertEquals(kept.value.relevance, { marketing: 40 });
  assertEquals(kept.value.forYou.marketing, 'Turn the changelog into a launch post.');

  const dropped = validateAiOutput(good({
    relevance: { designer: null, engineer: null, product: null, founder: null, marketing: 39, other: null },
  }));
  assertEquals(dropped, { ok: true, action: 'skip', reason: 'below relevance threshold' });
});

Deno.test('importance is 0 to 100 on publish and is ignored when skip is true', () => {
  const zero = validateAiOutput(good({ importance: 0 }));
  assertEquals(zero.ok, true);
  if (!zero.ok || zero.action !== 'publish') throw new Error('expected publish');
  assertEquals(zero.value.importance, 0);

  const hundred = validateAiOutput(good({ importance: 100 }));
  assertEquals(hundred.ok, true);
  if (!hundred.ok || hundred.action !== 'publish') throw new Error('expected publish');
  assertEquals(hundred.value.importance, 100);

  assertEquals(validateAiOutput(good({ importance: 101 })).ok, false);
  assertEquals(validateAiOutput(good({ importance: -1 })).ok, false);
  assertEquals(validateAiOutput(good({ importance: 80.5 })).ok, false);
  const { importance: _dropped, ...missing } = good();
  assertEquals(validateAiOutput(missing).ok, false);

  const skipped = validateAiOutput(good({ skip: true, skip_reason: 'Billing only.', importance: null }));
  assertEquals(skipped, { ok: true, action: 'skip', reason: 'Billing only.' });
});

Deno.test('skips an explicit skip and an item nobody scores at 40', () => {
  const skipped = validateAiOutput(good({ skip: true, skip_reason: 'Billing only.' }));
  assertEquals(skipped, { ok: true, action: 'skip', reason: 'Billing only.' });

  const low = validateAiOutput(good({
    relevance: { designer: 10, engineer: 39, product: 0, founder: null, other: null },
  }));
  assertEquals(low, { ok: true, action: 'skip', reason: 'below relevance threshold' });
});

Deno.test('clips over-long title, summary, and body on a sentence boundary', () => {
  const title = 'Voice chat is now in the agents window today. ' + 'x'.repeat(200);
  const summary = 'You can talk while the agent works today. ' + 'y'.repeat(200);
  const body = 'Cursor added a two-way voice conversation today. ' + 'z'.repeat(900);
  const verdict = validateAiOutput(good({ title, summary, body }));
  assertEquals(verdict.ok, true);
  if (!verdict.ok || verdict.action !== 'publish') throw new Error('expected publish');
  assertEquals(verdict.value.title, 'Voice chat is now in the agents window today.');
  assertEquals(verdict.value.summary, 'You can talk while the agent works today.');
  assertEquals(verdict.value.body, 'Cursor added a two-way voice conversation today.');
  assertEquals(verdict.value.title.length <= 120, true);
  assertEquals(verdict.value.summary.length <= 180, true);
  assertEquals(verdict.value.body.length <= 800, true);
});

Deno.test('clips a title with no sentence boundary on a word boundary', () => {
  const title = Array.from({ length: 30 }, () => 'alpha').join(' ');
  const verdict = validateAiOutput(good({ title }));
  assertEquals(verdict.ok, true);
  if (!verdict.ok || verdict.action !== 'publish') throw new Error('expected publish');
  assertEquals(verdict.value.title.includes('.'), false);
  assertEquals(verdict.value.title.endsWith('alpha'), true);
  assertEquals(verdict.value.title.length <= 120, true);
  assertEquals(title.startsWith(verdict.value.title), true);
});

Deno.test('uses the summary when the body is empty', () => {
  const verdict = validateAiOutput(good({ body: '   ' }));
  assertEquals(verdict.ok, true);
  if (!verdict.ok || verdict.action !== 'publish') throw new Error('expected publish');
  assertEquals(verdict.value.body, 'You can talk to an agent while it works.');
  assertEquals(verdict.value.summary, verdict.value.body);
});

Deno.test('still rejects an empty title', () => {
  assertEquals(validateAiOutput(good({ title: '  ' })), { ok: false, reason: 'text' });
});

Deno.test('accepts one to four changes and clips a long change', () => {
  const one = validateAiOutput(good({
    changes: ['Voice chat works in the agents window.'],
  }));
  assertEquals(one.ok, true);
  if (!one.ok || one.action !== 'publish') throw new Error('expected publish');
  assertEquals(one.value.changes, ['Voice chat works in the agents window.']);

  assertEquals(validateAiOutput(good({ changes: ['  ', ''] })), { ok: false, reason: 'changes' });
  assertEquals(validateAiOutput(good({ changes: [] })), { ok: false, reason: 'changes' });
  assertEquals(
    validateAiOutput(good({ changes: ['Voice chat works in the agents window.', 2] })),
    { ok: false, reason: 'changes' },
  );

  const five = validateAiOutput(good({
    changes: ['One.', 'Two.', 'Three.', 'Four.', 'Five.'],
  }));
  assertEquals(five.ok, true);
  if (!five.ok || five.action !== 'publish') throw new Error('expected publish');
  assertEquals(five.value.changes, ['One.', 'Two.', 'Three.', 'Four.']);

  const long = 'Voice chat works in the agents window and keeps dictation separate. ' + 'word '.repeat(40);
  const clipped = validateAiOutput(good({ changes: [long] }));
  assertEquals(clipped.ok, true);
  if (!clipped.ok || clipped.action !== 'publish') throw new Error('expected publish');
  assertEquals(
    clipped.value.changes,
    ['Voice chat works in the agents window and keeps dictation separate.'],
  );
  assertEquals(clipped.value.changes[0].length <= 160, true);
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
