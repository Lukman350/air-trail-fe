import { toDeg, toRad } from '@/shared/lib/geo';
import type { PathPoint } from './path';

/** [latitude, longitude] */
export type LatLon = [number, number];

export interface FlightProgress {
  /** Straight distances in km */
  flown: number;
  left: number;
  /** From 0 to 100 */
  percent: number;
}

/** Great circle distance in km. */
export function distanceKm([lat1, lon1]: LatLon, [lat2, lon2]: LatLon) {
  const a = Math.sin(toRad(lat2 - lat1) / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(toRad(lon2 - lon1) / 2) ** 2;

  return 2 * 6371 * Math.asin(Math.sqrt(a));
}

/** How far a flight is, or undefined when it is nowhere near this route. */
export function getFlightProgress(from: LatLon, to: LatLon, position: LatLon): FlightProgress | undefined {
  const direct = distanceKm(from, to);
  const flown = distanceKm(from, position);
  const left = distanceKm(position, to);

  // A flight plan can belong to another flight with the same callsign. Also skips flights back to the same airport.
  if (direct < 10 || flown + left > direct * 1.5 + 200) return undefined;

  return { flown, left, percent: Math.round((flown / (flown + left)) * 100) };
}

/** Direction in degrees from true north at the start of the shortest way between two positions. */
export function courseTo([lat1, lon1]: LatLon, [lat2, lon2]: LatLon) {
  const [φ1, φ2, Δλ] = [toRad(lat1), toRad(lat2), toRad(lon2 - lon1)];
  const course = toDeg(Math.atan2(Math.sin(Δλ) * Math.cos(φ2), Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ)));

  return (course + 360) % 360;
}

/** The direction in which a plane flew its last 100 km, which a holding does not change. Undefined on a shorter path. */
export function getCourse(path: PathPoint[], position: LatLon) {
  const before = [...path].reverse().find(([longitude, latitude]) => distanceKm([latitude, longitude], position) > 100);

  return before && courseTo([before[1], before[0]], position);
}

/** Whether the heading points more than 90 degrees away from a position. */
const isFlyingAway = (from: LatLon, heading: number, to: LatLon) => Math.cos(toRad(courseTo(from, to) - heading)) < 0;

/**
 * The part of a callsign's usual route that fits where the plane is: [from, to], or undefined when none does.
 * Near an airport the heading says nothing, because of runway directions and holding.
 */
export function findLeg(route: string[], getPosition: (code: string) => LatLon | undefined, position: LatLon, heading?: number | null): [string, string] | undefined {
  let best: [string, string] | undefined;
  let shortest = Infinity;

  for (let i = 1; i < route.length; i++) {
    const from = getPosition(route[i - 1]);
    const to = getPosition(route[i]);
    const progress = from && to && getFlightProgress(from, to, position);

    if (!progress) continue;

    const { flown, left } = progress;
    const detour = flown + left - distanceKm(from, to);

    if (detour >= shortest || (heading != null && flown > 100 && left > 100 && isFlyingAway(position, heading, to))) continue;

    best = [route[i - 1], route[i]];
    shortest = detour;
  }

  return best;
}
