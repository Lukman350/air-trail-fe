import { useEffect, useState } from 'react';
import { useDock } from '@/shared/lib/dock';
import { fetchAircraftFlights } from '../api';
import { formatFlight, type FlightSummary } from '../model/playback';
import { t } from '@/shared/lib/i18n';
import usePlayback from '../store';

/** The stored flights of an aircraft; a click puts one in the Playback panel. Give it the address as key. */
export default function FlightHistory({ icaoAddress, onChoose }: { icaoAddress: string; onChoose?: () => void }) {
  // undefined while loading, null when it failed
  const [flights, setFlights] = useState<FlightSummary[] | null>();

  useEffect(() => {
    let current = true;
    fetchAircraftFlights(icaoAddress)
      .then((data) => current && setFlights(data))
      .catch(() => current && setFlights(null));
    return () => {
      current = false;
    };
  }, [icaoAddress]);

  const open = (flight: FlightSummary) => {
    const { setQuery, choose } = usePlayback.getState();
    setQuery(flight.callsign || icaoAddress);
    choose({ ...flight, callsign: flight.callsign || icaoAddress });
    useDock.getState().show('playback');
    onChoose?.();
  };

  return (
    <section className="mt-4 grid gap-1">
      <h3 className="text-xs text-muted-foreground">{t('Flights of the last 90 days')}</h3>
      {flights === undefined && <p className="text-sm text-muted-foreground">{t('Loading…')}</p>}
      {flights === null && <p className="text-sm text-red-600">{t('Could not load the flights')}</p>}
      {flights?.length === 0 && <p className="text-sm text-muted-foreground">{t('None stored')}</p>}
      {!!flights?.length && (
        <ul className="max-h-64 overflow-y-auto rounded border text-sm [scrollbar-width:thin]">
          {flights.map((flight) => (
            <li key={flight.from}>
              <button type="button" className="flex w-full cursor-pointer justify-between gap-2 px-2 py-1 text-left hover:bg-muted" onClick={() => open(flight)}>
                <span className="font-mono font-medium">{flight.callsign || 'N/A'}</span>
                <span className="text-muted-foreground">{formatFlight(flight)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
