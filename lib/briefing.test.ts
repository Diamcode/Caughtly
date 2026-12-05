import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Role, ToolId, Update } from '../data/types.ts';
import {
  dayHasCards,
  forYouLine,
  nextInBriefing,
  selectDay,
  visibleOrder,
} from './briefing.ts';

const DATE = '2026-12-05';

function update(
  partial: Partial<Update> & Pick<Update, 'id' | 'toolId'>
): Update {
  return {
    toolName: partial.toolName ?? partial.toolId,
    title: partial.title ?? partial.id,
    summary: 'general summary',
    body: 'body',
    publishedAt: DATE,
    publishedHour: 12,
    impact: 'Useful',
    forYou: {},
    changes: [],
    sourceUrl: 'https://example.com/update',
    relevance: {},
    roles: [],
    tags: [],
    ...partial,
  };
}

function ids(items: Update[]): string[] {
  return items.map((item) => item.id);
}

describe('selectDay', () => {
  it('puts an untagged picked-tool card in More, not the main briefing', () => {
    const card = update({
      id: 'linear-1',
      toolId: 'linear',
      toolName: 'Linear',
      roles: ['engineer'],
      relevance: { engineer: 90 },
    });

    const selection = selectDay([card], DATE, {
      role: 'designer',
      pickedTools: ['linear'],
    });

    assert.deepEqual(ids(selection.main), []);
    assert.equal(selection.more.length, 1);
    assert.equal(selection.more[0].toolId, 'linear');
    assert.deepEqual(ids(selection.more[0].preview), ['linear-1']);
    assert.deepEqual(ids(selection.more[0].rest), []);
    assert.equal(selection.worthKnowing, null);
  });

  it('sorts the main briefing by impact, then role relevance', () => {
    const big = update({
      id: 'big',
      toolId: 'figma',
      impact: 'Big',
      roles: ['designer'],
      relevance: { designer: 10 },
    });
    const high = update({
      id: 'high',
      toolId: 'figma',
      impact: 'Useful',
      roles: ['designer'],
      relevance: { designer: 90 },
    });
    const low = update({
      id: 'low',
      toolId: 'figma',
      impact: 'Useful',
      roles: ['designer'],
      relevance: { designer: 20 },
    });

    const selection = selectDay([low, big, high], DATE, {
      role: 'designer',
      pickedTools: ['figma'],
    });

    assert.deepEqual(ids(selection.main), ['big', 'high', 'low']);
  });

  it('places the 6th role match first in that tool’s More group', () => {
    const roleCards = [100, 90, 80, 70, 60, 50].map((score, index) =>
      update({
        id: `role-${index + 1}`,
        toolId: 'linear',
        toolName: 'Linear',
        roles: ['designer'],
        relevance: { designer: score },
      })
    );
    const nonRole = update({
      id: 'other-card',
      toolId: 'linear',
      toolName: 'Linear',
      impact: 'Big',
      roles: ['engineer'],
      relevance: { designer: 99 },
    });

    const selection = selectDay([...roleCards, nonRole], DATE, {
      role: 'designer',
      pickedTools: ['linear'],
    });

    assert.deepEqual(ids(selection.main), [
      'role-1',
      'role-2',
      'role-3',
      'role-4',
      'role-5',
    ]);
    assert.equal(selection.more.length, 1);
    assert.equal(selection.more[0].preview[0].id, 'role-6');
    assert.deepEqual(ids(selection.more[0].preview), ['role-6', 'other-card']);
    assert.deepEqual(ids(selection.more[0].rest), []);
    assert.ok(!ids(selection.main).includes('role-6'));
  });

  it('splits a tool’s More list into a preview of 3 and the rest', () => {
    const cards = Array.from({ length: 5 }, (_, index) =>
      update({
        id: `extra-${index + 1}`,
        toolId: 'notion',
        toolName: 'Notion',
        roles: ['engineer'],
        impact: index === 0 ? 'Big' : 'Minor',
        relevance: { designer: 50 - index },
      })
    );

    const selection = selectDay(cards, DATE, {
      role: 'designer',
      pickedTools: ['figma', 'notion'],
    });

    assert.deepEqual(ids(selection.main), []);
    assert.equal(selection.more.length, 1);
    assert.equal(selection.more[0].toolId, 'notion');
    assert.deepEqual(ids(selection.more[0].preview), [
      'extra-1',
      'extra-2',
      'extra-3',
    ]);
    assert.deepEqual(ids(selection.more[0].rest), ['extra-4', 'extra-5']);
  });

  it('orders More groups by the picked-tools list', () => {
    const linear = update({
      id: 'linear',
      toolId: 'linear',
      roles: ['engineer'],
    });
    const figma = update({
      id: 'figma',
      toolId: 'figma',
      roles: ['engineer'],
    });

    const selection = selectDay([figma, linear], DATE, {
      role: 'designer',
      pickedTools: ['linear', 'figma'],
    });

    assert.deepEqual(
      selection.more.map((group) => group.toolId),
      ['linear', 'figma']
    );
  });

  it('keeps one worth-knowing card from an unpicked tool', () => {
    const picked = update({
      id: 'picked',
      toolId: 'figma',
      impact: 'Big',
      roles: ['engineer'],
      relevance: { designer: 99 },
    });
    const low = update({
      id: 'low',
      toolId: 'notion',
      impact: 'Big',
      relevance: { designer: 79 },
    });
    const useful = update({
      id: 'useful',
      toolId: 'cursor',
      impact: 'Useful',
      relevance: { designer: 100 },
    });
    const eighty = update({
      id: 'eighty',
      toolId: 'linear',
      impact: 'Big',
      relevance: { designer: 80 },
      publishedHour: 9,
    });
    const higher = update({
      id: 'higher',
      toolId: 'claude',
      impact: 'Big',
      relevance: { designer: 91 },
      publishedHour: 8,
    });
    const newerLower = update({
      id: 'newer',
      toolId: 'chatgpt',
      impact: 'Big',
      relevance: { designer: 90 },
      publishedHour: 20,
    });

    const selection = selectDay(
      [picked, low, useful, eighty, higher, newerLower],
      DATE,
      { role: 'designer', pickedTools: ['figma'] }
    );

    assert.equal(selection.worthKnowing?.id, 'higher');
    assert.deepEqual(ids(selection.main), []);
    assert.equal(selection.more[0].preview[0].id, 'picked');
  });

  it('drops worth knowing for role other and keeps More empty', () => {
    const cards = [
      update({
        id: 'early',
        toolId: 'figma',
        impact: 'Useful',
        publishedHour: 8,
        roles: ['designer'],
        relevance: { designer: 99, founder: 99 },
      }),
      update({
        id: 'late',
        toolId: 'linear',
        impact: 'Useful',
        publishedHour: 18,
        roles: ['engineer'],
      }),
      update({
        id: 'big',
        toolId: 'notion',
        impact: 'Big',
        publishedHour: 1,
        relevance: { engineer: 95 },
      }),
      update({
        id: 'sixth-a',
        toolId: 'figma',
        impact: 'Minor',
        publishedHour: 22,
      }),
      update({
        id: 'sixth-b',
        toolId: 'linear',
        impact: 'Minor',
        publishedHour: 21,
      }),
      update({
        id: 'sixth-c',
        toolId: 'notion',
        impact: 'Minor',
        publishedHour: 20,
      }),
    ];

    const selection = selectDay(cards, DATE, {
      role: 'other',
      pickedTools: ['figma', 'linear', 'notion'],
    });

    assert.deepEqual(ids(selection.main), [
      'big',
      'late',
      'early',
      'sixth-a',
      'sixth-b',
    ]);
    assert.deepEqual(selection.more, []);
    assert.equal(selection.worthKnowing, null);
    assert.equal(dayHasCards(selection), true);
  });

  it('falls back to the role filter when no tools are picked', () => {
    const viaForYou = update({
      id: 'for-you',
      toolId: 'linear',
      roles: ['engineer'],
      forYou: { designer: 'A line for designers' },
    });
    const tagged = update({
      id: 'tagged',
      toolId: 'figma',
      roles: ['designer'],
      impact: 'Big',
    });
    const unrelated = update({
      id: 'unrelated',
      toolId: 'notion',
      roles: ['founder'],
    });
    const otherDay = update({
      id: 'yesterday',
      toolId: 'figma',
      publishedAt: '2026-12-04',
      roles: ['designer'],
    });

    const selection = selectDay(
      [viaForYou, tagged, unrelated, otherDay],
      DATE,
      { role: 'designer', pickedTools: [] }
    );

    assert.deepEqual(ids(selection.main), ['tagged', 'for-you']);
    assert.deepEqual(selection.more, []);
    assert.equal(selection.worthKnowing, null);
  });

  it('caps the no-tools fallback at five and does not build More', () => {
    const cards = Array.from({ length: 6 }, (_, index) =>
      update({
        id: `role-${index + 1}`,
        toolId: 'figma',
        roles: ['designer'],
        relevance: { designer: 60 - index },
      })
    );

    const selection = selectDay(cards, DATE, {
      role: 'designer',
      pickedTools: [],
    });

    assert.equal(selection.main.length, 5);
    assert.deepEqual(selection.more, []);
    assert.equal(ids(selection.main).includes('role-6'), false);
  });

  it('treats missing relevance as zero', () => {
    const scored = update({
      id: 'scored',
      toolId: 'figma',
      roles: ['designer'],
      relevance: { designer: 1 },
    });
    const missing = update({
      id: 'missing',
      toolId: 'figma',
      roles: ['designer'],
      relevance: {},
    });

    const selection = selectDay([missing, scored], DATE, {
      role: 'designer',
      pickedTools: ['figma'],
    });

    assert.deepEqual(ids(selection.main), ['scored', 'missing']);
  });

  it('returns an empty selection for a day with no cards', () => {
    const selection = selectDay([], DATE, {
      role: 'designer',
      pickedTools: ['figma'],
    });

    assert.deepEqual(selection.main, []);
    assert.deepEqual(selection.more, []);
    assert.equal(selection.worthKnowing, null);
    assert.equal(dayHasCards(selection), false);
  });

  it('ignores a duplicate picked tool id', () => {
    const card = update({
      id: 'once',
      toolId: 'linear',
      roles: ['engineer'],
    });
    const selection = selectDay([card], DATE, {
      role: 'designer',
      pickedTools: ['linear', 'linear'],
    });

    assert.equal(selection.more.length, 1);
    assert.deepEqual(ids(selection.more[0].preview), ['once']);
  });
});

describe('forYouLine', () => {
  it('uses the role line and falls back to the summary', () => {
    const card = update({
      id: 'copy',
      toolId: 'figma',
      summary: 'general summary',
      forYou: { engineer: 'For engineers' },
    });

    assert.equal(forYouLine(card, 'designer'), 'general summary');
    assert.equal(forYouLine(card, 'engineer'), 'For engineers');
  });
});

describe('visibleOrder and nextInBriefing', () => {
  const cards = Array.from({ length: 9 }, (_, index) =>
    update({
      id: `c${index + 1}`,
      toolId: 'linear',
      toolName: 'Linear',
      roles: ['designer'] satisfies Role[],
      relevance: { designer: 100 - index },
    })
  );
  const outside = update({
    id: 'worth',
    toolId: 'notion',
    impact: 'Big',
    relevance: { designer: 88 },
  });
  const selection = selectDay([...cards, outside], DATE, {
    role: 'designer',
    pickedTools: ['linear'] satisfies ToolId[],
  });

  it('walks main, the preview, expanded rest, then worth knowing', () => {
    assert.deepEqual(ids(selection.main), ['c1', 'c2', 'c3', 'c4', 'c5']);
    assert.deepEqual(ids(selection.more[0].preview), ['c6', 'c7', 'c8']);
    assert.deepEqual(ids(selection.more[0].rest), ['c9']);

    const collapsed = visibleOrder(selection, {
      expanded: new Set(),
      paywallEnabled: false,
    });
    assert.deepEqual(ids(collapsed), [
      'c1',
      'c2',
      'c3',
      'c4',
      'c5',
      'c6',
      'c7',
      'c8',
      'worth',
    ]);

    const expanded = visibleOrder(selection, {
      expanded: new Set(['linear']),
      paywallEnabled: false,
    });
    assert.deepEqual(ids(expanded), [
      'c1',
      'c2',
      'c3',
      'c4',
      'c5',
      'c6',
      'c7',
      'c8',
      'c9',
      'worth',
    ]);

    assert.equal(
      nextInBriefing(selection, 'c5', {
        expanded: new Set(),
        paywallEnabled: false,
      })?.id,
      'c6'
    );
    assert.equal(
      nextInBriefing(selection, 'c8', {
        expanded: new Set(['linear']),
        paywallEnabled: false,
      })?.id,
      'c9'
    );
    assert.equal(
      nextInBriefing(selection, 'c9', {
        expanded: new Set(['linear']),
        paywallEnabled: false,
      })?.id,
      'worth'
    );
  });

  it('keeps locked rest cards out of Next when the paywall flag is on', () => {
    const locked = visibleOrder(selection, {
      expanded: new Set(['linear']),
      paywallEnabled: true,
    });
    assert.equal(ids(locked).includes('c9'), false);
    assert.equal(
      nextInBriefing(selection, 'c8', {
        expanded: new Set(['linear']),
        paywallEnabled: true,
      })?.id,
      'worth'
    );
    assert.equal(
      nextInBriefing(selection, 'missing', {
        expanded: new Set(),
        paywallEnabled: false,
      }),
      undefined
    );
    assert.equal(
      nextInBriefing(selection, 'worth', {
        expanded: new Set(['linear']),
        paywallEnabled: false,
      }),
      undefined
    );
  });
});
