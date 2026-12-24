import { courseTo, distanceKm } from '../model/flightProgress';
import { positionOf, type RouteLeg, type RoutePoint } from '../model/flightRoute';
import { formatNumber, t } from '@/shared/lib/i18n';

const KM_PER_NAUTICAL_MILE = 1.852;

const nameOf = ({ name, type }: RoutePoint) => (type === 'POINT' || type === 'AIRPORT' ? name : `${name} ${type}`);

/** A piece of the planned route: its airway or direct, its ends, length, course, and planned level and speed. */
export default function RouteLegCard({ leg: { from, to } }: { leg: RouteLeg }) {
  const via = to.via.filter((name) => name !== 'DCT');
  const km = distanceKm(positionOf(from), positionOf(to));
  const course = Math.round(courseTo(positionOf(from), positionOf(to))) % 360;
  const rows = [
    [t('From'), nameOf(from)],
    [t('To'), nameOf(to)],
    [t('Distance'), `${formatNumber(km / KM_PER_NAUTICAL_MILE)} NM (${formatNumber(km)} km)`],
    [t('True course'), `${String(course).padStart(3, '0')}°`],
    ...(to.plan ? [[t('Planned'), to.plan]] : []),
  ];

  return (
    <div className="w-72 max-w-[100vw] rounded-md border border-line bg-white p-4 text-card-foreground shadow-lg">
      <h2 className="font-mono text-xl font-semibold leading-none tracking-tight">{via.length === 1 ? via[0] : !via.length && to.via.length ? t('Direct') : `${from.name} – ${to.name}`}</h2>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3">
        {rows.map(([label, value]) => (
          <div key={label} className="grid gap-0.5">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="font-mono text-[13px]">{value}</dd>
          </div>
        ))}
      </dl>
      {via.length > 1 && (
        <p className="mt-3 text-xs text-muted-foreground">
          {t('Drawn straight, because these points are not in our data:')} <span className="font-mono">{via.join(' ')}</span>
        </p>
      )}
    </div>
  );
}
