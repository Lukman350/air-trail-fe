import type { AftnResponse } from './aftn';
import type { PathPoint } from './path';
import type { Cat021 } from '@/features/traffic/model/cat021';
import type { FlightProgress } from './flightProgress';
import { getLostTime } from '@/features/traffic/model/estimate';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

const parseTime = (time?: string) => (time && Date.parse(time)) || undefined;

export interface FlightTimes {
  scheduledDeparture?: number;
  departure?: number;
  scheduledArrival?: number;
  /** Expected, or real when hasLanded */
  arrival?: number;
  hasLanded: boolean;
}

/** Tested on 470 landings: the median is right, and 80% are between 8 minutes early and 5 minutes late. */
function getTimeLeft({ speed, flightLevel }: Cat021, { flown, left }: FlightProgress) {
  // Knots. While climbing and descending the speed says little.
  const cruiseSpeed = flightLevel >= 250 && speed > 250 ? speed : 440;
  const approach = Math.min(left / 100, 1) * 12 * MINUTE;
  const climb = Math.max(1 - flown / 200, 0) * 5 * MINUTE;

  return (left / (cruiseSpeed * 1.852)) * HOUR + approach + climb;
}

/** When the plane's data is from: the playback time in playback, the last report of a lost aircraft, otherwise now. */
export const timeOf = (plane: Cat021) => (plane.asterixType === 'History' ? new Date(plane.updateTimestamp).getTime() : Date.now() - (getLostTime(plane) ?? 0));

/** Whether a plan is of a later flight with the same callsign: QFA1 lands in Singapore while QFA1 to London is planned. */
export const isNextFlight = ({ actual_departure_utc, schedule_departure_utc }: AftnResponse, plane: Cat021 | undefined, now = Date.now()) =>
  !actual_departure_utc && !plane?.onGround && (plane?.speed ?? 0) > 50 && (parseTime(schedule_departure_utc) ?? 0) > now + HOUR;

/** Aftn must be the plan of this flight. All times are in ms. */
export function getFlightTimes(plane: Cat021, path: PathPoint[], aftn: AftnResponse | null, progress?: FlightProgress, now = Date.now()): FlightTimes {
  let scheduledDeparture = parseTime(aftn?.schedule_departure_utc);
  let departure = parseTime(aftn?.actual_departure_utc);

  // A departure message without a flight plan: upstream then gives the takeoff time as the schedule
  if (aftn?.message_type === 'DEP' && !departure) {
    departure = scheduledDeparture;
    scheduledDeparture = undefined;
  }

  // Of an earlier or a later day
  if (departure && (departure > now + 5 * MINUTE || departure < now - 20 * HOUR)) departure = undefined;

  const isNear = (distance?: number) => distance !== undefined && distance < 15;
  const hasLanded = !!plane.onGround && isNear(progress?.left);
  const isWaiting = !!plane.onGround && isNear(progress?.flown);

  if (isWaiting) {
    departure = undefined;
  } else if (!departure) {
    const firstInAir = path.findIndex((point) => point[2] >= 10);

    // An unknown altitude is stored as 0, so the first one in the air must be low too
    if (firstInAir > 0 && path[firstInAir][2] < 60) departure = path[firstInAir - 1][3];
  }

  let arrival: number | undefined;

  // The first point on the ground after the last one in the air
  if (hasLanded) arrival = path[path.length - [...path].reverse().findIndex((point) => point[2] >= 5)]?.[3];
  else if (progress && !plane.onGround) arrival = now + getTimeLeft(plane, progress);

  return { scheduledDeparture, departure, scheduledArrival: parseTime(aftn?.schedule_destination_utc), arrival, hasLanded };
}

/** Minutes after schedule. The plan can be of another day, so this is between -12 and 12 hours. */
export const getDelay = (scheduled: number, actual: number) => Math.round(((((actual - scheduled) % (24 * HOUR)) + 36 * HOUR) % (24 * HOUR)) / MINUTE) - 12 * 60;

/** 76 minutes is 01:16 */
export function formatDuration(ms: number) {
  const minutes = Math.max(Math.round(ms / MINUTE), 0);

  return [Math.floor(minutes / 60), minutes % 60].map((part) => String(part).padStart(2, '0')).join(':');
}

/** WIB (UTC +07:00) */
export function formatTimeZone(timeZone: string, now = Date.now()) {
  const getName = (locale: string, timeZoneName: 'short' | 'longOffset') =>
    new Intl.DateTimeFormat(locale, { timeZone, timeZoneName }).formatToParts(now).find(({ type }) => type === 'timeZoneName')?.value ?? '';
  const offset = getName('en-US', 'longOffset').replace('GMT', 'UTC ').trim();
  // Only Indonesian knows WIB, WITA and WIT
  const name = getName('id-ID', 'short');

  return name.startsWith('WI') ? `${name} (${offset})` : offset;
}

/** Cruise altitude, speed and flight time of a flight plan: FL350, 460 kt, 02:10 */
export function formatPlan({ altitude, speed, duration }: Pick<AftnResponse, 'altitude' | 'speed' | 'duration'>) {
  // Upstream sometimes cuts off the last digit: N046 is 460 knots
  const knots = speed.match(/^N(\d{3,4})/)?.[1].padEnd(4, '0');

  // S1010 is 10,100 metres
  const level = altitude.replace(/^F(?=\d)/, 'FL').replace(/^S0?(\d+)$/, '$10 m');

  return [level, knots && `${Number(knots)} kt`, duration.replace(/^(\d\d)(\d\d)$/, '$1:$2')].filter(Boolean).join(', ');
}
