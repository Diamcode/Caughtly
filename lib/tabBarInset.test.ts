import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { IOS_FLOATING_TAB_BAR_ALLOWANCE, tabBarInset } from './tabBarInset.ts';

describe('tabBarInset', () => {
  it('uses the JavaScript tab bar height when the context is present', () => {
    assert.equal(
      tabBarInset({
        contextHeight: 83,
        segments: ['(tabs)', 'settings', 'tools'],
        platform: 'ios',
        iosVersion: 26,
        safeBottom: 34,
      }),
      83
    );
    assert.equal(
      tabBarInset({
        contextHeight: 0,
        segments: ['onboarding'],
        platform: 'ios',
        iosVersion: 26,
        safeBottom: 34,
      }),
      0
    );
  });

  it('stays at 0 outside the tabs group', () => {
    assert.equal(
      tabBarInset({
        contextHeight: undefined,
        segments: ['onboarding', 'tools'],
        platform: 'ios',
        iosVersion: 26,
        safeBottom: 34,
      }),
      0
    );
  });

  it('adds the floating capsule on iOS 26 native tabs, including settings stack screens', () => {
    for (const segments of [
      ['(tabs)', 'today'],
      ['(tabs)', 'settings', 'tools'],
      ['(tabs)', 'settings', 'role'],
    ]) {
      assert.equal(
        tabBarInset({
          contextHeight: undefined,
          segments,
          platform: 'ios',
          iosVersion: 26,
          safeBottom: 34,
        }),
        34 + IOS_FLOATING_TAB_BAR_ALLOWANCE
      );
    }
  });

  it('uses only the safe-area bottom for older iOS and for Android native tabs', () => {
    assert.equal(
      tabBarInset({
        contextHeight: undefined,
        segments: ['(tabs)', 'settings', 'role'],
        platform: 'ios',
        iosVersion: 18.2,
        safeBottom: 34,
      }),
      34
    );
    assert.equal(
      tabBarInset({
        contextHeight: undefined,
        segments: ['(tabs)', 'today'],
        platform: 'android',
        iosVersion: 26,
        safeBottom: 24,
      }),
      24
    );
  });
});
