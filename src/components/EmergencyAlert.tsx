import { TriangleAlert } from 'lucide-react';
import useCat021 from '@/services/useCat021';
import { selectPlane } from '@/services/selectPlane';
import { getEmergency } from '@/utils/emergency';

const MAX_RANGE = 500_000;

/** Lists the aircraft that squawk an emergency, at the top of the map. */
export default function EmergencyAlert() {
  const aircrafts = useCat021((state) => state.aircrafts);
  const emergencies = Object.values(aircrafts)
    .map(({ current }) => current)
    .filter((plane) => getEmergency(plane));

  if (!emergencies.length) return null;

  return (
    <div role="alert" className="absolute top-16 left-4 right-4 md:top-4 md:left-1/2 md:right-auto md:-translate-x-1/2 z-[1000] flex flex-col gap-1">
      {emergencies.map((plane) => (
        <button
          key={plane.icaoAddress}
          type="button"
          className="flex items-center gap-2 rounded bg-orange-500 px-3 py-2 text-sm font-medium text-white shadow-lg cursor-pointer hover:bg-orange-600"
          onClick={() => selectPlane(plane, MAX_RANGE)}
        >
          <TriangleAlert className="size-4 shrink-0" aria-hidden />
          {plane.callsign?.trim() || plane.registration || plane.icaoAddress} squawks {plane.mode3A}: {getEmergency(plane)}
        </button>
      ))}
    </div>
  );
}
