import { selectPlane } from '@/features/flight';
import { useCat021 } from '@/features/traffic';
import { findHappenings } from '../model/happening';

const MAX_RANGE = 500_000;

/** Every aircraft in an emergency, going around or holding, watched or not. A click selects it. */
export default function HappeningNow() {
  const aircrafts = useCat021((state) => state.aircrafts);
  const happenings = findHappenings(Object.values(aircrafts).map(({ current }) => current));

  return (
    <section className="grid gap-1">
      <h3 className="text-xs text-muted-foreground">Happening now</h3>
      {happenings.length ? (
        <ul className="max-h-48 overflow-y-auto rounded border text-sm [scrollbar-width:thin]">
          {happenings.map(({ plane, text, isEmergency }) => (
            <li key={plane.icaoAddress}>
              <button type="button" className="flex w-full cursor-pointer justify-between gap-2 px-2 py-1 text-left hover:bg-muted" onClick={() => selectPlane(plane, MAX_RANGE)}>
                <span className="font-mono font-medium">{plane.callsign?.trim() || plane.registration || plane.icaoAddress}</span>
                <span className={isEmergency ? 'font-medium text-emergency' : 'text-muted-foreground'}>{text}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">No holdings, go-arounds or emergencies</p>
      )}
    </section>
  );
}
