import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DAILY_BRIEFING_ID, dailyBriefingSyncPlan } from './notifications.ts';

describe('dailyBriefingSyncPlan', () => {
  it('cancels when the user turned notifications off', () => {
    assert.deepEqual(
      dailyBriefingSyncPlan({
        notificationsEnabled: false,
        permissionGranted: true,
      }),
      { action: 'cancel', identifier: DAILY_BRIEFING_ID }
    );
  });

  it('cancels when OS permission is missing', () => {
    assert.deepEqual(
      dailyBriefingSyncPlan({
        notificationsEnabled: true,
        permissionGranted: false,
      }),
      { action: 'cancel', identifier: DAILY_BRIEFING_ID }
    );
  });

  it('reschedules at the chosen catch-up time', () => {
    const plan = dailyBriefingSyncPlan({
      notificationsEnabled: true,
      permissionGranted: true,
      catchUpTime: '18:45',
    });
    assert.equal(plan.action, 'reschedule');
    if (plan.action !== 'reschedule') return;
    assert.equal(plan.identifier, DAILY_BRIEFING_ID);
    assert.equal(plan.hour, 18);
    assert.equal(plan.minute, 45);
  });

  it('falls back to 09:00 when the time is missing or invalid', () => {
    for (const catchUpTime of [undefined, '', '  ', '18:5', '24:00', '9:99', 'noon']) {
      const plan = dailyBriefingSyncPlan({
        notificationsEnabled: true,
        permissionGranted: true,
        catchUpTime,
      });
      assert.equal(plan.action, 'reschedule');
      if (plan.action !== 'reschedule') continue;
      assert.equal(plan.hour, 9, catchUpTime ?? 'undefined');
      assert.equal(plan.minute, 0, catchUpTime ?? 'undefined');
    }
  });

  it('always uses the same identifier so a second schedule cannot stack', () => {
    const on = dailyBriefingSyncPlan({
      notificationsEnabled: true,
      permissionGranted: true,
      catchUpTime: '09:00',
    });
    const again = dailyBriefingSyncPlan({
      notificationsEnabled: true,
      permissionGranted: true,
      catchUpTime: '18:45',
    });
    const off = dailyBriefingSyncPlan({
      notificationsEnabled: false,
      permissionGranted: true,
    });
    assert.equal(on.identifier, DAILY_BRIEFING_ID);
    assert.equal(again.identifier, on.identifier);
    assert.equal(off.identifier, on.identifier);
  });
});
