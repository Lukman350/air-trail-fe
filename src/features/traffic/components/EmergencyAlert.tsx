import { TriangleAlert, WifiOff } from 'lucide-react';
import { getStreamTimes } from '../socket';
import useCat021 from '../store';
import useStreamStatus from '../useStreamStatus';
import { selectPlane } from '@/features/flight';
import { getEmergency } from '../model/emergency';
import { findPairs, nameOf } from '../model/proximity';
import type { StreamStatus } from '../model/streamStatus';

const MAX_RANGE = 500_000;

/** Says since when the map is not live. */
function describeStream(status: StreamStatus) {
  const times = getStreamTimes();

  if (!times) return null;
  if (status === 'delayed') return 'Live data is delayed';
  if (status !== 'lost') return null;

  return times.messageAt
    ? `No live data since ${new Date(times.messageAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`
    : 'Live data is not available, trying again';
}

/** At the top of the map: when it is not live, and the aircraft that squawk an emergency or come close to another one. */
export default function EmergencyAlert() {
  const aircrafts = useCat021((state) => state.aircrafts);
  const planes = Object.values(aircrafts).map(({ current }) => current);
  const emergencies = planes.filter((plane) => getEmergency(plane));
  const pairs = findPairs(planes);
  const notice = describeStream(useStreamStatus());

  if (!notice && !emergencies.length && !pairs.length) return null;

  return (
    <div role="alert" className="absolute top-16 left-4 right-4 md:left-1/2 md:right-auto md:-translate-x-1/2 z-[1000] flex flex-col gap-1">
      {notice && (
        <p className="flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-sm font-medium text-white shadow-lg">
          <WifiOff className="size-4 shrink-0" aria-hidden />
          {notice}
        </p>
      )}
      {emergencies.map((plane) => (
        <button
          key={plane.icaoAddress}
          type="button"
          className="flex items-center gap-2 rounded-full bg-emergency px-4 py-2 text-sm font-medium text-white shadow-lg cursor-pointer hover:bg-emergency/90"
          onClick={() => selectPlane(plane, MAX_RANGE)}
        >
          <TriangleAlert className="size-4 shrink-0" aria-hidden />
          {nameOf(plane)} squawks {plane.mode3A}: {getEmergency(plane)}
        </button>
      ))}
      {/* Without the distance, which changes all the time and would be read aloud again */}
      {pairs.map(({ plane, other, near }) => (
        <button
          key={plane.icaoAddress + other.icaoAddress}
          type="button"
          className="flex items-center gap-2 rounded-full border border-signal bg-white px-4 py-2 text-sm font-medium shadow-lg cursor-pointer hover:bg-muted"
          onClick={() => selectPlane(plane, MAX_RANGE)}
        >
          <TriangleAlert className="size-4 shrink-0 text-signal" aria-hidden />
          {nameOf(plane)} and {nameOf(other)} are {near.seconds ? 'getting close' : 'close together'}
        </button>
      ))}
    </div>
  );
}
