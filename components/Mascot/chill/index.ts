import { xml as bathXml } from './bath';
import { xml as blanketXml } from './blanket';
import { xml as fishXml } from './fish';
import { xml as floatXml } from './float';
import { xml as plantXml } from './plant';
import { xml as readXml } from './read';
import { xml as sleepXml } from './sleep';
import type { ChillPoseId } from './rotation';

export type { ChillPoseId } from './rotation';
export { CHILL_POSES, DAY_POSES, calendarDayNumber, chillPoseFor } from './rotation';

export const CHILL_XML: Record<ChillPoseId, string> = {
  bath: bathXml,
  blanket: blanketXml,
  fish: fishXml,
  float: floatXml,
  plant: plantXml,
  read: readXml,
  sleep: sleepXml,
};
