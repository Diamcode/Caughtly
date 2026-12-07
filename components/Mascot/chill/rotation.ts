export type ChillPoseId = 'bath' | 'chair' | 'fish' | 'sleep' | 'tub';

export const CHILL_POSES: ChillPoseId[] = ['sleep', 'fish', 'tub', 'chair', 'bath'];

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** UTC day number for YYYY-MM-DD. Anything else is not a calendar day. */
export function calendarDayNumber(iso: string): number | null {
  const match = ISO_DATE.exec(iso);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return Math.round(Date.UTC(year, month - 1, day) / 86400000);
}

/** A real date walks the pose list. Other seeds, including archive, stay on sleep. */
export function chillPoseFor(seed: string): ChillPoseId {
  const day = calendarDayNumber(seed);
  if (day == null) return 'sleep';
  const count = CHILL_POSES.length;
  return CHILL_POSES[((day % count) + count) % count];
}
