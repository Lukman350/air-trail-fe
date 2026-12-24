import { useEffect, useMemo } from 'react';
import type { Cat021 } from '@/features/traffic/model/cat021';
import { useAirport } from '@/features/airport';
import useClickedPlane from '../store/selection';
import usePlaneSheet from '../store/sheet';
import useWaypoint from '../store/waypoints';
import routeLayer from '../map/routeLayer';
import { indexAirways, indexWaypoints, routePoints } from '../model/flightRoute';
import { findLeg, getCourse, getFlightProgress, type LatLon } from '../model/flightProgress';
import { formatPlan, getFlightTimes, timeOf } from '../model/flightTimes';

/**
 * Where the plane comes from and goes to, from its flight plan or else the usual route of its callsign,
 * with its times and progress. Also draws the planned route on the map.
 */
export default function useFlightRoute(plane: Cat021) {
  const { path } = useClickedPlane();
  const { aftn, usualRoute } = usePlaneSheet();
  const { airports, worldAirports } = useAirport();

  const getPosition = (code = ''): LatLon | undefined => {
    const airport = worldAirports?.[code];

    return airport && [airport[0], airport[1]];
  };

  const position: LatLon = [plane.latitude, plane.longitude];
  const plannedDeparture = plane.fpDep || aftn?.departure;
  const plannedDestination = plane.fpDest || aftn?.destination;
  const leg = plannedDeparture || plannedDestination || !usualRoute ? undefined : findLeg(usualRoute, getPosition, position, getCourse(path, position) ?? plane.heading);
  const [departure, destination] = leg ?? [plannedDeparture, plannedDestination];

  // The flight plan can be of another flight than fpDep and fpDest
  const plan = aftn && aftn.departure === departure && aftn.destination === destination ? aftn : null;
  const from = getPosition(departure);
  const to = getPosition(destination);
  const progress = from && to && getFlightProgress(from, to, position);
  const now = timeOf(plane);
  const times = getFlightTimes(plane, path, plan, progress, now);

  const waypoints = useWaypoint((state) => state.waypoints);
  const waypointIndex = useMemo(() => indexWaypoints(waypoints), [waypoints]);
  const airways = useMemo(() => indexAirways(waypoints), [waypoints]);
  const airportPoint = ([latitude, longitude]: LatLon, name = '') => ({ name, type: 'AIRPORT', latitude, longitude });
  const cruise = plan ? formatPlan({ ...plan, duration: '' }) : '';
  // As text, so the line is only drawn again when a point changes
  const routeKey = JSON.stringify(from && to ? routePoints(plan?.route ?? '', waypointIndex, airportPoint(from, departure), airportPoint(to, destination), airways, cruise) : []);

  useEffect(() => {
    const { waypoints, fetchWaypoints } = useWaypoint.getState();
    if (plan?.route.trim() && !waypoints.length) fetchWaypoints().catch((err) => console.warn('Failed to fetch waypoints', err));
  }, [plan?.route]);

  useEffect(() => {
    routeLayer.set(JSON.parse(routeKey));
    return () => routeLayer.set([]);
  }, [routeKey]);

  const getAirport = (code: string | undefined, planName?: string) => {
    const [, , iata, city, timeZone] = worldAirports?.[code ?? ''] ?? [];

    return { code: iata || code || 'N/A', city, timeZone, name: airports?.find((airport) => airport.code === code)?.name || planName };
  };

  return {
    leg,
    plan,
    origin: getAirport(departure, plan?.departure_airport?.airport_name),
    target: getAirport(destination, plan?.destination_airport?.airport_name),
    progress,
    times,
    now,
    planSummary: plan && formatPlan(plan),
  };
}
