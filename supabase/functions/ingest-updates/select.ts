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
