import { assertEquals } from 'jsr:@std/assert@1.0.19';

import { cronSlot, isTerminal, rotate, roundRobin } from './select.ts';

Deno.test('round robin takes one item per source before a second pass', () => {
  assertEquals(roundRobin([['a', 'b'], ['c'], ['d', 'e']], 4), ['a', 'c', 'd', 'b']);
});

Deno.test('the cron slot rotates which source is first', () => {
  assertEquals(cronSlot(0, 8), 0);
  assertEquals(cronSlot(3, 8), 1);
  assertEquals(cronSlot(12, 8), 4);
  assertEquals(cronSlot(21, 8), 7);
  assertEquals(cronSlot(23, 8), 7);
  assertEquals(rotate(['figma', 'cursor', 'linear'], 1), ['cursor', 'linear', 'figma']);
  assertEquals(roundRobin(rotate([['a', 'b'], ['c'], ['d']], 1), 3), ['c', 'd', 'a']);
});

Deno.test('terminal items are updates, skips, publishes, and exhausted attempts', () => {
  assertEquals(isTerminal({ inUpdates: true, status: 'pending', attempts: 0, maxAttempts: 2 }), true);
  assertEquals(isTerminal({ inUpdates: false, status: 'skipped', attempts: 0, maxAttempts: 2 }), true);
  assertEquals(isTerminal({ inUpdates: false, status: 'published', attempts: 0, maxAttempts: 2 }), true);
  assertEquals(isTerminal({ inUpdates: false, status: 'error', attempts: 2, maxAttempts: 2 }), true);
  assertEquals(isTerminal({ inUpdates: false, status: 'error', attempts: 1, maxAttempts: 2 }), false);
  assertEquals(isTerminal({ inUpdates: false, status: null, attempts: 0, maxAttempts: 2 }), false);
});
