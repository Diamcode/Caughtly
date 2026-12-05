import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { ToolId } from '../data/types.ts';
import {
  briefingPrefsChanged,
  DEFAULT_PREFS,
  mergePrefs,
  type Prefs,
} from './prefs.ts';

function prefs(patch: Partial<Prefs> = {}): Prefs {
  return { ...DEFAULT_PREFS, ...patch };
}

describe('briefingPrefsChanged', () => {
  it('prompts when the role changes', () => {
    assert.equal(
      briefingPrefsChanged(DEFAULT_PREFS, prefs({ role: 'engineer' })),
      true
    );
  });

  it('stays quiet when prefs are identical', () => {
    assert.equal(briefingPrefsChanged(DEFAULT_PREFS, prefs()), false);
  });

  it('prompts when the tracked tool changes', () => {
    assert.equal(
      briefingPrefsChanged(DEFAULT_PREFS, prefs({ trackedTool: 'chatgpt' })),
      true
    );
  });

  it('prompts when turning Pro widens the tracked set', () => {
    assert.equal(
      briefingPrefsChanged(DEFAULT_PREFS, prefs({ isPro: true })),
      true
    );
  });

  it('ignores catch-up time and notification changes', () => {
    assert.equal(
      briefingPrefsChanged(DEFAULT_PREFS, prefs({ catchUpTime: '10:00' })),
      false
    );
    assert.equal(
      briefingPrefsChanged(DEFAULT_PREFS, prefs({ notifications: true })),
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
    assert.equal(briefingPrefsChanged(before, after), false);
  });
});

describe('mergePrefs', () => {
  it('changes role and keeps the rest of the saved prefs', () => {
    const next = mergePrefs(DEFAULT_PREFS, { role: 'founder' });
    assert.equal(next.role, 'founder');
    assert.deepEqual(next.tools, DEFAULT_PREFS.tools);
    assert.equal(next.trackedTool, DEFAULT_PREFS.trackedTool);
    assert.equal(next.isPro, DEFAULT_PREFS.isPro);
    assert.equal(next.catchUpTime, DEFAULT_PREFS.catchUpTime);
    assert.equal(next.notifications, DEFAULT_PREFS.notifications);
  });

  it('leaves a sibling read list untouched', () => {
    const readState = { readIds: ['u1'] };
    const snapshot = structuredClone(readState);
    const next = mergePrefs(DEFAULT_PREFS, { role: 'engineer' });

    assert.deepEqual(readState, snapshot);
    assert.equal(Object.hasOwn(next, 'readIds'), false);
    assert.deepEqual(next.tools, DEFAULT_PREFS.tools);
  });
});
