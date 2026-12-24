// No map imports here, so tests can run without a browser
import { courseTo, distanceKm, type LatLon } from '@/features/flight/model/flightProgress';
import type { Cat021 } from '@/features/traffic/model/cat021';
import { getLostTime } from '@/features/traffic/model/estimate';
import { formatNumber, t } from '@/shared/lib/i18n';

// Kilometres. Further away an airliner at cruise is hard to see, also on a clear day.
export const MAX_DISTANCE = 100;
const MAX_RESULTS = 10;
const DIRECTIONS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;

/** The flying aircraft around a position, the nearest first. Not those that no sensor sees: where they are is a guess. */
export function findNearby(planes: Cat021[], position: LatLon) {
  return planes
    .filter((plane) => !plane.vehicle && !plane.onGround && !getLostTime(plane))
    .map((plane) => ({ plane, distance: distanceKm(position, [plane.latitude, plane.longitude]) }))
    .filter(({ distance }) => distance <= MAX_DISTANCE)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, MAX_RESULTS);
}

/** Where to look for a plane, such as "12 km NE". */
export function describeWhere(position: LatLon, { latitude, longitude }: Pick<Cat021, 'latitude' | 'longitude'>) {
  const km = distanceKm(position, [latitude, longitude]);

  return `${formatNumber(km, km < 10 ? 1 : 0)} km ${t(DIRECTIONS[Math.round(courseTo(position, [latitude, longitude]) / 45) % 8])}`;
}
