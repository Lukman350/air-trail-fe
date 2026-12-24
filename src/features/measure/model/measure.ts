import { courseTo, distanceKm } from '@/features/flight/model/flightProgress';
import { formatDuration } from '@/features/flight/model/flightTimes';
import { formatNumber, t } from '@/shared/lib/i18n';

export interface MeasurePoint {
  latitude: number;
  longitude: number;
  /** Knots, of an aircraft that was clicked */
  speed?: number;
}

// Knots, about what an airliner flies
const CRUISE_SPEED = 450;
// Knots. Slower than this an aircraft is on the ground, or a helicopter that hovers.
const MIN_SPEED = 50;
const KM_PER_NM = 1.852;

const round = (value: number) => formatNumber(value, value < 100 ? 1 : 0);

/** The shortest way between two points in words. The time is at the speed of the aircraft measured from, or that of an airliner. */
export function describeMeasure(from: MeasurePoint, to: MeasurePoint) {
  const ends = [from, to].map(({ latitude, longitude }): [number, number] => [latitude, longitude]);
  const km = distanceKm(ends[0], ends[1]);
  const speed = from.speed && from.speed >= MIN_SPEED ? Math.round(from.speed) : CRUISE_SPEED;
  const time = (km / KM_PER_NM / speed) * 3_600_000;

  return {
    distance: `${round(km / KM_PER_NM)} NM · ${km < 1 ? `${Math.round(km * 1000)} m` : `${round(km)} km`}`,
    // 359.6 is north, not 360
    course: `${String(Math.round(courseTo(ends[0], ends[1])) % 360).padStart(3, '0')}°`,
    // Less than a minute would show as 00:00
    time: time >= 60_000 ? t('{duration} at {speed} kt', { duration: formatDuration(time), speed }) : undefined,
  };
}
