import { CLOCK, formatTime, t } from '@/shared/lib/i18n';
import { describeSigmet, type Sigmet } from '../model/sigmet';

const clock = (time: number) => formatTime(time, CLOCK);

/** A weather warning in words: what, how high, where it moves and until when, with the original text. */
export default function SigmetCard({ sigmet }: { sigmet: Sigmet }) {
  const { title, detail, heights, movement, change, region } = describeSigmet(sigmet);
  const rows = [
    [t('Height'), heights],
    [t('Valid'), `${clock(sigmet.validFrom)}–${clock(sigmet.validTo)}`],
    [t('Movement'), movement],
    ...(change ? [[t('Strength'), change]] : []),
  ];

  return (
    <div className="w-72 max-w-[100vw] rounded-md border border-line bg-white p-4 text-card-foreground shadow-lg">
      <h2 className="text-lg font-semibold leading-tight">{title}</h2>
      <p className="mt-0.5 text-sm text-muted-foreground">{[detail, region].filter(Boolean).join(' · ')}</p>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3">
        {rows.map(([label, value]) => (
          <div key={label} className="grid gap-0.5">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="text-[13px] tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 max-h-24 overflow-y-auto break-words font-mono text-[11px] leading-snug text-muted-foreground [scrollbar-width:thin]">{sigmet.raw}</p>
    </div>
  );
}
