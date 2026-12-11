import { distanceKm, type LatLon } from './flightProgress';
import { formatPlan } from './flightTimes';

interface NamedPoint {
  name: string;
  /** POINT, VOR/DME, NDB or AIRPORT */
  type: string;
  latitude: number;
  longitude: number;
}

/** A point with the name the flight plan uses, and how the flight gets there from the point before it. */
export interface RoutePoint extends NamedPoint {
  /** What the plan says between the two: an airway, DCT, a procedure, or points that are not in the list */
  via: string[];
  /** Planned level and speed, like FL350, 460 kt */
  plan: string;
}

export interface RouteLeg {
  from: RoutePoint;
  to: RoutePoint;
}

/** The name a flight plan uses. Navaids are listed as "HLM VOR/DME", but routes say HLM. */
const planName = ({ name, type }: NamedPoint) => (type === 'POINT' ? name : name.split(' ')[0]);

/** Waypoints by the name a flight plan uses. */
export function indexWaypoints(waypoints: NamedPoint[]) {
  const index = new Map<string, NamedPoint>();

  for (const waypoint of waypoints) {
    const key = planName(waypoint);
    if (!index.has(key)) index.set(key, { ...waypoint, name: key });
  }

  return index;
}

/**
 * The airways, each as the names of its points in order. The waypoint list is made of airway pieces, two points
 * each, and a piece that starts where the last one ended continues its airway. The airways' own names are missing.
 */
export function indexAirways(waypoints: (NamedPoint & { route_type: string })[]) {
  const airways: string[][] = [];

  for (const routeType of new Set(waypoints.map((waypoint) => waypoint.route_type))) {
    // Flight plans on airways do not use the visual routes
    if (routeType === 'VFR') continue;

    const list = waypoints.filter((waypoint) => waypoint.route_type === routeType);
    let airway: string[] = [];

    for (let i = 0; i + 1 < list.length; i += 2) {
      const [from, to] = [planName(list[i]), planName(list[i + 1])];

      if (airway.at(-1) === from) airway.push(to);
      else airways.push((airway = [from, to]));
    }
  }

  return airways;
}

export const positionOf = ({ latitude, longitude }: NamedPoint): LatLon => [latitude, longitude];

/** The points between two points of an airway: on the shortest one that has both, because their names are unknown. */
function pointsBetween(from: string, to: string, waypoints: Map<string, NamedPoint>, airways: string[][]) {
  const [first, last] = [waypoints.get(from), waypoints.get(to)];

  if (!first || !last) return [];

  let shortest: string[] = [];
  // A longer way round is another airway that happens to pass both points
  let shortestLength = distanceKm(positionOf(first), positionOf(last)) * MAX_DETOUR;

  for (const airway of airways) {
    const [start, end] = [airway.indexOf(from), airway.indexOf(to)];

    if (start < 0 || end < 0) continue;

    const piece = start < end ? airway.slice(start, end + 1) : airway.slice(end, start + 1).reverse();
    const length = piece.slice(1).reduce((sum, name, i) => sum + distanceKm(positionOf(waypoints.get(piece[i])!), positionOf(waypoints.get(name)!)), 0);

    if (length < shortestLength) [shortest, shortestLength] = [piece.slice(1, -1), length];
  }

  return shortest;
}

// Like T9, L644 or W17N
const AIRWAY = /^[A-Z]{1,2}\d{1,3}[A-Z]?$/;
const MAX_DETOUR = 1.3;

// Degrees and optional minutes, like 0422S11023E or 30S144E
const COORDINATES = /^(\d{2})(\d{2})?([NS])(\d{3})(\d{2})?([EW])$/;

function parseCoordinates(token: string): LatLon | undefined {
  const match = COORDINATES.exec(token);

  if (!match) return undefined;

  const [, latitude, latitudeMinutes = '0', northSouth, longitude, longitudeMinutes = '0', eastWest] = match;

  return [(+latitude + +latitudeMinutes / 60) * (northSouth === 'S' ? -1 : 1), (+longitude + +longitudeMinutes / 60) * (eastWest === 'W' ? -1 : 1)];
}

// A new speed and level, like N0477F360, M078F350 or K0867S1040
const PLAN = /^([NKM]\d{3,4})([FSAM]\d{3,4})$/;

/**
 * The points of a flight plan route like "EGUKO T9 SILJA", between the two airports. An airway becomes the points
 * along it. Procedures and points not in the list are left out, so the line goes straight past them; via names them.
 * cruise is the planned level and speed at the start.
 */
export function routePoints(route: string, waypoints: Map<string, NamedPoint>, from: NamedPoint, to: NamedPoint, airways: string[][] = [], cruise = ''): RoutePoint[] {
  const points: RoutePoint[] = [{ ...from, via: [], plan: '' }];
  let via: string[] = [];
  let plan = cruise;

  const same = (a: NamedPoint, b: NamedPoint) => a.latitude === b.latitude && a.longitude === b.longitude;
  const add = ({ name, type, latitude, longitude }: NamedPoint) => {
    points.push({ name, type, latitude, longitude, via, plan });
    via = [];
  };

  // A point can carry a new speed and level, as in SULEN/M078F350
  const tokens = route.split(/\s+/).filter(Boolean).map((token) => token.split('/'));

  tokens.forEach(([name, change = name], i) => {
    const coordinates = parseCoordinates(name);
    const point = coordinates ? { name, type: 'POINT', latitude: coordinates[0], longitude: coordinates[1] } : waypoints.get(name);

    if (AIRWAY.test(name)) {
      via.push(name);

      for (const between of pointsBetween(tokens[i - 1]?.[0], tokens[i + 1]?.[0], waypoints, airways)) {
        add(waypoints.get(between)!);
        via = [name];
      }
      // A waypoint at an airport gives way to the airport, so its label is the airport's code
    } else if (point) {
      if (![from, to, points[points.length - 1]].some((other) => same(point, other))) add(point);
    } else if (!PLAN.test(name)) via.push(name);

    const [, speed, altitude] = PLAN.exec(change) ?? [];
    if (speed) plan = formatPlan({ speed, altitude, duration: '' });
  });

  add(to);

  return points;
}
