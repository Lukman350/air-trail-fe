import { useEffect, useState } from 'react';
import { Play } from 'lucide-react';
import { fetchAirportStats } from '../api';
import type { AirportStats } from '../model/airportStats';
import { replay } from '@/features/playback';
import { Skeleton } from '@/shared/ui/skeleton';

const CHART_HEIGHT = 64;
// Around the lowest point of a go-around: the last part of the approach, and the climb and turn after it
const REPLAY_BEFORE = 3 * 60_000;
const REPLAY_AFTER = 5 * 60_000;

const SERIES = [
  { key: 'arrivals', title: 'Arrivals', color: 'bg-arrival' },
  { key: 'departures', title: 'Departures', color: 'bg-signal' },
] as const;

/** Traffic per hour, runways, taxi times and go-arounds of an airport in the last 24 hours. */
export default function AirportStatistics({ code, timeZone, onReplay }: { code: string; timeZone?: string; onReplay: () => void }) {
  // undefined while loading, null when there are none
  const [stats, setStats] = useState<AirportStats | null>();
  const [hovered, setHovered] = useState<number>();

  useEffect(() => {
    let active = true;
    setStats(undefined);

    fetchAirportStats(code)
      .then((data) => active && setStats(data))
      .catch(() => active && setStats(null));

    return () => {
      active = false;
    };
  }, [code]);

  if (stats === undefined) return <Skeleton className="mt-3 h-40" />;
  if (stats === null) return <p className="py-4 text-sm text-muted-foreground">No statistics for this airport</p>;

  const { hours, runways, goArounds, taxiIn, taxiOut } = stats;
  const clock = (time: number) => new Date(time).toLocaleTimeString('en-GB', { timeZone, hour: '2-digit', minute: '2-digit' });
  const total = (key: 'arrivals' | 'departures') => hours.reduce((sum, hour) => sum + hour[key], 0);
  const busiest = Math.max(...hours.map((hour) => hour.arrivals + hour.departures));
  const hour = hovered === undefined ? undefined : hours[hovered];

  if (!busiest) return <p className="py-4 text-sm text-muted-foreground">No landings or take-offs received in the last 24 hours</p>;

  return (
    <div className="mt-3 max-h-64 overflow-y-auto text-sm [scrollbar-width:thin]">
      <p className="flex items-baseline justify-between gap-2 text-[11px] text-muted-foreground">
        <span className="whitespace-nowrap">{hour ? `${clock(hour.from)}–${clock(hour.from + 3_600_000)}` : 'Last 24 hours'}</span>
        <span className="flex gap-3 tabular-nums">
          {SERIES.map(({ key, title, color }) => (
            <span key={key} className="flex items-center gap-1">
              <span aria-hidden className={`size-2 rounded-[2px] ${color}`} />
              {title} <span className="text-foreground">{hour ? hour[key] : total(key)}</span>
            </span>
          ))}
        </span>
      </p>

      <div className="mt-2 flex items-end border-b border-line" style={{ height: CHART_HEIGHT }} onMouseLeave={() => setHovered(undefined)}>
        {hours.map((item, i) => (
          <div
            key={item.from}
            role="img"
            aria-label={`${clock(item.from)}: ${item.arrivals} arrivals, ${item.departures} departures`}
            className={`flex h-full flex-1 flex-col justify-end gap-px px-px ${hovered === i ? 'bg-muted' : ''}`}
            onMouseEnter={() => setHovered(i)}
            onClick={() => setHovered(i)}
          >
            {SERIES.map(
              ({ key, color }) =>
                item[key] > 0 && <div key={key} className={`${color} first:rounded-t-[2px]`} style={{ height: (item[key] / busiest) * (CHART_HEIGHT - 4) }} />,
            )}
          </div>
        ))}
      </div>
      <p className="mt-1 flex justify-between text-[11px] tabular-nums text-muted-foreground">
        <span>{clock(hours[0].from)}</span>
        <span>{clock(hours[12].from)}</span>
        <span>Now</span>
      </p>

      <table className="mt-3 w-full tabular-nums">
        <thead>
          <tr className="text-[11px] text-muted-foreground [&>th]:pb-1 [&>th]:font-normal">
            <th className="text-left">Runway</th>
            <th className="text-right">Arrivals</th>
            <th className="text-right">Departures</th>
          </tr>
        </thead>
        <tbody>
          {runways.map((runway) => (
            <tr key={runway.name}>
              <td>
                <span className="font-mono font-medium">{runway.name}</span>
                {runway.inUse && <span className="ml-2 text-[11px] text-muted-foreground">in use</span>}
              </td>
              <td className="text-right">{runway.arrivals}</td>
              <td className="text-right">{runway.departures}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {(taxiIn != null || taxiOut != null) && (
        <dl className="mt-3 grid grid-cols-2 gap-2">
          <div>
            <dt className="text-[11px] text-muted-foreground">Taxi to the stand</dt>
            <dd>{taxiIn == null ? '—' : `${taxiIn} min`}</dd>
          </div>
          <div>
            <dt className="text-[11px] text-muted-foreground">Taxi to take-off</dt>
            <dd>{taxiOut == null ? '—' : `${taxiOut} min`}</dd>
          </div>
        </dl>
      )}

      {goArounds.length > 0 && (
        <>
          <h3 className="mt-3 text-[11px] text-muted-foreground">Go-arounds</h3>
          <ul>
            {goArounds.map((item) => (
              <li key={item.icaoAddress + item.time}>
                <button
                  type="button"
                  title="Play it back"
                  className="flex w-full cursor-pointer items-center gap-2 rounded py-0.5 text-left tabular-nums outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                  onClick={() => {
                    replay({ ...item, callsign: item.callsign || item.icaoAddress }, item.time - REPLAY_BEFORE, item.time + REPLAY_AFTER);
                    onReplay();
                  }}
                >
                  <Play className="size-3 shrink-0 text-signal" aria-hidden />
                  <span className="flex-1 font-mono font-medium">{item.callsign || item.icaoAddress}</span>
                  <span className="text-muted-foreground">
                    runway {item.runway}, {clock(item.time)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
