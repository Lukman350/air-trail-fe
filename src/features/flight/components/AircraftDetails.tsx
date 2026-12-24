import type { Cat021 } from '@/features/traffic/model/cat021';
import { t } from '@/shared/lib/i18n';

/** Which aircraft this is, as opposed to where it flies. */
export default function AircraftDetails({ plane }: { plane: Cat021 }) {
  const rows: [string, string | undefined][] = [
    [t('Registration'), plane.registration],
    [t('Type'), plane.aircraftType],
    [t('ICAO address'), plane.icaoAddress.toUpperCase()],
  ];

  return (
    <div className="grid gap-3">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
        {rows.map(([label, value]) => (
          <div key={label} className="grid gap-0.5">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="font-mono text-[13px]">{value || 'N/A'}</dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-muted-foreground">{t('Photos from JetPhotos, by the photographers named on each.')}</p>
    </div>
  );
}
