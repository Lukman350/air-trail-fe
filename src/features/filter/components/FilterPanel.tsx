import useFilter, { NO_FILTER } from '../store';
import { useCat021 } from '@/features/traffic';
import { getAirline, HELICOPTERS, matchesFilter } from '../model/planeFilter';
import { t } from '@/shared/lib/i18n';
import { Button } from '@/shared/ui/button';
import { Label } from '@/shared/ui/label';

const AIRLINE_NAMES: Record<string, string> = {
  AWQ: 'Indonesia AirAsia',
  AXM: 'AirAsia',
  BTK: 'Batik Air',
  CTV: 'Citilink',
  GIA: 'Garuda Indonesia',
  IGO: 'IndiGo',
  LNI: 'Lion Air',
  MAS: 'Malaysia Airlines',
  MXD: 'Batik Air Malaysia',
  PAS: 'Pelita Air',
  SIA: 'Singapore Airlines',
  SJV: 'Super Air Jet',
  SJY: 'Sriwijaya Air',
  TGW: 'Scoot',
  THA: 'Thai Airways',
  TNU: 'TransNusa',
  WON: 'Wings Air',
};

const fieldClass = 'h-9 w-full rounded border bg-background px-2 text-sm';

/** The live values, and the chosen one even when its last aircraft is gone. */
const getOptions = (values: (string | undefined)[], chosen: string) => [...new Set([...values, chosen])].filter((value): value is string => !!value && value !== HELICOPTERS).sort();

export default function FilterPanel() {
  const filter = useFilter();
  const aircrafts = useCat021((state) => state.aircrafts);
  const planes = Object.values(aircrafts)
    .map(({ current }) => current)
    .filter(({ vehicle }) => !vehicle);

  return (
    <div className="grid grid-cols-2 gap-3">
      <div className="col-span-2 space-y-1">
        <Label htmlFor="filter-airline">{t('Airline')}</Label>
        <select id="filter-airline" className={fieldClass} value={filter.airline} onChange={(event) => useFilter.setState({ airline: event.target.value })}>
          <option value="">{t('All airlines')}</option>
          {getOptions(planes.map(getAirline), filter.airline).map((code) => (
            <option key={code} value={code}>
              {AIRLINE_NAMES[code] ? `${code} - ${AIRLINE_NAMES[code]}` : code}
            </option>
          ))}
        </select>
      </div>
      <div className="col-span-2 space-y-1">
        <Label htmlFor="filter-type">{t('Aircraft type')}</Label>
        <select id="filter-type" className={fieldClass} value={filter.type} onChange={(event) => useFilter.setState({ type: event.target.value })}>
          <option value="">{t('All types')}</option>
          <option value={HELICOPTERS}>{t('Helicopters')}</option>
          {getOptions(
            planes.map((plane) => plane.aircraftType),
            filter.type
          ).map((type) => (
            <option key={type}>{type}</option>
          ))}
        </select>
      </div>
      <div className="space-y-1">
        <Label htmlFor="filter-min">{t('Min altitude (ft)')}</Label>
        <input id="filter-min" type="number" min={0} step={1000} placeholder="0" className={fieldClass} value={filter.minAltitude} onChange={(event) => useFilter.setState({ minAltitude: event.target.value })} />
      </div>
      <div className="space-y-1">
        <Label htmlFor="filter-max">{t('Max altitude (ft)')}</Label>
        <input id="filter-max" type="number" min={0} step={1000} placeholder={t('No limit')} className={fieldClass} value={filter.maxAltitude} onChange={(event) => useFilter.setState({ maxAltitude: event.target.value })} />
      </div>
      <p className="self-center text-sm text-muted-foreground">
        {t('{count} of {total} aircraft', { count: planes.filter((plane) => matchesFilter(plane, filter)).length, total: planes.length })}
      </p>
      <Button variant="secondary" size="sm" className="cursor-pointer" onClick={() => useFilter.setState(NO_FILTER)}>
        {t('Reset')}
      </Button>
    </div>
  );
}
