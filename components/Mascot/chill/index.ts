import { xml as bathXml, vb as bathVb } from './bath';
import { xml as chairXml, vb as chairVb } from './chair';
import { xml as fishXml, vb as fishVb } from './fish';
import { xml as sleepXml, vb as sleepVb } from './sleep';
import { xml as tubXml, vb as tubVb } from './tub';

export type ChillPoseId = 'bath' | 'chair' | 'fish' | 'sleep' | 'tub';

export const CHILL_POSES: ChillPoseId[] = [
  'sleep',
  'fish',
  'tub',
  'chair',
  'bath',
];

export const CHILL_XML: Record<ChillPoseId, string> = {
  bath: bathXml,
  chair: chairXml,
  fish: fishXml,
  sleep: sleepXml,
  tub: tubXml,
};

export const CHILL_VB: Record<ChillPoseId, { w: number; h: number }> = {
  bath: bathVb,
  chair: chairVb,
  fish: fishVb,
  sleep: sleepVb,
  tub: tubVb,
};

export function chillPoseFor(seed: string): ChillPoseId {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const i = Math.abs(h) % CHILL_POSES.length;
  return CHILL_POSES[i];
}
