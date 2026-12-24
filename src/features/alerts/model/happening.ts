import type { Cat021 } from '@/features/traffic/model/cat021';
import { getEmergency } from '@/features/traffic/model/emergency';
import { getManeuver } from '@/features/traffic/model/maneuver';

export interface Happening {
  plane: Cat021;
  text: string;
  isEmergency: boolean;
}

/** The aircraft in an emergency, going around or holding, in that order and then by callsign. */
export function findHappenings(planes: Cat021[]): Happening[] {
  const order = (plane: Cat021) => (getEmergency(plane) ? 0 : plane.maneuver === 'goAround' ? 1 : 2);

  return planes
    .filter((plane) => getEmergency(plane) || getManeuver(plane))
    .sort((a, b) => order(a) - order(b) || (a.callsign ?? '').localeCompare(b.callsign ?? ''))
    .map((plane) => ({ plane, text: getEmergency(plane) ?? getManeuver(plane)!, isEmergency: !!getEmergency(plane) }));
}
