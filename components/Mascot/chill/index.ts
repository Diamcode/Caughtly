import { xml as bathXml } from './bath';
import { xml as chairXml } from './chair';
import { xml as fishXml } from './fish';
import { xml as sleepXml } from './sleep';
import { xml as tubXml } from './tub';
import type { ChillPoseId } from './rotation';

export type { ChillPoseId } from './rotation';
export { CHILL_POSES, DAY_POSES, calendarDayNumber, chillPoseFor } from './rotation';

export const CHILL_XML: Record<ChillPoseId, string> = {
  bath: bathXml,
  chair: chairXml,
  fish: fishXml,
  sleep: sleepXml,
  tub: tubXml,
};
