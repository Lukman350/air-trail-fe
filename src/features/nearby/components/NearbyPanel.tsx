import { selectPlane } from '@/features/flight';
import { useCat021 } from '@/features/traffic';
import { nameOf } from '@/features/traffic/model/proximity';
import { formatNumber, t } from '@/shared/lib/i18n';
import { Button } from '@/shared/ui/button';
import { describeWhere, findNearby, MAX_DISTANCE } from '../model/nearby';
import useNearby from '../store';

const MAX_RANGE = 150_000;

/** The aircraft around the visitor, the nearest first. A click selects one. */
export default function NearbyPanel() {
  const { position, error, locate } = useNearby();
  const aircrafts = useCat021((state) => state.aircrafts);

  if (error) {
    return (
      <div className="grid gap-3 text-sm" role="alert">
        <p>{error}</p>
        <Button variant="outline" size="sm" className="w-fit cursor-pointer" onClick={locate}>
          {t('Try again')}
        </Button>
      </div>
    );
  }

  if (!position) return <p className="text-sm text-muted-foreground">{t('Finding your location. Your browser may ask for permission.')}</p>;

  const nearby = findNearby(
    Object.values(aircrafts).map(({ current }) => current),
    position
  );

  return (
    <div className="grid gap-2">
      {nearby.length ? (
        <ul className="rounded border text-sm">
          {nearby.map(({ plane }) => (
            <li key={plane.icaoAddress}>
              <button type="button" className="flex w-full cursor-pointer items-center justify-between gap-2 px-2 py-1.5 text-left hover:bg-muted" onClick={() => selectPlane(plane, MAX_RANGE)}>
                <span className="grid">
                  <span className="font-mono font-medium">{nameOf(plane)}</span>
                  <span className="text-xs text-muted-foreground">{[plane.aircraftType, plane.registration].filter(Boolean).join(' · ')}</span>
                </span>
                <span className="grid text-right font-mono">
                  <span>{describeWhere(position, plane)}</span>
                  {plane.flightLevel != null && <span className="text-xs text-muted-foreground">{formatNumber(plane.flightLevel * 100)} ft</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">{t('No aircraft in the air within {distance} km of you', { distance: MAX_DISTANCE })}</p>
      )}
      <p className="text-[11px] text-muted-foreground">{t('Air Trail does not send your location to its server.')}</p>
    </div>
  );
}
