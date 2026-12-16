const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isIsoDate(value: string): boolean {
  return ISO_DATE.test(value);
}

function localIso(now: Date): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function shiftLocalIso(iso: string, days: number): string | null {
  const match = iso.match(ISO_DATE);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  date.setDate(date.getDate() + days);
  return localIso(date);
}

/** Calendar-day label. `published_at` is used as a date, never timezone-shifted. */
export function formatTimeAgo(publishedAt: string, now = new Date()): string {
  if (publishedAt === localIso(now)) return 'Today';
  if (publishedAt === shiftLocalIso(localIso(now), -1)) return 'Yesterday';
  const match = publishedAt.match(ISO_DATE);
  if (!match) return publishedAt;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const sameYear = date.getFullYear() === now.getFullYear();
  return date.toLocaleDateString(
    'en-US',
    sameYear
      ? { month: 'short', day: 'numeric' }
      : { month: 'short', day: 'numeric', year: 'numeric' }
  );
}
