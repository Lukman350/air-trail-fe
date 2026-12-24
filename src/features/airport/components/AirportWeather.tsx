import { useEffect, useState } from 'react';
import { ArrowDown } from 'lucide-react';
import { fetchMetar } from '../api';
import { describeWeather, visibilityKm, type Metar } from '../model/metar';
import { formatTime, t } from '@/shared/lib/i18n';
import { cn } from '@/shared/lib/cn';
import { Skeleton } from '@/shared/ui/skeleton';

// The colors pilots know these by
const CATEGORIES: Record<string, { className: string; title: string }> = {
  VFR: { className: 'bg-green-600/10 text-green-700', title: t('Visual flight rules') },
  MVFR: { className: 'bg-blue-600/10 text-blue-700', title: t('Marginal visual flight rules') },
  IFR: { className: 'bg-red-600/10 text-red-700', title: t('Instrument flight rules') },
  LIFR: { className: 'bg-fuchsia-600/10 text-fuchsia-700', title: t('Low instrument flight rules') },
};

/** The latest METAR of an airport: temperature, weather, wind, visibility and pressure. */
export default function AirportWeather({ code }: { code: string }) {
  // undefined while loading, null when the airport has no report
  const [metar, setMetar] = useState<Metar | null>();

  useEffect(() => {
    let active = true;
    setMetar(undefined);

    fetchMetar(code)
      .then((data) => active && setMetar(data))
      .catch(() => active && setMetar(null));

    return () => {
      active = false;
    };
  }, [code]);

  if (metar === undefined) return <Skeleton className="mt-4 h-[104px]" />;
  if (metar === null) return <p className="mt-4 text-xs text-muted-foreground">{t('No weather report from this airport')}</p>;

  const { temp, dewp, wdir, wspd, wgst, altim, fltCat, rawOb, obsTime } = metar;
  const category = fltCat ? CATEGORIES[fltCat] : undefined;
  const direction = typeof wdir === 'number' ? wdir : undefined;
  const speed = wgst ? `${wspd}G${wgst} kt` : `${wspd} kt`;
  const wind = wspd == null ? '—' : wspd === 0 ? t('Calm') : `${direction === undefined ? 'VRB' : `${direction}°`} ${speed}`;
  const visibility = visibilityKm(metar.visib);

  return (
    <div className="mt-4">
      <div className="flex items-center gap-3">
        {temp != null && (
          <span className="text-2xl font-medium leading-none tabular-nums" title={dewp == null ? undefined : t('Dew point {temperature}°C', { temperature: Math.round(dewp) })}>
            {Math.round(temp)}°C
          </span>
        )}
        <span className="min-w-0 flex-1 truncate text-sm">{describeWeather(metar)}</span>
        {category && (
          <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-medium', category.className)} title={category.title}>
            {fltCat}
          </span>
        )}
      </div>

      <dl className="mt-3 grid grid-cols-[1.4fr_1fr_1fr] gap-2 text-sm tabular-nums">
        <div>
          <dt className="text-[11px] text-muted-foreground">{t('Wind')}</dt>
          <dd className="flex items-center gap-1">
            {/* Points where the wind blows to */}
            {direction !== undefined && !!wspd && <ArrowDown aria-hidden className="size-3.5 shrink-0" style={{ transform: `rotate(${direction}deg)` }} />}
            {wind}
          </dd>
        </div>
        <div>
          <dt className="text-[11px] text-muted-foreground">{t('Visibility')}</dt>
          <dd>{visibility ? `${visibility} km` : '—'}</dd>
        </div>
        <div>
          <dt className="text-[11px] text-muted-foreground">QNH</dt>
          <dd>{altim ? `${Math.round(altim)} hPa` : '—'}</dd>
        </div>
      </dl>

      <p className="mt-2 break-words font-mono text-[11px] leading-snug text-muted-foreground" title={t('Observed {time}', { time: formatTime(obsTime * 1000, { dateStyle: 'medium', timeStyle: 'short' }) })}>
        {rawOb}
      </p>
    </div>
  );
}
