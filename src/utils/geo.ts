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

// Metres and the colour there: yellow, green, light blue, blue, purple, red
const ALTITUDE_COLORS: [number, number[]][] = [
  [0, [255, 255, 0]],
  [1000, [0, 255, 0]],
  [2500, [0, 213, 255]],
  [6000, [0, 64, 255]],
  [10000, [149, 0, 255]],
  [13000, [255, 0, 0]],
];

/** Flight path colour by altitude, like Flightradar24. */
export function altitudeColor(meters: number) {
  // On or near the ground
  if (meters < 100) return 'rgb(255, 255, 255)';

  // Steps of 250 m, so level flight is one line
  const level = Math.min(Math.round(meters / 250) * 250, 13000);
  const next = Math.max(1, ALTITUDE_COLORS.findIndex(([limit]) => level <= limit));
  const [from, fromColor] = ALTITUDE_COLORS[next - 1];
  const [to, toColor] = ALTITUDE_COLORS[next];
  const t = (level - from) / (to - from);

  return `rgb(${fromColor.map((value, i) => Math.round(value + (toColor[i] - value) * t)).join(', ')})`;
}
