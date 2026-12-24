import usePlayback from '../store';
import { formatFlight } from '../model/playback';
import { Search } from 'lucide-react';
import { t } from '@/shared/lib/i18n';
import { useDock } from '@/shared/lib/dock';
import { Button } from '@/shared/ui/button';
import { Label } from '@/shared/ui/label';

const fieldClass = 'h-9 w-full rounded border bg-background px-2 text-sm';

/** The value a datetime-local input takes, in local time, to the second. */
const toInput = (time: number) => new Date(time - new Date(time).getTimezoneOffset() * 60_000).toISOString().slice(0, 19);
/** A cleared or half-typed input gives no time. */
const fromInput = (value: string) => new Date(value).getTime();

export default function PlaybackPanel() {
  const { from, to, only, query, flights, searching, start, setRange, setQuery, search, choose } = usePlayback();
  const now = toInput(Date.now());

  return (
    <div className="grid gap-3">
      <form
        className="grid gap-1"
        onSubmit={(e) => {
          e.preventDefault();
          search();
        }}
      >
        <Label htmlFor="playback-flight">{t('Flight number')}</Label>
        <div className="flex gap-2">
          <input id="playback-flight" className={fieldClass} placeholder={t('GIA408, or empty for all aircraft')} value={query} onChange={(e) => setQuery(e.target.value)} />
          <Button type="submit" size="sm" variant="outline" aria-label={t('Search flights')} disabled={searching}>
            <Search className="size-4" />
          </Button>
        </div>
        {flights === null && <p className="text-sm text-red-600">{t('Search failed')}</p>}
        {flights?.length === 0 && <p className="text-sm text-muted-foreground">{t('No flights in the last 7 days. Use the ICAO callsign, such as GIA408.')}</p>}
        {!!flights?.length && (
          <ul className="max-h-36 overflow-y-auto rounded border text-sm [scrollbar-width:thin]">
            {flights.map((flight) => {
              const chosen = only?.icao === flight.icaoAddress && from === flight.from;
              return (
                <li key={flight.icaoAddress + flight.from}>
                  <button type="button" aria-pressed={chosen} className={`w-full px-2 py-1 text-left hover:bg-muted ${chosen ? 'bg-muted font-semibold' : ''}`} onClick={() => choose(flight)}>
                    {formatFlight(flight)} <span className="text-muted-foreground">{[flight.registration, flight.aircraftType].filter(Boolean).join(' · ')}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </form>

      {/* One above the other: two date-times with seconds do not fit side by side */}
      <div className="grid gap-2">
        <div className="grid gap-1">
          <Label htmlFor="playback-from">{t('From')}</Label>
          <input
            id="playback-from"
            type="datetime-local"
            step="1"
            className={fieldClass}
            value={toInput(from)}
            max={now}
            onChange={(e) => fromInput(e.target.value) && setRange(fromInput(e.target.value), to)}
          />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="playback-to">{t('To')}</Label>
          <input
            id="playback-to"
            type="datetime-local"
            step="1"
            className={fieldClass}
            value={toInput(to)}
            max={now}
            onChange={(e) => fromInput(e.target.value) && setRange(from, fromInput(e.target.value))}
          />
        </div>
      </div>

      <Button
        size="sm"
        disabled={!(from < to && from < Date.now())}
        onClick={() => {
          start(from, to, only?.icao);
          // The time bar in the dock takes over
          useDock.getState().close();
        }}
      >
        {t('Play')}
      </Button>
    </div>
  );
}
