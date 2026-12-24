import { Plane, PlaneLanding, PlaneTakeoff, TowerControl, type LucideIcon } from 'lucide-react';
import type { Cat021 } from '@/features/traffic/model/cat021';
import type { FlightPhase } from '../model/flightPhase';
import { formatDuration, formatTimeZone, getDelay } from '../model/flightTimes';
import { CLOCK, formatTime, language, t } from '@/shared/lib/i18n';
import useFlightRoute from '../hooks/useFlightRoute';

const phaseIcons: Record<FlightPhase, LucideIcon> = {
  'On ground': TowerControl,
  'Take-off': PlaneTakeoff,
  Climbing: PlaneTakeoff,
  Cruise: Plane,
  Descending: PlaneLanding,
  Landing: PlaneLanding,
};

interface TimeRowProps {
  label: string;
  time?: number;
  timeZone?: string;
  /** Minutes late */
  delay?: number;
}

function TimeRow({ label, time, timeZone = 'UTC', delay }: TimeRowProps) {
  // Indonesian has no AM and PM
  const [clock, period] = !time ? ['—'] : language === 'id' ? [formatTime(time, { timeZone, ...CLOCK })] : new Date(time).toLocaleTimeString('en-US', { timeZone, hour: 'numeric', minute: '2-digit' }).split(/\s/);
  // Scheduled arrival does not include taxiing, so half an hour is normal
  const color = delay === undefined ? '' : delay >= 60 ? 'bg-red-600' : delay > 30 ? 'bg-amber-500' : 'bg-green-600';
  const delayText = delay === undefined ? '' : t(delay < 0 ? '{minutes} minutes before schedule' : '{minutes} minutes after schedule', { minutes: Math.abs(delay) });

  return (
    <div className="flex items-baseline justify-between bg-muted px-2 py-1.5">
      <span className="text-[11px] uppercase">{label}</span>
      <span className="text-base font-semibold text-foreground">
        {color && (
          <span className={`mr-1.5 inline-block size-2 rounded-full align-middle ${color}`} title={delayText}>
            <span className="sr-only">{delayText}</span>
          </span>
        )}
        {clock} <span className="text-[10px] font-normal text-muted-foreground">{period}</span>
      </span>
    </div>
  );
}

/** Where a flight comes from and goes to, its times and progress. The flight plan has its own tab. */
export default function FlightCard({ plane, phase }: { plane: Cat021; phase: FlightPhase }) {
  const { leg, origin, target, progress, times, now } = useFlightRoute(plane);
  const PhaseIcon = phaseIcons[phase];

  return (
    <div className="my-4 text-xs">
      <div className="relative grid grid-cols-2 gap-px">
        {[origin, target].map(({ code, city, name, timeZone }, index) => (
          <div key={index} className="bg-muted px-2 pt-1 pb-2 text-center">
            <h2 className="font-mono text-3xl font-semibold tracking-tight text-foreground">{code}</h2>
            <p className="font-semibold uppercase text-foreground">{city}</p>
            {name && name !== city && <p className="text-[11px]">{name}</p>}
            {timeZone && <p className="text-[11px]">{formatTimeZone(timeZone, now)}</p>}
          </div>
        ))}
        <div className="absolute left-1/2 top-1 flex size-9 -translate-x-1/2 items-center justify-center rounded-full bg-background text-signal">
          {/* The cruise icon points up and to the right */}
          <PhaseIcon aria-hidden className={phase === 'Cruise' ? 'size-5 rotate-45' : 'size-5'} />
        </div>
        <TimeRow label={t('Scheduled')} time={times.scheduledDeparture} timeZone={origin.timeZone} />
        <TimeRow label={t('Scheduled')} time={times.scheduledArrival} timeZone={target.timeZone} />
        <TimeRow label={t('Actual')} time={times.departure} timeZone={origin.timeZone} />
        <TimeRow
          label={times.hasLanded ? t('Actual') : t('Estimated')}
          time={times.arrival}
          timeZone={target.timeZone}
          delay={times.scheduledArrival && times.arrival ? getDelay(times.scheduledArrival, times.arrival) : undefined}
        />
      </div>

      {progress && (
        <>
          <div role="progressbar" aria-label={t('Flight progress')} aria-valuenow={progress.percent} className="relative mx-2.5 mt-4 mb-2.5 h-1 rounded-full bg-muted">
            <div className="h-full rounded-full bg-signal" style={{ width: `${progress.percent}%` }} />
            <Plane className="absolute top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rotate-45 fill-foreground text-foreground" style={{ left: `${progress.percent}%` }} />
          </div>
          <div className="flex justify-between">
            <span>
              {Math.round(progress.flown)} km{times.departure && `, ${t('{duration} ago', { duration: formatDuration(now - times.departure) })}`}
            </span>
            <span>
              {Math.round(progress.left)} km{times.arrival && !times.hasLanded && `, ${t('in {duration}', { duration: formatDuration(times.arrival - now) })}`}
            </span>
          </div>
        </>
      )}

      {leg && <p className="mt-2 italic">{t('No flight plan. This is the usual route of {callsign}.', { callsign: plane.callsign })}</p>}
    </div>
  );
}
