import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  DAY_POSES,
  calendarDayNumber,
  chillPoseFor,
  type ChillPoseId,
} from './rotation.ts';

function isoFromDay(day: number): string {
  return new Date(day * 86400000).toISOString().slice(0, 10);
}

function eachIso(start: string, end: string): string[] {
  const first = calendarDayNumber(start);
  const last = calendarDayNumber(end);
  assert.ok(first != null && last != null);
  const out: string[] = [];
  for (let day = first; day <= last; day += 1) out.push(isoFromDay(day));
  return out;
}

describe('chill pose rotation', () => {
  it('never repeats a pose on back-to-back days from 2026 through 2028', () => {
    const days = eachIso('2026-01-01', '2028-12-31');
    assert.ok(days.length > 1000);
    for (let i = 1; i < days.length; i += 1) {
      assert.notEqual(chillPoseFor(days[i - 1]), chillPoseFor(days[i]), days[i]);
    }
  });

  it('changes pose across Dec 31 into Jan 1', () => {
    assert.notEqual(chillPoseFor('2026-12-31'), chillPoseFor('2027-01-01'));
    assert.notEqual(chillPoseFor('2027-12-31'), chillPoseFor('2028-01-01'));
    assert.equal(calendarDayNumber('2027-01-01')! - calendarDayNumber('2026-12-31')!, 1);
  });

  it('counts leap day as its own day', () => {
    assert.equal(calendarDayNumber('2028-02-29')! - calendarDayNumber('2028-02-28')!, 1);
    assert.equal(calendarDayNumber('2028-03-01')! - calendarDayNumber('2028-02-29')!, 1);
    assert.notEqual(chillPoseFor('2028-02-28'), chillPoseFor('2028-02-29'));
    assert.notEqual(chillPoseFor('2028-02-29'), chillPoseFor('2028-03-01'));
  });

  it('returns the same pose every time for a date', () => {
    assert.equal(chillPoseFor('2026-05-04'), chillPoseFor('2026-05-04'));
    assert.equal(chillPoseFor('2028-02-29'), chillPoseFor('2028-02-29'));
  });

  it('uses the UTC day number and ignores strings that are not YYYY-MM-DD', () => {
    assert.equal(
      calendarDayNumber('2026-01-01'),
      Math.round(Date.UTC(2026, 0, 1) / 86400000)
    );
    assert.equal(calendarDayNumber('archive'), null);
    assert.equal(calendarDayNumber('2026-1-01'), null);
  });

  it('uses each awake pose once in any 6 consecutive days', () => {
    const days = eachIso('2026-01-05', '2026-01-10');
    const seen = days.map((iso) => chillPoseFor(iso));
    assert.equal(new Set(seen).size, DAY_POSES.length);
    for (const pose of DAY_POSES) assert.ok(seen.includes(pose));
    assert.equal(seen.includes('sleep' as ChillPoseId), false);
  });

  it('never repeats a pose in any 6 consecutive days from 2026 through 2028', () => {
    const days = eachIso('2026-01-01', '2028-12-31');
    for (let i = 0; i + 5 < days.length; i += 1) {
      const window = days.slice(i, i + 6);
      const poses = window.map((d) => chillPoseFor(d));
      assert.equal(new Set(poses).size, 6, window[0]);
    }
  });

  it('never uses sleep on a calendar day', () => {
    for (const iso of eachIso('2026-01-01', '2028-12-31')) {
      assert.notEqual(chillPoseFor(iso), 'sleep', iso);
    }
  });

  it('keeps archive and other non-dates on sleep', () => {
    assert.equal(chillPoseFor('archive'), 'sleep');
    assert.equal(chillPoseFor('today'), 'sleep');
  });

  it('does not change around DST when the timezone changes', () => {
    const samples = [
      '2026-03-07',
      '2026-03-08',
      '2026-03-09',
      '2026-11-01',
      '2026-11-02',
      '2027-03-13',
      '2027-03-14',
      '2027-10-31',
      '2028-02-29',
    ];
    const zones = [
      'UTC',
      'America/New_York',
      'America/Los_Angeles',
      'Europe/London',
      'Australia/Sydney',
    ];
    const expected = samples.map((iso) => chillPoseFor(iso));
    const previous = process.env.TZ;
    try {
      for (const zone of zones) {
        process.env.TZ = zone;
        samples.forEach((iso, index) => {
          assert.equal(chillPoseFor(iso), expected[index], `${zone} ${iso}`);
          assert.equal(
            calendarDayNumber(iso),
            Math.round(
              Date.UTC(
                Number(iso.slice(0, 4)),
                Number(iso.slice(5, 7)) - 1,
                Number(iso.slice(8, 10))
              ) / 86400000
            )
          );
        });
      }
    } finally {
      if (previous == null) delete process.env.TZ;
      else process.env.TZ = previous;
    }
  });
});
