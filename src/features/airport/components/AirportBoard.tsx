import useAirport from '../store/airports';
import type { Airport } from '../model/airport';
import { useCat021 } from '@/features/traffic';
import useRoutes from '../store/routes';
import AirportStatistics from './AirportStatistics';
import { selectPlane } from '@/features/flight';
import { airportTraffic, type Traffic } from '../model/airportTraffic';
import type { LatLon } from '@/features/flight/model/flightProgress';
import { formatDuration } from '@/features/flight/model/flightTimes';
import { useEffect, useState } from 'react';
import { t } from '@/shared/lib/i18n';
import { cn } from '@/shared/lib/cn';

const MAX_RANGE = 500_000;
const MAX_GROUND_RANGE = 5_000;

const TABS = { arrivals: t('Arrivals'), departures: t('Departures') } as const;

const status = ({ plane, distance, timeLeft }: Traffic, tab: keyof typeof TABS) =>
  tab === 'arrivals' ? (timeLeft === undefined ? t('Landed') : t('in {duration}', { duration: formatDuration(timeLeft) })) : plane.onGround ? t('On ground') : `${Math.round(distance)} km`;

/** The aircraft on the map flying to and from an airport, and its statistics. */
export default function AirportBoard({ airport, onReplay }: { airport: Airport; onReplay: () => void }) {
  const aircrafts = useCat021((state) => state.aircrafts);
  const routes = useRoutes((state) => state.routes);
  const { worldAirports, fetchWorldAirports } = useAirport();
  const [tab, setTab] = useState<keyof typeof TABS | 'statistics'>('arrivals');

  const planes = Object.values(aircrafts).map(({ current }) => current);
  // As text, so routes are only asked for when a callsign is new
  const callsigns = [...new Set(planes.map((plane) => plane.callsign?.trim()).filter(Boolean))].sort().join(',');

  useEffect(() => {
    if (!worldAirports) fetchWorldAirports().catch((err) => console.warn('Failed to fetch airports', err));
  }, [worldAirports, fetchWorldAirports]);

  useEffect(() => {
    if (callsigns) useRoutes.getState().fetchRoutes(callsigns.split(','));
  }, [callsigns]);

  const getPosition = (code: string): LatLon | undefined => {
    const known = worldAirports?.[code];
    return known && [known[0], known[1]];
  };
  const traffic = airportTraffic(airport.code, planes, routes, getPosition);
  const tabs = [...Object.entries(TABS).map(([key, title]) => ({ key: key as keyof typeof TABS, title, count: traffic[key as keyof typeof TABS].length })), { key: 'statistics' as const, title: t('Statistics'), count: undefined }];

  return (
    <div className="mt-4">
      <div className="flex gap-4 border-b border-line" role="tablist">
        {tabs.map(({ key, title, count }) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={cn(
              '-mb-px cursor-pointer rounded-t-sm border-b-2 pb-2 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
              tab === key ? 'border-signal font-medium text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            {title} {count !== undefined && <span className="tabular-nums text-muted-foreground">{count}</span>}
          </button>
        ))}
      </div>

      {tab === 'statistics' ? (
        <AirportStatistics code={airport.code} timeZone={worldAirports?.[airport.code]?.[4]} onReplay={onReplay} />
      ) : traffic[tab].length ? (
        <ul className="-mx-2 mt-1.5 max-h-48 overflow-y-auto [scrollbar-width:thin]">
          {traffic[tab].map((item) => {
            const [, , iata, city] = worldAirports?.[item.airport] ?? [];
            // Landed or not yet departed
            const waiting = tab === 'arrivals' ? item.timeLeft === undefined : item.plane.onGround;

            return (
              <li key={item.plane.icaoAddress}>
                <button
                  type="button"
                  className="grid w-full cursor-pointer grid-cols-[4.75rem_1fr_auto] items-baseline gap-2 rounded-md px-2 py-1.5 text-left text-sm outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
                  onClick={() => selectPlane(item.plane, item.plane.onGround ? MAX_GROUND_RANGE : MAX_RANGE)}
                >
                  <span className="truncate font-mono font-medium">{item.plane.callsign.trim()}</span>
                  <span className="truncate text-muted-foreground" title={city}>
                    {iata || item.airport}
                  </span>
                  <span className={cn('tabular-nums', waiting && 'text-muted-foreground')}>{status(item, tab)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="py-4 text-sm text-muted-foreground">{tab === 'arrivals' ? t('No arrivals on the map right now') : t('No departures on the map right now')}</p>
      )}
      <p className="mt-2 text-[11px] text-muted-foreground">{tab === 'statistics' ? t('Only what was received, so some are missing') : t('Usual routes, not flight plans')}</p>
    </div>
  );
}
