// No map imports here, so tests can run without a browser

// A flight level is hundreds of feet; the map expects metres.
export const flightLevelToMeters = (flightLevel: number) => flightLevel * 100 * 0.3048;

export const toDeg = (rad: number) => (rad * 180) / Math.PI;
export const toRad = (deg: number) => (deg * Math.PI) / 180;

export function destinationPoint(lat: number, lon: number, bearingDeg: number, distanceMeters: number): [number, number] {
  const R = 6371000; // Earth radius in m
  const δ = distanceMeters / R; // angular distance
  const θ = toRad(bearingDeg);

  const φ1 = toRad(lat);
  const λ1 = toRad(lon);

  const φ2 = Math.asin(Math.sin(φ1) * Math.cos(δ) + Math.cos(φ1) * Math.sin(δ) * Math.cos(θ));
  const λ2 = λ1 + Math.atan2(Math.sin(θ) * Math.sin(δ) * Math.cos(φ1), Math.cos(δ) - Math.sin(φ1) * Math.sin(φ2));

  return [toDeg(φ2), toDeg(λ2)];
}

/** Metres between two points. Only for short distances. */
export const distance = (lat1: number, lon1: number, lat2: number, lon2: number) => Math.hypot(lat2 - lat1, (lon2 - lon1) * Math.cos(toRad(lat1))) * 111_195;

/** Direction in degrees from north. Only for short distances. */
export const bearing = (lat1: number, lon1: number, lat2: number, lon2: number) => (toDeg(Math.atan2((lon2 - lon1) * Math.cos(toRad(lat1)), lat2 - lat1)) + 360) % 360;

/**
 * How many path points the aircraft has passed. Points are [longitude, latitude, ...], oldest first.
 * The aircraft is drawn smoothly, so the newest reported positions can be a bit ahead of it.
 */
export function countPassed(points: [number, number, ...unknown[]][], { latitude, longitude, heading, onGround }: { latitude: number; longitude: number; heading: number; onGround?: boolean }) {
  // Not further, because a parked aircraft may point at the path it came from
  const maxDistance = onGround ? 50 : 1000;
  const isAhead = ([lon, lat]: [number, number, ...unknown[]]) =>
    distance(latitude, longitude, lat, lon) < maxDistance && Math.cos(toRad(bearing(latitude, longitude, lat, lon) - heading)) > 0;
  let count = points.length;

  while (count > 0 && isAhead(points[count - 1])) count--;

  return count;
}

// Metres and the colour there: yellow, green, light blue, blue, purple, red
const ALTITUDE_COLORS: [number, number[]][] = [
  [0, [214, 160, 0]],
  [1000, [46, 160, 67]],
  [2500, [0, 150, 199]],
  [6000, [29, 78, 216]],
  [10000, [124, 58, 237]],
  [13000, [214, 40, 40]],
];

/** The direction in which the shortest way over the globe starts. bearing is for short distances. */
export function courseTo(lat1: number, lon1: number, lat2: number, lon2: number) {
  const [from, to, turn] = [toRad(lat1), toRad(lat2), toRad(lon2 - lon1)];

  return (toDeg(Math.atan2(Math.sin(turn) * Math.cos(to), Math.cos(from) * Math.sin(to) - Math.sin(from) * Math.cos(to) * Math.cos(turn))) + 360) % 360;
}

/** Flight path colour by altitude, like Flightradar24, but dark enough to read on the light map. */
export function altitudeColor(meters: number) {
  // On or near the ground
  if (meters < 100) return 'rgb(107, 127, 140)';

  // Steps of 250 m, so level flight is one line
  const level = Math.min(Math.round(meters / 250) * 250, 13000);
  const next = Math.max(1, ALTITUDE_COLORS.findIndex(([limit]) => level <= limit));
  const [from, fromColor] = ALTITUDE_COLORS[next - 1];
  const [to, toColor] = ALTITUDE_COLORS[next];
  const t = (level - from) / (to - from);

  return `rgb(${fromColor.map((value, i) => Math.round(value + (toColor[i] - value) * t)).join(', ')})`;
}
