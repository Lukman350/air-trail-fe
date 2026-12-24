import { selectPlane } from '@/features/flight';
import { useCat021 } from '@/features/traffic';
import { nameOf } from '@/features/traffic/model/proximity';
import { t } from '@/shared/lib/i18n';
import { findHappenings } from '../model/happening';

const MAX_RANGE = 500_000;

/** Every aircraft in an emergency, close to another one, going around or holding, watched or not. A click selects it. */
export default function HappeningNow() {
  const aircrafts = useCat021((state) => state.aircrafts);
  const happenings = findHappenings(Object.values(aircrafts).map(({ current }) => current));

  return (
    <section className="grid gap-1">
      <h3 className="text-xs text-muted-foreground">{t('Happening now')}</h3>
      {happenings.length ? (
        <ul className="max-h-48 overflow-y-auto rounded border text-sm [scrollbar-width:thin]">
          {happenings.map(({ plane, other, text, isEmergency }) => (
            <li key={plane.icaoAddress + (other?.icaoAddress ?? '')}>
              <button type="button" className="flex w-full cursor-pointer justify-between gap-2 px-2 py-1 text-left hover:bg-muted" onClick={() => selectPlane(plane, MAX_RANGE)}>
                <span className="font-mono font-medium">{other ? `${nameOf(plane)} · ${nameOf(other)}` : nameOf(plane)}</span>
                <span className={isEmergency ? 'font-medium text-emergency' : 'text-muted-foreground'}>{text}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">{t('No holdings, go-arounds, close aircraft or emergencies')}</p>
      )}
      {happenings.some(({ other }) => other) && <p className="text-[11px] text-muted-foreground">{t('Distances are estimates from the received positions, which can be off')}</p>}
    </section>
  );
}
