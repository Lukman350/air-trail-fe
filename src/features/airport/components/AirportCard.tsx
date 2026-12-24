import useAirport from '../store/airports';
import type { Airport } from '../model/airport';
import { CLOCK, formatTime, t } from '@/shared/lib/i18n';
import AirportBoard from './AirportBoard';
import AirportWeather from './AirportWeather';

// The data mixes SOEKARNO-HATTA and Kuala Lumpur
const titleCase = (text: string) => text.toLowerCase().replace(/(^|[\s-])\p{L}/gu, (letter) => letter.toUpperCase());

/** An airport's codes, name and local time, with the aircraft flying to and from it. */
export default function AirportCard({ airport, onReplay }: { airport: Airport; onReplay: () => void }) {
  const worldAirports = useAirport((state) => state.worldAirports);
  const [, , iata, city, timeZone] = worldAirports?.[airport.code] ?? [];
  const localTime = timeZone && formatTime(Date.now(), { timeZone, ...CLOCK });
  const today = [
    airport.total_day_arrivals && t('{count} arrivals', { count: airport.total_day_arrivals }),
    airport.total_day_departures && t('{count} departures', { count: airport.total_day_departures }),
  ]
    .filter(Boolean)
    .join(t(' and '));

  return (
    <div className="w-72 max-w-[100vw] rounded-md border border-line bg-white p-4 text-card-foreground shadow-lg">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="flex items-baseline gap-2">
          <span className="font-mono text-3xl font-semibold leading-none tracking-tight">{iata || airport.code}</span>
          {iata && <span className="font-mono text-xs text-muted-foreground">{airport.code}</span>}
        </h2>
        {localTime && (
          <span className="text-sm tabular-nums text-muted-foreground" title={t('Local time ({timeZone})', { timeZone })}>
            {localTime}
          </span>
        )}
      </div>
      <p className="mt-2 truncate text-sm font-medium">{titleCase(airport.name)}</p>
      {city && !airport.name.toLowerCase().includes(city.toLowerCase()) && <p className="truncate text-xs text-muted-foreground">{titleCase(city)}</p>}
      {today && <p className="mt-1 text-xs text-muted-foreground">{t('{traffic} today', { traffic: today })}</p>}

      <AirportWeather code={airport.code} />
      <AirportBoard airport={airport} onReplay={onReplay} />
    </div>
  );
}
