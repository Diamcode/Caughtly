import { FUTURE_SKEW_MS, LOOKBACK_MS } from './constants.ts';

export function inWindow(published: Date, now: Date): boolean {
  const delta = now.getTime() - published.getTime();
  return delta <= LOOKBACK_MS && delta >= -FUTURE_SKEW_MS;
}

export function utcDate(value: Date): string {
  return value.toISOString().slice(0, 10);
}

export function utcHour(value: Date): number {
  return value.getUTCHours();
}
