import { toRad } from '@/shared/lib/geo';
import { ESTIMATED_AFTER } from '@/features/traffic/model/estimate';

/** [longitude, latitude, flightLevel, unixMs] */
export type PathPoint = [number, number, number, number];

/** Longitude, latitude, metres, unix ms */
export type Coordinates = [number, number, number, number?];

const CURVE_STEPS = 8;
// Metres. Aircraft that stand still on the ground are not stored, so there silence says nothing.
const MIN_GAP_ALTITUDE = 150;

/** Whether no sensor saw the aircraft between two points of the path, so that nobody knows how it flew. */
export const isGap = (from: Coordinates, to: Coordinates) =>
  (to[3] ?? 0) - (from[3] ?? 0) > ESTIMATED_AFTER && Math.max(from[2], to[2]) > MIN_GAP_ALTITUDE;

/**
 * The points to draw between points[index] and the next one, without those two, so that the path bends
 * smoothly through its points. Empty where it is straight, and in a gap.
 */
export function curveAfter(points: Coordinates[], index: number): Coordinates[] {
  const [from, to] = [points[index], points[index + 1]];

  if (isGap(from, to)) return [];

  const scale = Math.cos(toRad(from[1]));
  const vector = (a: Coordinates, b: Coordinates) => [(b[0] - a[0]) * scale, b[1] - a[1]];
  const chord = vector(from, to);
  const length = Math.hypot(chord[0], chord[1]);

  // At each end the path runs parallel to the line between the points around it, so a long straight piece
  // stays straight next to a turn. A corner of more than 90 degrees stays a corner.
  const direction = (before?: Coordinates, at?: Coordinates, after?: Coordinates) => {
    if (!before || !at || !after || isGap(before, at) || isGap(at, after)) return chord;

    const [a, b] = [vector(before, at), vector(at, after)];

    return a[0] * b[0] + a[1] * b[1] > 0 ? vector(before, after) : chord;
  };
  // A third of the piece long, as a Bézier curve needs
  const handle = ([x, y]: number[]) => [x, y].map((value) => (value / Math.hypot(x, y)) * (length / 3));
  const ends = [direction(points[index - 1], from, to), direction(from, to, points[index + 2])];
  const isStraight = ends.every(([x, y]) => Math.abs(x * chord[1] - y * chord[0]) <= 0.01 * Math.hypot(x, y) * length);

  if (isStraight) return [];

  const [start, end] = ends.map(handle);

  return Array.from({ length: CURVE_STEPS - 1 }, (_, i) => {
    const t = (i + 1) / CURVE_STEPS;
    const [b, c, d] = [3 * (1 - t) ** 2 * t, 3 * (1 - t) * t ** 2, t ** 3];
    const along = (axis: 0 | 1) => b * start[axis] + c * (chord[axis] - end[axis]) + d * chord[axis];

    return [from[0] + along(0) / scale, from[1] + along(1), from[2] + (to[2] - from[2]) * t];
  });
}
