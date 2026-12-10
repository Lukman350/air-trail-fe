// No map imports here, so tests can run without a browser
import type { Cat021 } from '@/features/traffic/model/cat021';
import { getIcons } from '@/features/traffic/model/icons';
import { rotors } from '@/features/traffic/model/rotors';

export const HELICOPTERS = 'HELICOPTERS';

export interface PlaneFilter {
  /** ICAO airline code, the first three letters of a callsign like GIA564 */
  airline: string;
  /** ICAO type code, or HELICOPTERS */
  type: string;
  /** Feet. Empty means no limit. */
  minAltitude: string;
  maxAltitude: string;
}

// The H47 has two rotors, so its icon does not move
const helicopterIcons = new Set<string>(['h47', ...Object.keys(rotors)]);

// A vehicle can be called OPS01
export const getAirline = ({ callsign, vehicle }: Cat021) => (vehicle ? undefined : callsign?.match(/^([A-Z]{3})\d/)?.[1]);

export function matchesFilter(plane: Cat021, { airline, type, minAltitude, maxAltitude }: PlaneFilter) {
  const altitude = (plane.flightLevel ?? 0) * 100;

  return (
    (!airline || getAirline(plane) === airline) &&
    (!type || (type === HELICOPTERS ? helicopterIcons.has(getIcons(plane.aircraftType).icon) : plane.aircraftType === type)) &&
    (!minAltitude || altitude >= Number(minAltitude)) &&
    (!maxAltitude || altitude <= Number(maxAltitude))
  );
}

const normalize = (text?: string | null) => text?.replace(/[\s-]/g, '').toUpperCase() ?? '';

/** Searches callsign, registration and type. Matches at the start of a callsign come first. */
export function searchPlanes(planes: Cat021[], query: string) {
  const wanted = normalize(query);

  if (!wanted) return [];

  const startsWith = (plane: Cat021) => Number(normalize(plane.callsign).startsWith(wanted));

  return planes
    .filter((plane) => [plane.callsign, plane.registration, plane.aircraftType].some((text) => normalize(text).includes(wanted)))
    .sort((a, b) => startsWith(b) - startsWith(a) || normalize(a.callsign).localeCompare(normalize(b.callsign)));
}

/** What a link to an aircraft contains: ?flight=GIA564 */
export const getFlightId = ({ callsign, icaoAddress }: Cat021) => callsign?.trim() || icaoAddress;

export const findFlight = (planes: Cat021[], flightId: string) =>
  planes.find((plane) => [plane.callsign, plane.registration, plane.icaoAddress].some((text) => normalize(text) === normalize(flightId)));
