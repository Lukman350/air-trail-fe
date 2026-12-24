import type { Cat021 } from '@/features/traffic/model/cat021';
import { t } from '@/shared/lib/i18n';
import { Skeleton } from '@/shared/ui/skeleton';
import useFlightRoute from '../hooks/useFlightRoute';

/** The filed flight plan (AFTN) of the plane. loading while it is still being fetched. */
export default function FlightPlan({ plane, loading }: { plane: Cat021; loading: boolean }) {
  const { plan, planSummary } = useFlightRoute(plane);

  if (loading)
    return (
      <div className="grid gap-2">
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-12 w-full" />
      </div>
    );

  if (!plan || !(planSummary || plan.route.trim())) return <p className="text-sm text-muted-foreground">{t('No flight plan filed for {callsign}.', { callsign: plane.callsign?.trim() || t('this flight') })}</p>;

  return (
    <div className="grid gap-2 text-sm">
      {planSummary && <p>{planSummary}</p>}
      <p className="font-mono text-xs break-words leading-relaxed">{plan.route}</p>
    </div>
  );
}
