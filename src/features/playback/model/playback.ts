/** [unixMs, longitude, latitude, flightLevel, speed, heading], as /playback sends them */
export type PlaybackPoint = [number, number, number, number, number, number];

export interface PlaybackTrack {
  icaoAddress: string;
  callsign: string;
  registration: string | null;
  aircraftType: string | null;
  points: PlaybackPoint[];
}

/** The backend stores a point at least once a minute, so a longer gap is missing data. */
const MAX_GAP = 2 * 60_000;
/** How long an aircraft stays at its last point before it is hidden. */
const HOLD = 60_000;

const lerp = (a: number, b: number, f: number) => a + (b - a) * f;

/** Where the aircraft was at `time`, or undefined when it was not seen then. Points are sorted by time. */
export function positionAt(points: PlaybackPoint[], time: number): PlaybackPoint | undefined {
  if (!points.length || time < points[0][0]) return;

  // The last point at or before time
  let low = 0;
  let high = points.length - 1;
  while (low < high) {
    const mid = (low + high + 1) >> 1;
    if (points[mid][0] <= time) low = mid;
    else high = mid - 1;
  }

  const a = points[low];
  const b = points[low + 1];

  if (!b || b[0] - a[0] > MAX_GAP) return time - a[0] <= HOLD ? a : undefined;

  const f = (time - a[0]) / (b[0] - a[0]);
  // The shorter way round, so 350° to 10° does not turn through south
  const turn = ((((b[5] - a[5]) % 360) + 540) % 360) - 180;

  return [time, lerp(a[1], b[1], f), lerp(a[2], b[2], f), lerp(a[3], b[3], f), lerp(a[4], b[4], f), (a[5] + turn * f + 360) % 360];
}

/** Adds newly loaded points to the tracks already loaded. */
export function mergeTracks(tracks: Map<string, PlaybackTrack>, loaded: PlaybackTrack[]) {
  for (const track of loaded) {
    const known = tracks.get(track.icaoAddress);
    if (!known) {
      tracks.set(track.icaoAddress, track);
      continue;
    }
    const last = known.points.at(-1)?.[0] ?? 0;
    known.points.push(...track.points.filter((point) => point[0] > last));
    known.callsign = track.callsign || known.callsign;
  }
}

/** A stored flight, as /flights finds them by callsign */
export interface FlightSummary {
  icaoAddress: string;
  callsign: string;
  registration: string | null;
  aircraftType: string | null;
  /** unix ms of the first and last point */
  from: number;
  to: number;
}

/** When a flight was, in local time */
export const formatFlight = ({ from, to }: FlightSummary) =>
  `${new Date(from).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} – ${new Date(to).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
