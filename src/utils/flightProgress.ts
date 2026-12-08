import { toRad } from './geo';

/** [latitude, longitude] */
export type LatLon = [number, number];

/** Great circle distance in km. */
function distanceKm([lat1, lon1]: LatLon, [lat2, lon2]: LatLon) {
  const a = Math.sin(toRad(lat2 - lat1) / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(toRad(lon2 - lon1) / 2) ** 2;

  return 2 * 6371 * Math.asin(Math.sqrt(a));
}

/** How far a flight is, from 0 to 100, or undefined when it is nowhere near this route. */
export function getFlightProgress(from: LatLon, to: LatLon, position: LatLon) {
  const direct = distanceKm(from, to);
  const flown = distanceKm(from, position);
  const total = flown + distanceKm(position, to);

  // A flight plan can belong to another flight with the same callsign. Also skips flights back to the same airport.
  if (direct < 10 || total > direct * 1.5 + 200) return undefined;

  return Math.round((flown / total) * 100);
}
