import type { Cat021 } from '@/features/traffic/model/cat021';
import { getEmergency } from '@/features/traffic/model/emergency';
import { getManeuver } from '@/features/traffic/model/maneuver';
import { describeNear, findPairs } from '@/features/traffic/model/proximity';

export interface Happening {
  plane: Cat021;
  /** The aircraft it is close to */
  other?: Cat021;
  text: string;
  isEmergency: boolean;
}

/** The aircraft in an emergency, close together, going around or holding, in that order and then by callsign. */
export function findHappenings(planes: Cat021[]): Happening[] {
  const sorted = [...planes].sort((a, b) => (a.callsign ?? '').localeCompare(b.callsign ?? ''));
  const flying = (maneuver: Cat021['maneuver']) =>
    sorted.filter((plane) => plane.maneuver === maneuver && !getEmergency(plane)).map((plane) => ({ plane, text: getManeuver(plane)!, isEmergency: false }));

  return [
    ...sorted.filter(getEmergency).map((plane) => ({ plane, text: getEmergency(plane)!, isEmergency: true })),
    ...findPairs(planes).map(({ plane, other, near }) => ({ plane, other, text: describeNear(near), isEmergency: false })),
    ...flying('goAround'),
    ...flying('holding'),
  ];
}
