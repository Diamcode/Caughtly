import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { formatTimeAgo } from './publishedAt.ts';

describe('formatTimeAgo', () => {
  it('labels the local calendar date as Today, Yesterday, or a date', () => {
    const now = new Date(2026, 0, 15, 18, 0, 0);
    assert.equal(formatTimeAgo('2026-01-15', now), 'Today');
    assert.equal(formatTimeAgo('2026-01-14', now), 'Yesterday');
    assert.equal(formatTimeAgo('2026-01-13', now), 'Jan 13');
    assert.equal(formatTimeAgo('2025-12-31', now), 'Dec 31, 2025');
  });

  it('does not treat a UTC hour as a different calendar day', () => {
    const now = new Date(2026, 0, 15, 1, 0, 0);
    assert.equal(formatTimeAgo('2026-01-15', now), 'Today');
  });
});
