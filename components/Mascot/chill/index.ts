import { xml as bathXml } from './bath';
import { xml as blanketXml } from './blanket';
import { xml as cushionXml } from './cushion';
import { xml as fishXml } from './fish';
import { xml as floatXml } from './float';
import { xml as readXml } from './read';
import { xml as sleepXml } from './sleep';
import { xml as tubXml } from './tub';
import type { ChillPoseId } from './rotation';

export type { ChillPoseId } from './rotation';
export { CHILL_LAYOUT } from './layout';
export { CHILL_POSES, DAY_POSES, calendarDayNumber, chillPoseFor } from './rotation';

export const CHILL_XML: Record<ChillPoseId, string> = {
  bath: bathXml,
  blanket: blanketXml,
  cushion: cushionXml,
  fish: fishXml,
  float: floatXml,
  read: readXml,
  sleep: sleepXml,
  tub: tubXml,
};
