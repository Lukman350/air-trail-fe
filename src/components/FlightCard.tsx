import { Plane, PlaneLanding, PlaneTakeoff, TowerControl, type LucideIcon } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { Skeleton } from '@/shared/ui/skeleton';
import useClickedPlane from '@/hooks/useClickedPlane';
import useWaypoint from '@/hooks/useWaypoint';
import routeLayer from '@/lib/map/layer/routeLayer';
import { indexWaypoints, routePoints } from '@/utils/flightRoute';
import usePlaneSheet from '@/hooks/usePlaneSheet';
import useAirport from '@/services/useAirport';
import type { Cat021 } from '@/features/traffic/model/cat021';
import type { FlightPhase } from '@/utils/flightPhase';
import { findLeg, getFlightProgress, type LatLon } from '@/utils/flightProgress';
import { formatDuration, formatPlan, formatTimeZone, getDelay, getFlightTimes, timeOf } from '@/utils/flightTimes';

const phaseIcons: Record<FlightPhase, LucideIcon> = {
  'On ground': TowerControl,
  'Take-off': PlaneTakeoff,
  Climbing: PlaneTakeoff,
  Cruise: Plane,
  Descending: PlaneLanding,
  Landing: PlaneLanding,
};

interface TimeRowProps {
  label: string;
  time?: number;
  timeZone?: string;
  /** Minutes late */
  delay?: number;
}

function TimeRow({ label, time, timeZone = 'UTC', delay }: TimeRowProps) {
  const [clock, period] = time ? new Date(time).toLocaleTimeString('en-US', { timeZone, hour: 'numeric', minute: '2-digit' }).split(/\s/) : ['—'];
  // Scheduled arrival does not include taxiing, so half an hour is normal
  const color = delay === undefined ? '' : delay >= 60 ? 'bg-red-600' : delay > 30 ? 'bg-amber-500' : 'bg-green-600';
  const delayText = delay === undefined ? '' : `${Math.abs(delay)} minutes ${delay < 0 ? 'before' : 'after'} schedule`;

  return (
    <div className="flex items-baseline justify-between bg-muted px-2 py-1.5">
      <span className="text-[11px] uppercase">{label}</span>
      <span className="text-base font-semibold text-foreground">
        {color && (
          <span className={`mr-1.5 inline-block size-2 rounded-full align-middle ${color}`} title={delayText}>
            <span className="sr-only">{delayText}</span>
          </span>
        )}
        {clock} <span className="text-[10px] font-normal text-muted-foreground">{period}</span>
      </span>
    </div>
  );
}

/** The shape of FlightCard while the flight plan or route loads. */
export function FlightCardSkeleton() {
  return (
    <div className="my-4" role="status" aria-label="Loading flight">
      <div className="grid grid-cols-2 gap-px">
        <Skeleton className="h-[88px] rounded-none" />
        <Skeleton className="h-[88px] rounded-none" />
        {[0, 1, 2, 3].map((row) => (
          <Skeleton key={row} className="h-9 rounded-none" />
        ))}
      </div>
      <Skeleton className="mx-2.5 mt-4 h-1" />
      <div className="mt-3 flex justify-between">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-3 w-20" />
      </div>
    </div>
  );
}

/** Where a flight comes from and goes to, its times, progress and flight plan. */
export default function FlightCard({ plane, phase }: { plane: Cat021; phase: FlightPhase }) {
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
  const leg = plannedDeparture || plannedDestination || !usualRoute ? undefined : findLeg(usualRoute, getPosition, position, plane.heading);
  const [departure, destination] = leg ?? [plannedDeparture, plannedDestination];

  // The flight plan can be of another flight than fpDep and fpDest
  const plan = aftn && aftn.departure === departure && aftn.destination === destination ? aftn : null;
  const from = getPosition(departure);
  const to = getPosition(destination);
  const progress = from && to && getFlightProgress(from, to, position);
  const now = timeOf(plane);
  const times = getFlightTimes(plane, path, plan, progress, now);
  const PhaseIcon = phaseIcons[phase];

  const waypoints = useWaypoint((state) => state.waypoints);
  const waypointIndex = useMemo(() => indexWaypoints(waypoints), [waypoints]);
  // As text, so the line is only drawn again when a point changes
  const routeKey = JSON.stringify(from && to ? routePoints(plan?.route ?? '', waypointIndex, [...from, departure ?? ''], [...to, destination ?? '']) : []);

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

  const origin = getAirport(departure, plan?.departure_airport?.airport_name);
  const target = getAirport(destination, plan?.destination_airport?.airport_name);
  const planSummary = plan && formatPlan(plan);

  return (
    <div className="my-4 text-xs">
      <div className="relative grid grid-cols-2 gap-px">
        {[origin, target].map(({ code, city, name, timeZone }, index) => (
          <div key={index} className="bg-muted px-2 pt-1 pb-2 text-center">
            <h2 className="text-3xl font-semibold tracking-tight text-foreground">{code}</h2>
            <p className="font-semibold uppercase text-foreground">{city}</p>
            {name && name !== city && <p className="text-[11px]">{name}</p>}
            {timeZone && <p className="text-[11px]">{formatTimeZone(timeZone, now)}</p>}
          </div>
        ))}
        <div className="absolute left-1/2 top-1 flex size-9 -translate-x-1/2 items-center justify-center rounded-full bg-background text-amber-500">
          {/* The cruise icon points up and to the right */}
          <PhaseIcon aria-hidden className={phase === 'Cruise' ? 'size-5 rotate-45' : 'size-5'} />
        </div>
        <TimeRow label="Scheduled" time={times.scheduledDeparture} timeZone={origin.timeZone} />
        <TimeRow label="Scheduled" time={times.scheduledArrival} timeZone={target.timeZone} />
        <TimeRow label="Actual" time={times.departure} timeZone={origin.timeZone} />
        <TimeRow
          label={times.hasLanded ? 'Actual' : 'Estimated'}
          time={times.arrival}
          timeZone={target.timeZone}
          delay={times.scheduledArrival && times.arrival ? getDelay(times.scheduledArrival, times.arrival) : undefined}
        />
      </div>

      {progress && (
        <>
          <div role="progressbar" aria-label="Flight progress" aria-valuenow={progress.percent} className="relative mx-2.5 mt-4 mb-2.5 h-1 rounded-full bg-muted">
            <div className="h-full rounded-full bg-amber-500" style={{ width: `${progress.percent}%` }} />
            <Plane className="absolute top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rotate-45 fill-foreground text-foreground" style={{ left: `${progress.percent}%` }} />
          </div>
          <div className="flex justify-between">
            <span>
              {Math.round(progress.flown)} km{times.departure && `, ${formatDuration(now - times.departure)} ago`}
            </span>
            <span>
              {Math.round(progress.left)} km{times.arrival && !times.hasLanded && `, in ${formatDuration(times.arrival - now)}`}
            </span>
          </div>
        </>
      )}

      {leg && <p className="mt-2 italic">No flight plan. This is the usual route of {plane.callsign}.</p>}

      {plan && (planSummary || plan.route.trim()) && (
        <div className="mt-3">
          <h3 className="font-semibold text-foreground">Flight plan</h3>
          <p>{planSummary}</p>
          <p className="font-mono text-[11px] break-words">{plan.route}</p>
        </div>
      )}
    </div>
  );
}
