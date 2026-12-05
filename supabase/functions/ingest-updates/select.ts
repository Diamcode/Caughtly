/** 3-hour cron slot, so each run starts on a different source. */
export function cronSlot(hourUtc: number, count: number): number {
  if (count <= 1) return 0;
  const hour = hourUtc % 24;
  if (hour < 0) return 0;
  return Math.floor(hour / 3) % count;
}

export function rotate<T>(items: readonly T[], start: number): T[] {
  const count = items.length;
  if (count === 0) return [];
  const index = ((start % count) + count) % count;
  return items.slice(index).concat(items.slice(0, index));
}

export function roundRobin<T>(groups: T[][], max: number): T[] {
  const queues = groups.map((group) => group.slice());
  const picked: T[] = [];
  let progressed = true;
  while (picked.length < max && progressed) {
    progressed = false;
    for (const queue of queues) {
      if (picked.length >= max) break;
      const next = queue.shift();
      if (next === undefined) continue;
      picked.push(next);
      progressed = true;
    }
  }
  return picked;
}

export function isTerminal(input: {
  inUpdates: boolean;
  status: string | null;
  attempts: number;
  maxAttempts: number;
}): boolean {
  if (input.inUpdates) return true;
  if (input.status === 'published' || input.status === 'skipped') return true;
  return input.attempts >= input.maxAttempts;
}
