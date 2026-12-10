import type { Cat021 } from '@/features/traffic/model/cat021';
import { findLeg, getFlightProgress, type LatLon } from '@/features/flight/model/flightProgress';
import { getFlightTimes, timeOf } from '@/features/flight/model/flightTimes';

export interface Traffic {
  plane: Cat021;
  /** ICAO code of the other end of the flight */
  airport: string;
  /** km still to fly for an arrival, flown for a departure */
  distance: number;
  /** ms until it lands; undefined when it is on the ground */
  timeLeft?: number;
}

/**
 * The aircraft flying to and from an airport, by their callsigns' usual routes. Arrivals come in the order they land,
 * departures nearest first.
 */
export function airportTraffic(code: string, planes: Cat021[], routes: Record<string, string[] | null>, getPosition: (code: string) => LatLon | undefined) {
  const arrivals: Traffic[] = [];
  const departures: Traffic[] = [];

  for (const plane of planes) {
    const route = plane.vehicle ? undefined : routes[plane.callsign?.trim()];
    if (!route?.includes(code)) continue;

    const position: LatLon = [plane.latitude, plane.longitude];
    // On the ground the heading says nothing about the leg
    const leg = findLeg(route, getPosition, position, plane.onGround ? null : plane.heading);
    const progress = leg && getFlightProgress(getPosition(leg[0])!, getPosition(leg[1])!, position);
    if (!leg || !progress) continue;

    if (leg[1] === code) {
      const now = timeOf(plane);
      const arrival = plane.onGround ? undefined : getFlightTimes(plane, [], null, progress, now).arrival;
      arrivals.push({ plane, airport: leg[0], distance: progress.left, timeLeft: arrival && arrival - now });
    } else if (leg[0] === code) {
      departures.push({ plane, airport: leg[1], distance: progress.flown });
    }
  }

  // Flying ones first: parked aircraft would fill the list
  arrivals.sort((a, b) => (a.timeLeft ?? Infinity) - (b.timeLeft ?? Infinity));
  departures.sort((a, b) => Number(a.plane.onGround ?? false) - Number(b.plane.onGround ?? false) || a.distance - b.distance);

  return { arrivals, departures };
}
