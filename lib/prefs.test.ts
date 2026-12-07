import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { ToolId } from '../data/types.ts';
import {
  activeTools,
  applyToolTap,
  briefingPrefsChanged,
  DEFAULT_PREFS,
  mergePrefs,
  normalizePrefs,
  sameToolDraft,
  toolDraftFromPrefs,
  type Prefs,
} from './prefs.ts';

function prefs(patch: Partial<Prefs> = {}): Prefs {
  return { ...DEFAULT_PREFS, ...patch };
}

describe('briefingPrefsChanged', () => {
  it('prompts when the role set changes', () => {
    assert.equal(
      briefingPrefsChanged(DEFAULT_PREFS, prefs({ roles: ['engineer'] }), false),
      true
    );
  });

  it('stays quiet when only the role order changes', () => {
    const before = prefs({ roles: ['designer', 'engineer'] });
    const after = prefs({ roles: ['engineer', 'designer'] });
    assert.equal(briefingPrefsChanged(before, after, false), false);
  });

  it('stays quiet when prefs are identical', () => {
    assert.equal(briefingPrefsChanged(DEFAULT_PREFS, prefs(), false), false);
  });

  it('prompts when the tracked tool changes', () => {
    assert.equal(
      briefingPrefsChanged(DEFAULT_PREFS, prefs({ trackedTool: 'chatgpt' }), false),
      true
    );
  });

  it('ignores a leftover isPro field on prefs', () => {
    assert.equal(
      briefingPrefsChanged(DEFAULT_PREFS, prefs({ isPro: true }), false),
      false
    );
  });

  it('ignores catch-up time and notification changes', () => {
    assert.equal(
      briefingPrefsChanged(DEFAULT_PREFS, prefs({ catchUpTime: '10:00' }), false),
      false
    );
    assert.equal(
      briefingPrefsChanged(DEFAULT_PREFS, prefs({ notifications: true }), false),
      false
    );
  });

  it('ignores tool order when the tracked set is unchanged', () => {
    const before = prefs({
      isPro: true,
      tools: ['figma', 'linear'] satisfies ToolId[],
      trackedTool: 'figma',
    });
    const after = prefs({
      isPro: true,
      tools: ['linear', 'figma'],
      trackedTool: 'figma',
    });
    assert.equal(briefingPrefsChanged(before, after, true), false);
  });
});

describe('mergePrefs', () => {
  it('changes roles and keeps the rest of the saved prefs', () => {
    const next = mergePrefs(DEFAULT_PREFS, { roles: ['founder'] });
    assert.deepEqual(next.roles, ['founder']);
    assert.deepEqual(next.tools, DEFAULT_PREFS.tools);
    assert.equal(next.trackedTool, DEFAULT_PREFS.trackedTool);
    assert.equal(next.isPro, DEFAULT_PREFS.isPro);
    assert.equal(next.catchUpTime, DEFAULT_PREFS.catchUpTime);
    assert.equal(next.notifications, DEFAULT_PREFS.notifications);
  });

  it('leaves a sibling read list untouched', () => {
    const readState = { readIds: ['u1'] };
    const snapshot = structuredClone(readState);
    const next = mergePrefs(DEFAULT_PREFS, { roles: ['engineer'] });

    assert.deepEqual(readState, snapshot);
    assert.equal(Object.hasOwn(next, 'readIds'), false);
    assert.deepEqual(next.tools, DEFAULT_PREFS.tools);
  });
});

describe('normalizePrefs', () => {
  it('reads a legacy single role and keeps the other saved fields', () => {
    const next = normalizePrefs({
      role: 'engineer',
      tools: ['linear'],
      trackedTool: 'linear',
      isPro: true,
      catchUpTime: '10:30',
      notifications: true,
    });

    assert.deepEqual(next.roles, ['engineer']);
    assert.deepEqual(next.tools, ['linear']);
    assert.equal(next.trackedTool, 'linear');
    assert.equal(next.isPro, true);
    assert.equal(next.catchUpTime, '10:30');
    assert.equal(next.notifications, true);
    assert.equal(Object.hasOwn(next, 'role'), false);
  });

  it('keeps two roles, drops a third, and ignores a leftover role', () => {
    assert.deepEqual(
      normalizePrefs({ roles: ['founder', 'marketing'] }).roles,
      ['founder', 'marketing']
    );
    assert.deepEqual(
      normalizePrefs({
        roles: ['founder', 'marketing', 'engineer'],
        role: 'designer',
      }).roles,
      ['founder', 'marketing']
    );
  });

  it('drops unknown and duplicate roles', () => {
    assert.deepEqual(
      normalizePrefs({ roles: ['nope', 'engineer', 'engineer'] }).roles,
      ['engineer']
    );
    assert.deepEqual(
      normalizePrefs({ roles: ['designer', 'designer', 'engineer'] }).roles,
      ['designer', 'engineer']
    );
  });

  it('falls back to the default when roles are missing or empty', () => {
    assert.deepEqual(normalizePrefs({}).roles, ['designer']);
    assert.deepEqual(normalizePrefs({ roles: [] }).roles, ['designer']);
    assert.deepEqual(normalizePrefs({ roles: ['nope'] }).roles, ['designer']);
    assert.deepEqual(normalizePrefs(null).roles, ['designer']);
    assert.deepEqual(
      normalizePrefs({ roles: [], role: 'engineer' }).roles,
      ['designer']
    );
  });
});

describe('activeTools', () => {
  it('tracks one tool on Free and every saved tool on Pro', () => {
    assert.deepEqual(activeTools(DEFAULT_PREFS, false), ['figma']);
    assert.deepEqual(
      activeTools(
        prefs({
          tools: ['figma', 'linear'] satisfies ToolId[],
          trackedTool: 'figma',
        }),
        true
      ),
      ['figma', 'linear']
    );
  });
});

describe('tool draft', () => {
  const free = prefs({
    isPro: false,
    tools: ['figma', 'chatgpt'] satisfies ToolId[],
    trackedTool: 'figma',
  });

  it('starts from the saved list and stays unchanged until a tap', () => {
    const draft = toolDraftFromPrefs(free);
    assert.deepEqual(draft, { tools: ['figma', 'chatgpt'], trackedTool: 'figma' });
    assert.equal(sameToolDraft(free, draft), true);
  });

  it('does not add a second free tool', () => {
    const draft = toolDraftFromPrefs(free);
    assert.deepEqual(applyToolTap(free, draft, 'linear', false), {
      action: 'paywall',
      pendingTool: 'linear',
    });
    assert.equal(sameToolDraft(free, draft), true);
  });

  it('does not toggle a locked free tool', () => {
    const draft = toolDraftFromPrefs(free);
    assert.deepEqual(applyToolTap(free, draft, 'chatgpt', false), { action: 'paywall' });
    assert.equal(sameToolDraft(free, draft), true);
  });

  it('promotes the next saved tool when the active one is unchecked', () => {
    const next = applyToolTap(free, toolDraftFromPrefs(free), 'figma', false);
    assert.deepEqual(next, {
      action: 'update',
      draft: { tools: ['chatgpt'], trackedTool: 'chatgpt' },
    });
    if (next.action !== 'update') return;
    assert.equal(sameToolDraft(free, next.draft), false);
  });

  it('clears the draft when the only tool is unchecked', () => {
    const only = prefs({
      isPro: false,
      tools: ['figma'] satisfies ToolId[],
      trackedTool: 'figma',
    });
    assert.deepEqual(applyToolTap(only, toolDraftFromPrefs(only), 'figma', false), {
      action: 'update',
      draft: { tools: [], trackedTool: null },
    });
  });

  it('lets Pro add another tool without moving the tracked tool', () => {
    const pro = prefs({
      isPro: true,
      tools: ['figma'] satisfies ToolId[],
      trackedTool: 'figma',
    });
    assert.deepEqual(applyToolTap(pro, toolDraftFromPrefs(pro), 'linear', true), {
      action: 'update',
      draft: { tools: ['figma', 'linear'], trackedTool: 'figma' },
    });
  });
});
