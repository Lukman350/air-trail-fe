import { useEffect, useState } from 'react';
import { SearchIcon } from 'lucide-react';
import { useCat021 } from '@/features/traffic';
import type { Cat021 } from '@/features/traffic/model/cat021';
import { selectPlane } from '@/features/flight';
import { findFlight, searchPlanes } from '@/features/filter/model/planeFilter';
import { t } from '@/shared/lib/i18n';

const MAX_RESULTS = 8;
const MAX_RANGE = 500_000;
const MAX_GROUND_RANGE = 5_000;

export default function Search() {
  const aircrafts = useCat021((state) => state.aircrafts);
  // A link like ?flight=GIA564 starts as a search, and opens as soon as the plane is there
  const [linkedFlight, setLinkedFlight] = useState(() => new URLSearchParams(window.location.search).get('flight'));
  const [query, setQuery] = useState(linkedFlight ?? '');

  const planes = Object.values(aircrafts).map(({ current }) => current);
  const results = searchPlanes(planes, query).slice(0, MAX_RESULTS);
  const linkedPlane = linkedFlight ? findFlight(planes, linkedFlight) : undefined;

  const changeQuery = (value: string) => {
    setLinkedFlight(null);
    setQuery(value);
  };

  const select = (plane: Cat021) => {
    changeQuery('');
    selectPlane(plane, plane.onGround ? MAX_GROUND_RANGE : MAX_RANGE);
  };

  useEffect(() => {
    if (linkedPlane) select(linkedPlane);
  });

  return (
    <div className={`absolute left-1/2 top-4 z-[1000] w-80 max-w-[calc(100vw-2rem)] -translate-x-1/2 border border-line bg-white shadow-lg ${query.trim() ? 'rounded-2xl' : 'rounded-full'}`}>
      <form
        className="flex items-center gap-2 px-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (results[0]) select(results[0]);
        }}
      >
        <SearchIcon className="size-4 shrink-0 text-muted-foreground" />
        <input
          type="search"
          aria-label={t('Search aircraft')}
          placeholder={t('Callsign, registration or type')}
          className="h-10 w-full bg-transparent text-sm outline-none"
          value={query}
          onChange={(event) => changeQuery(event.target.value)}
        />
      </form>
      {query.trim() && planes.length > 0 && (
        <ul className="border-t border-line py-1 text-sm">
          {results.map((plane) => (
            <li key={plane.icaoAddress}>
              <button type="button" className="flex w-full cursor-pointer justify-between px-3 py-1.5 hover:bg-accent focus-visible:bg-accent" onClick={() => select(plane)}>
                <span className="font-mono font-medium">{plane.callsign?.trim() || 'N/A'}</span>
                <span className="text-muted-foreground">{plane.vehicle ? t('Vehicle') : [plane.registration, plane.aircraftType].filter(Boolean).join(' · ')}</span>
              </button>
            </li>
          ))}
          {!results.length && <li className="px-3 py-1.5 text-muted-foreground">{t('No live aircraft found')}</li>}
        </ul>
      )}
    </div>
  );
}
