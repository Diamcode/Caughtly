import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  legacyIsProFromPrefs,
  prefsWithoutPro,
  readEntitlement,
} from './entitlement.ts';
import { activeTools, type Prefs } from './prefs.ts';

const tools = {
  roles: ['designer'],
  tools: ['figma', 'chatgpt', 'midjourney'],
  trackedTool: 'figma',
  isPro: false,
  catchUpTime: '09:00',
  notifications: false,
} satisfies Prefs;

describe('readEntitlement', () => {
  it('keeps a stored flag and does not migrate again', () => {
    assert.deepEqual(readEntitlement({ isPro: true }, false), {
      value: { isPro: true },
      migrated: false,
    });
    assert.deepEqual(readEntitlement({ isPro: false }, true), {
      value: { isPro: false },
      migrated: false,
    });
  });

  it('copies prefs.isPro once when the entitlement record is missing', () => {
    assert.deepEqual(readEntitlement(null, true), {
      value: { isPro: true },
      migrated: true,
    });
    assert.deepEqual(readEntitlement('nope', false), {
      value: { isPro: false },
      migrated: true,
    });
  });

  it('reads only a boolean true from old prefs', () => {
    assert.equal(legacyIsProFromPrefs({ isPro: true }), true);
    assert.equal(legacyIsProFromPrefs({ isPro: false }), false);
    assert.equal(legacyIsProFromPrefs({ isPro: 'yes' }), false);
    assert.equal(legacyIsProFromPrefs(null), false);
  });

  it('drops isPro before prefs are written', () => {
    assert.deepEqual(prefsWithoutPro(tools), {
      roles: ['designer'],
      tools: ['figma', 'chatgpt', 'midjourney'],
      trackedTool: 'figma',
      catchUpTime: '09:00',
      notifications: false,
    });
  });
});

describe('free-tool gating', () => {
  it('tracks one tool on Free and every saved tool on Pro', () => {
    assert.deepEqual(activeTools(tools, false), ['figma']);
    assert.deepEqual(
      activeTools(
        { ...tools, tools: ['figma', 'linear'], trackedTool: 'figma' },
        true
      ),
      ['figma', 'linear']
    );
  });

  it('uses the first saved tool when Free has no tracked tool', () => {
    assert.deepEqual(activeTools({ ...tools, trackedTool: null }, false), ['figma']);
  });
});
