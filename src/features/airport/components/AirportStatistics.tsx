import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Play } from 'lucide-react';
import { fetchAirportStats } from '../api';
import { addDays, dateAt, startOfDay, type AirportStats } from '../model/airportStats';
import { replay } from '@/features/playback';
import { CLOCK, formatTime, t } from '@/shared/lib/i18n';
import { Skeleton } from '@/shared/ui/skeleton';

const CHART_HEIGHT = 64;
// Around the lowest point of a go-around: the last part of the approach, and the climb and turn after it
const REPLAY_BEFORE = 3 * 60_000;
const REPLAY_AFTER = 5 * 60_000;
// How long the backend keeps positions
const KEPT_DAYS = 90;

const stepClass = 'cursor-pointer rounded p-1 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:cursor-default disabled:opacity-30';

const SERIES = [
  { key: 'arrivals', title: t('Arrivals'), color: 'bg-arrival' },
  { key: 'departures', title: t('Departures'), color: 'bg-signal' },
] as const;

interface Props {
  code: string;
  timeZone?: string;
  onReplay: () => void;
}

/** Statistics of an airport in the last 24 hours, or on a day there. */
export default function AirportStatistics(props: Props) {
  // Empty for the last 24 hours
  const [day, setDay] = useState('');
  const today = dateAt(Date.now(), props.timeZone);
  const first = addDays(today, -KEPT_DAYS);

  return (
    <>
      <div className="mt-3 flex items-center gap-1 text-sm">
        <button type="button" aria-label={t('Previous day')} className={stepClass} disabled={!!day && day <= first} onClick={() => setDay(addDays(day || today, -1))}>
          <ChevronLeft className="size-4" aria-hidden />
        </button>
        <input type="date" aria-label={t('Day')} className="h-7 rounded border bg-background px-1.5 text-xs tabular-nums" min={first} max={today} value={day} onChange={(e) => setDay(e.target.value)} />
        <button type="button" aria-label={t('Next day')} className={stepClass} disabled={!day} onClick={() => setDay(day < today ? addDays(day, 1) : '')}>
          <ChevronRight className="size-4" aria-hidden />
        </button>
        {day && (
          <button type="button" className="ml-auto cursor-pointer rounded px-1 text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring" onClick={() => setDay('')}>
            {t('Last 24 hours')}
          </button>
        )}
      </div>
      {/* A year that is still being typed */}
      {day && (day < first || day > today) ? <p className="py-4 text-sm text-muted-foreground">{t('Only the last {days} days are kept', { days: KEPT_DAYS })}</p> : <Statistics {...props} day={day} />}
    </>
  );
}

/** Traffic per hour, runways, taxi times and go-arounds. */
function Statistics({ code, timeZone, day, onReplay }: Props & { day: string }) {
  // undefined while loading, null when there are none
  const [stats, setStats] = useState<AirportStats | null>();
  const [hovered, setHovered] = useState<number>();

  useEffect(() => {
    let active = true;
    setStats(undefined);

    setHovered(undefined);
    fetchAirportStats(code, day ? startOfDay(day, timeZone) : undefined)
      .then((data) => active && setStats(data))
      .catch(() => active && setStats(null));

    return () => {
      active = false;
    };
  }, [code, day, timeZone]);

  if (stats === undefined) return <Skeleton className="mt-3 h-40" />;
  if (stats === null) return <p className="py-4 text-sm text-muted-foreground">{t('No statistics for this airport')}</p>;

  const { hours, runways, goArounds, taxiIn, taxiOut } = stats;
  const clock = (time: number) => formatTime(time, { timeZone, ...CLOCK });
  const total = (key: 'arrivals' | 'departures') => hours.reduce((sum, hour) => sum + hour[key], 0);
  const busiest = Math.max(...hours.map((hour) => hour.arrivals + hour.departures));
  const hour = hovered === undefined ? undefined : hours[hovered];

  if (!busiest) return <p className="py-4 text-sm text-muted-foreground">{day ? t('No landings or take-offs received on this day') : t('No landings or take-offs received in the last 24 hours')}</p>;

  return (
    <div className="mt-3 max-h-64 overflow-y-auto text-sm [scrollbar-width:thin]">
      <p className="flex items-baseline justify-between gap-2 text-[11px] text-muted-foreground">
        <span className="whitespace-nowrap">{hour ? `${clock(hour.from)}–${clock(hour.from + 3_600_000)}` : day ? t('Whole day') : t('Last 24 hours')}</span>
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
            aria-label={`${clock(item.from)}: ${t('{count} arrivals', { count: item.arrivals })}, ${t('{count} departures', { count: item.departures })}`}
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
        <span>{day ? '24:00' : t('Now')}</span>
      </p>

      <table className="mt-3 w-full tabular-nums">
        <thead>
          <tr className="text-[11px] text-muted-foreground [&>th]:pb-1 [&>th]:font-normal">
            <th className="text-left">{t('Runway')}</th>
            <th className="text-right">{t('Arrivals')}</th>
            <th className="text-right">{t('Departures')}</th>
          </tr>
        </thead>
        <tbody>
          {runways.map((runway) => (
            <tr key={runway.name}>
              <td>
                <span className="font-mono font-medium">{runway.name}</span>
                {runway.inUse && <span className="ml-2 text-[11px] text-muted-foreground">{t('in use')}</span>}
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
            <dt className="text-[11px] text-muted-foreground">{t('Taxi to the stand')}</dt>
            <dd>{taxiIn == null ? '—' : t('{minutes} min', { minutes: taxiIn })}</dd>
          </div>
          <div>
            <dt className="text-[11px] text-muted-foreground">{t('Taxi to take-off')}</dt>
            <dd>{taxiOut == null ? '—' : t('{minutes} min', { minutes: taxiOut })}</dd>
          </div>
        </dl>
      )}

      {goArounds.length > 0 && (
        <>
          <h3 className="mt-3 text-[11px] text-muted-foreground">{t('Go-arounds')}</h3>
          <ul>
            {goArounds.map((item) => (
              <li key={item.icaoAddress + item.time}>
                <button
                  type="button"
                  title={t('Play it back')}
                  className="flex w-full cursor-pointer items-center gap-2 rounded py-0.5 text-left tabular-nums outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                  onClick={() => {
                    replay({ ...item, callsign: item.callsign || item.icaoAddress }, item.time - REPLAY_BEFORE, item.time + REPLAY_AFTER);
                    onReplay();
                  }}
                >
                  <Play className="size-3 shrink-0 text-signal" aria-hidden />
                  <span className="flex-1 font-mono font-medium">{item.callsign || item.icaoAddress}</span>
                  <span className="text-muted-foreground">{t('runway {runway}, {time}', { runway: item.runway, time: clock(item.time) })}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
