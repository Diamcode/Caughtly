import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  DAILY_BRIEFING_HOUR,
  DAILY_BRIEFING_ID,
  DAILY_BRIEFING_MINUTE,
  dailyBriefingSyncPlan,
} from './notifications.ts';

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

  it('reschedules one 9:30 daily reminder when enabled and granted', () => {
    const plan = dailyBriefingSyncPlan({
      notificationsEnabled: true,
      permissionGranted: true,
    });
    assert.equal(plan.action, 'reschedule');
    if (plan.action !== 'reschedule') return;
    assert.equal(plan.identifier, DAILY_BRIEFING_ID);
    assert.equal(plan.hour, DAILY_BRIEFING_HOUR);
    assert.equal(plan.minute, DAILY_BRIEFING_MINUTE);
    assert.equal(plan.hour, 9);
    assert.equal(plan.minute, 30);
  });

  it('always uses the same identifier so a second schedule cannot stack', () => {
    const on = dailyBriefingSyncPlan({
      notificationsEnabled: true,
      permissionGranted: true,
    });
    const again = dailyBriefingSyncPlan({
      notificationsEnabled: true,
      permissionGranted: true,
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
