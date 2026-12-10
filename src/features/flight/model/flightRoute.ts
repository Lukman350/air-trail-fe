import type { LatLon } from './flightProgress';

/** Latitude, longitude and the name the flight plan uses */
export type RoutePoint = [number, number, string];

interface NamedPoint {
  name: string;
  type: string;
  latitude: number;
  longitude: number;
}

/** Waypoints by the name a flight plan uses. Navaids are listed as "HLM VOR/DME", but routes say HLM. */
export function indexWaypoints(waypoints: NamedPoint[]) {
  const index = new Map<string, LatLon>();

  for (const { name, type, latitude, longitude } of waypoints) {
    const key = type === 'POINT' ? name : name.split(' ')[0];
    if (!index.has(key)) index.set(key, [latitude, longitude]);
  }

  return index;
}

// Degrees and optional minutes, like 0422S11023E or 30S144E
const COORDINATES = /^(\d{2})(\d{2})?([NS])(\d{3})(\d{2})?([EW])$/;

function parseCoordinates(token: string): LatLon | undefined {
  const match = COORDINATES.exec(token);

  if (!match) return undefined;

  const [, latitude, latitudeMinutes = '0', northSouth, longitude, longitudeMinutes = '0', eastWest] = match;

  return [(+latitude + +latitudeMinutes / 60) * (northSouth === 'S' ? -1 : 1), (+longitude + +longitudeMinutes / 60) * (eastWest === 'W' ? -1 : 1)];
}

/**
 * The points of a flight plan route like "EGUKO T9 SILJA", between the two airports. Airways, procedures, speeds
 * and points not in the list are left out, so the line goes straight past them.
 */
export function routePoints(route: string, waypoints: Map<string, LatLon>, from: RoutePoint, to: RoutePoint): RoutePoint[] {
  const points = route.split(/\s+/).map((token): RoutePoint | undefined => {
    // A point can carry a new speed and level, as in SULEN/M078F350
    const name = token.split('/')[0];
    const position = parseCoordinates(name) ?? waypoints.get(name);

    return position && [...position, name];
  });

  const same = (a: RoutePoint, b: RoutePoint) => a[0] === b[0] && a[1] === b[1];
  // A waypoint at an airport gives way to the airport, so its label is the airport's code
  const between = points.filter((point): point is RoutePoint => !!point && !same(point, from) && !same(point, to));

  return [from, ...between, to].filter((point, i, all) => i === 0 || !same(point, all[i - 1]));
}
