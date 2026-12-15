import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Role, ToolId, Update } from '../data/types.ts';
import {
  cardTakeaway,
  compareBriefingUpdates,
  countFollowedUpdatesThisWeek,
  forYouLine,
  nextInBriefing,
  moreUpdatesTitle,
  quietDayLine,
  selectDay,
  visibleOrder,
  weekIsoDates,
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
    importance: null,
    ...partial,
  };
}

function ids(items: Update[]): string[] {
  return items.map((item) => item.id);
}

describe('selectDay', () => {
  it('keeps a card that matches the second selected role', () => {
    const card = update({
      id: 'launch',
      toolId: 'claude',
      roles: ['marketing'],
      relevance: { marketing: 70, designer: 10 },
      forYou: { marketing: 'Turn this into a launch post.' },
    });

    const selection = selectDay([card], DATE, {
      roles: ['designer', 'marketing'],
      pickedTools: ['claude'],
    });

    assert.deepEqual(ids(selection.main), ['launch']);
    assert.equal(forYouLine(card, ['designer', 'marketing']), 'Turn this into a launch post.');
  });

  it('uses the higher-scoring selected role for the for-you line', () => {
    const card = update({
      id: 'copy',
      toolId: 'figma',
      summary: 'general summary',
      roles: ['designer', 'engineer'],
      relevance: { designer: 40, engineer: 90 },
      forYou: { designer: 'For designers', engineer: 'For engineers' },
    });

    assert.equal(forYouLine(card, ['designer', 'engineer']), 'For engineers');
    assert.equal(
      forYouLine(
        update({
          id: 'bare',
          toolId: 'figma',
          summary: 'general summary',
          relevance: { designer: 90, engineer: 40 },
          forYou: { engineer: 'For engineers' },
        }),
        ['designer', 'engineer']
      ),
      'general summary'
    );
  });

  it('breaks a relevance tie with the earlier selected role', () => {
    const card = update({
      id: 'tie',
      toolId: 'figma',
      relevance: { designer: 80, engineer: 80 },
      forYou: { designer: 'Design line', engineer: 'Eng line' },
    });

    assert.equal(forYouLine(card, ['engineer', 'designer']), 'Eng line');
    assert.equal(forYouLine(card, ['designer', 'engineer']), 'Design line');
  });

  it('drops a tag below 40 and a score with no role tag into more', () => {
    const low = update({
      id: 'low',
      toolId: 'figma',
      roles: ['designer'],
      relevance: { designer: 39 },
    });
    const untagged = update({
      id: 'untagged',
      toolId: 'figma',
      roles: ['engineer'],
      relevance: { designer: 90 },
    });
    const missingScore = update({
      id: 'missing-score',
      toolId: 'figma',
      roles: ['designer'],
      relevance: {},
    });
    const kept = update({
      id: 'kept',
      toolId: 'figma',
      roles: ['designer'],
      relevance: { designer: 40 },
    });

    const selection = selectDay([low, untagged, missingScore, kept], DATE, {
      roles: ['designer'],
      pickedTools: ['figma'],
    });

    assert.deepEqual(ids(selection.main), ['kept']);
    assert.deepEqual(ids(selection.more), ['untagged', 'low', 'missing-score']);
  });

  it('sorts the briefing by impact, then effective score, then hour', () => {
    const big = update({
      id: 'big',
      toolId: 'figma',
      impact: 'Big',
      roles: ['designer'],
      relevance: { designer: 40 },
      publishedHour: 1,
    });
    const high = update({
      id: 'high',
      toolId: 'claude',
      impact: 'Useful',
      roles: ['marketing'],
      relevance: { designer: 20, marketing: 90 },
      publishedHour: 8,
    });
    const low = update({
      id: 'low',
      toolId: 'figma',
      impact: 'Useful',
      roles: ['designer'],
      relevance: { designer: 70 },
      publishedHour: 22,
    });
    const earlier = update({
      id: 'earlier',
      toolId: 'figma',
      impact: 'Useful',
      roles: ['designer'],
      relevance: { designer: 70 },
      publishedHour: 9,
    });

    const selection = selectDay([low, big, earlier, high], DATE, {
      roles: ['designer', 'marketing'],
      pickedTools: ['figma', 'claude'],
    });

    assert.deepEqual(ids(selection.main), ['big', 'high', 'low', 'earlier']);
  });

  it('orders Big then Useful then Minor like the Today briefing', () => {
    const useful = update({
      id: 'useful',
      toolId: 'figma',
      impact: 'Useful',
      roles: ['designer'],
      relevance: { designer: 90 },
      publishedHour: 20,
    });
    const big = update({
      id: 'big',
      toolId: 'claude',
      impact: 'Big',
      roles: ['designer'],
      relevance: { designer: 50 },
      publishedHour: 8,
    });
    const minor = update({
      id: 'minor',
      toolId: 'linear',
      impact: 'Minor',
      roles: ['designer'],
      relevance: { designer: 95 },
      publishedHour: 22,
    });

    const ordered = [useful, big, minor].sort(compareBriefingUpdates(['designer']));
    assert.deepEqual(ids(ordered), ['big', 'useful', 'minor']);
  });

  it('puts every qualifying update in main and only non-qualifiers in more', () => {
    const qualifiers = Array.from({ length: 10 }, (_, index) =>
      update({
        id: `role-${index + 1}`,
        toolId: 'figma',
        roles: ['designer'],
        relevance: { designer: 90 - index },
      })
    );
    const otherTool = update({
      id: 'noise',
      toolId: 'notion',
      toolName: 'Notion',
      impact: 'Big',
      roles: ['engineer'],
      relevance: { engineer: 99 },
    });

    const selection = selectDay([...qualifiers, otherTool], DATE, {
      roles: ['designer'],
      pickedTools: ['figma', 'notion'],
    });

    assert.equal(selection.main.length, 10);
    assert.deepEqual(
      ids(selection.main),
      qualifiers.map((item) => item.id)
    );
    assert.equal(
      selection.main.some((item) => ids(selection.more).includes(item.id)),
      false
    );
    assert.deepEqual(ids(selection.more), ['noise']);
  });

  it('ignores a duplicate picked tool id and another day', () => {
    const card = update({
      id: 'once',
      toolId: 'linear',
      roles: ['engineer'],
      relevance: { engineer: 80 },
    });
    const yesterday = update({
      id: 'yesterday',
      toolId: 'linear',
      publishedAt: '2026-12-04',
      roles: ['engineer'],
      relevance: { engineer: 90 },
    });

    const selection = selectDay([card, yesterday], DATE, {
      roles: ['engineer'],
      pickedTools: ['linear', 'linear'],
    });

    assert.deepEqual(ids(selection.main), ['once']);
    assert.deepEqual(selection.more, []);
  });

  it('keeps one worth-knowing card from an untracked tool', () => {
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
      { roles: ['designer'], pickedTools: ['figma'] }
    );

    assert.equal(selection.worthKnowing?.id, 'higher');
    assert.deepEqual(ids(selection.main), []);
    assert.deepEqual(ids(selection.more), ['picked']);
  });

  it('ranks sole other by impact then importance and still requires the tag', () => {
    const lateLow = update({
      id: 'late-low',
      toolId: 'figma',
      impact: 'Useful',
      publishedHour: 18,
      roles: ['other'],
      relevance: { other: 90, designer: 99 },
      importance: 10,
    });
    const bigHigh = update({
      id: 'big-high',
      toolId: 'linear',
      impact: 'Big',
      publishedHour: 1,
      roles: ['other'],
      relevance: { other: 40 },
      importance: 50,
    });
    const bigNull = update({
      id: 'big-null',
      toolId: 'notion',
      impact: 'Big',
      publishedHour: 22,
      roles: ['other'],
      relevance: { other: 80 },
      importance: null,
    });
    const untagged = update({
      id: 'untagged',
      toolId: 'figma',
      impact: 'Big',
      roles: ['designer'],
      relevance: { designer: 99 },
      importance: 100,
    });

    const selection = selectDay([lateLow, bigNull, untagged, bigHigh], DATE, {
      roles: ['other'],
      pickedTools: ['figma', 'linear', 'notion'],
    });

    assert.deepEqual(ids(selection.main), ['big-high', 'big-null', 'late-low']);
    assert.deepEqual(ids(selection.more), ['untagged']);
  });

  it('uses importance for sole-other worth knowing', () => {
    const eighty = update({
      id: 'eighty',
      toolId: 'claude',
      impact: 'Big',
      importance: 80,
      relevance: { designer: 10 },
    });
    const seventyNine = update({
      id: 'seventy-nine',
      toolId: 'notion',
      impact: 'Big',
      importance: 79,
      relevance: { other: 100 },
    });
    const missing = update({
      id: 'missing',
      toolId: 'linear',
      impact: 'Big',
      importance: null,
      relevance: { designer: 100 },
    });
    const highRelevance = update({
      id: 'relevance',
      toolId: 'cursor',
      impact: 'Big',
      importance: 70,
      relevance: { other: 100 },
    });
    const useful = update({
      id: 'useful',
      toolId: 'chatgpt',
      impact: 'Useful',
      importance: 100,
    });
    const tracked = update({
      id: 'tracked',
      toolId: 'figma',
      impact: 'Big',
      importance: 99,
      roles: ['other'],
      relevance: { other: 50 },
    });

    const selection = selectDay(
      [seventyNine, missing, highRelevance, useful, tracked, eighty],
      DATE,
      { roles: ['other'], pickedTools: ['figma'] }
    );

    assert.equal(selection.worthKnowing?.id, 'eighty');
    assert.deepEqual(ids(selection.main), ['tracked']);
  });

  it('ranks a mixed other selection by effective score', () => {
    const designerHigh = update({
      id: 'designer-high',
      toolId: 'figma',
      impact: 'Useful',
      roles: ['designer'],
      relevance: { designer: 90 },
      importance: 1,
    });
    const otherHigh = update({
      id: 'other-high',
      toolId: 'figma',
      impact: 'Useful',
      roles: ['other'],
      relevance: { other: 80 },
      importance: 100,
    });
    const designerLow = update({
      id: 'designer-low',
      toolId: 'figma',
      impact: 'Useful',
      roles: ['designer'],
      relevance: { designer: 50 },
      importance: 99,
    });
    const worthByScore = update({
      id: 'by-score',
      toolId: 'claude',
      impact: 'Big',
      relevance: { designer: 80 },
      importance: 10,
    });
    const worthByImportance = update({
      id: 'by-importance',
      toolId: 'notion',
      impact: 'Big',
      relevance: { designer: 70 },
      importance: 100,
    });

    const selection = selectDay(
      [designerLow, otherHigh, designerHigh, worthByImportance, worthByScore],
      DATE,
      { roles: ['designer', 'other'], pickedTools: ['figma'] }
    );

    assert.deepEqual(ids(selection.main), ['designer-high', 'other-high', 'designer-low']);
    assert.equal(selection.worthKnowing?.id, 'by-score');
  });

  it('returns an empty selection when no tools are picked', () => {
    const tagged = update({
      id: 'tagged',
      toolId: 'figma',
      impact: 'Big',
      roles: ['designer'],
      relevance: { designer: 99 },
    });
    const outside = update({
      id: 'outside',
      toolId: 'claude',
      impact: 'Big',
      relevance: { designer: 95 },
    });

    const selection = selectDay([tagged, outside], DATE, {
      roles: ['designer'],
      pickedTools: [],
    });

    assert.deepEqual(selection.main, []);
    assert.deepEqual(selection.more, []);
    assert.equal(selection.worthKnowing, null);
  });

  it('treats a quiet day with other updates as having cards', () => {
    const noise = update({
      id: 'noise',
      toolId: 'figma',
      roles: ['engineer'],
      relevance: { engineer: 80 },
    });

    const selection = selectDay([noise], DATE, {
      roles: ['designer'],
      pickedTools: ['figma'],
    });

    assert.deepEqual(selection.main, []);
    assert.equal(selection.worthKnowing, null);
    assert.deepEqual(ids(selection.more), ['noise']);
  });

  it('returns an empty selection for a day with no cards', () => {
    const selection = selectDay([], DATE, {
      roles: ['designer'],
      pickedTools: ['figma'],
    });

    assert.deepEqual(selection.main, []);
    assert.deepEqual(selection.more, []);
    assert.equal(selection.worthKnowing, null);
  });
});

describe('quiet day and worth knowing copy', () => {
  it('names one role and stays general for two', () => {
    assert.equal(
      quietDayLine(['designer']),
      'Quiet day for designers. Nothing big changed in your tools.'
    );
    assert.equal(
      quietDayLine(['founder']),
      'Quiet day for founders. Nothing big changed in your tools.'
    );
    assert.equal(
      quietDayLine(['designer', 'engineer']),
      'Quiet day for you. Nothing big changed in your tools.'
    );
    assert.equal(quietDayLine(['other']), 'Nothing in your top briefing.');
  });

  it('titles the extras accordion with count and one field, or preferred fields', () => {
    assert.equal(
      moreUpdatesTitle(2, ['designer']),
      'Show 2 other updates outside of design'
    );
    assert.equal(
      moreUpdatesTitle(1, ['engineer']),
      'Show 1 other update outside of engineering'
    );
    assert.equal(
      moreUpdatesTitle(2, ['founder']),
      'Show 2 other updates outside of business'
    );
    assert.equal(
      moreUpdatesTitle(2, ['designer', 'engineer']),
      'Show 2 other updates outside of preferred fields'
    );
    assert.equal(moreUpdatesTitle(3, ['other']), 'Show 3 other updates');
  });
});

describe('countFollowedUpdatesThisWeek', () => {
  it('counts followed-tool rows on the last 7 local calendar days', () => {
    const from = new Date(2026, 11, 13, 18, 0, 0);
    const days = weekIsoDates(from);
    assert.deepEqual(days, [
      '2026-12-07',
      '2026-12-08',
      '2026-12-09',
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
      '2026-12-13',
    ]);

    const inWeek = update({
      id: 'in',
      toolId: 'figma',
      publishedAt: '2026-12-07',
    });
    const today = update({
      id: 'today',
      toolId: 'claude',
      publishedAt: '2026-12-13',
    });
    const otherTool = update({
      id: 'other-tool',
      toolId: 'linear',
      publishedAt: '2026-12-10',
    });
    const tooOld = update({
      id: 'old',
      toolId: 'figma',
      publishedAt: '2026-12-06',
    });

    assert.equal(
      countFollowedUpdatesThisWeek(
        [inWeek, today, otherTool, tooOld],
        ['figma', 'claude'],
        from
      ),
      2
    );
  });

  it('returns 0 when no tools are followed', () => {
    assert.equal(
      countFollowedUpdatesThisWeek(
        [update({ id: 'any', toolId: 'figma' })],
        [],
        new Date(2026, 11, 13)
      ),
      0
    );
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

    assert.equal(forYouLine(card, ['designer']), 'general summary');
    assert.equal(forYouLine(card, ['engineer']), 'For engineers');
  });
});

describe('cardTakeaway', () => {
  it('marks a relevant role line as personalized', () => {
    const card = update({
      id: 'main',
      toolId: 'figma',
      summary: 'general summary',
      relevance: { designer: 80 },
      forYou: { designer: 'Use this on your next file.' },
    });

    assert.deepEqual(cardTakeaway(card, ['designer']), {
      text: 'Use this on your next file.',
      personalized: true,
    });
  });

  it('falls back to the summary without personalizing when relevance is below 40', () => {
    const card = update({
      id: 'extra',
      toolId: 'figma',
      summary: 'general summary',
      relevance: { designer: 20 },
      forYou: { designer: 'Use this on your next file.' },
    });

    assert.deepEqual(cardTakeaway(card, ['designer']), {
      text: 'general summary',
      personalized: false,
    });
    assert.equal(forYouLine(card, ['designer']), 'Use this on your next file.');
  });

  it('falls back to the summary when the winning role has no for-you line', () => {
    const card = update({
      id: 'bare',
      toolId: 'figma',
      summary: 'general summary',
      relevance: { designer: 90 },
      forYou: {},
    });

    assert.deepEqual(cardTakeaway(card, ['designer']), {
      text: 'general summary',
      personalized: false,
    });
  });
});

describe('visibleOrder and nextInBriefing', () => {
  const mainCards = ['c1', 'c2'].map((id, index) =>
    update({
      id,
      toolId: 'linear',
      roles: ['designer'] satisfies Role[],
      relevance: { designer: 90 - index },
    })
  );
  const extra = ['m1', 'm2'].map((id) =>
    update({
      id,
      toolId: 'linear',
      roles: ['engineer'],
      relevance: { engineer: 50 },
    })
  );
  const outside = update({
    id: 'worth',
    toolId: 'notion',
    impact: 'Big',
    relevance: { designer: 88 },
  });
  const selection = selectDay([...mainCards, ...extra, outside], DATE, {
    roles: ['designer'],
    pickedTools: ['linear'] satisfies ToolId[],
  });

  it('walks main, then extras only when the accordion is open', () => {
    assert.deepEqual(ids(selection.main), ['c1', 'c2']);
    assert.deepEqual(ids(selection.more), ['m1', 'm2']);

    const collapsed = ids(visibleOrder(selection, { expanded: false }));
    assert.deepEqual(collapsed, ['c1', 'c2']);

    const expanded = ids(visibleOrder(selection, { expanded: true }));
    assert.deepEqual(expanded, ['c1', 'c2', 'm1', 'm2', 'worth']);

    assert.equal(
      nextInBriefing(selection, 'c2', { expanded: false }),
      undefined
    );
    assert.equal(
      nextInBriefing(selection, 'c2', { expanded: true })?.id,
      'm1'
    );
    assert.equal(
      nextInBriefing(selection, 'm2', { expanded: true })?.id,
      'worth'
    );
    assert.equal(
      nextInBriefing(selection, 'missing', { expanded: false }),
      undefined
    );
    assert.equal(
      nextInBriefing(selection, 'worth', { expanded: true }),
      undefined
    );
  });
});
