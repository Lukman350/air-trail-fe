import { TriangleAlert } from 'lucide-react';
import useCat021 from '../store';
import { selectPlane } from '@/features/flight';
import { getEmergency } from '../model/emergency';
import { findPairs, nameOf } from '../model/proximity';

const MAX_RANGE = 500_000;

/** Lists the aircraft that squawk an emergency or come close to another one, at the top of the map. */
export default function EmergencyAlert() {
  const aircrafts = useCat021((state) => state.aircrafts);
  const planes = Object.values(aircrafts).map(({ current }) => current);
  const emergencies = planes.filter((plane) => getEmergency(plane));
  const pairs = findPairs(planes);

  if (!emergencies.length && !pairs.length) return null;

  return (
    <div role="alert" className="absolute top-16 left-4 right-4 md:left-1/2 md:right-auto md:-translate-x-1/2 z-[1000] flex flex-col gap-1">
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
