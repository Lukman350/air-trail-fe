import { t } from '@/shared/lib/i18n';
import { Skeleton } from '@/shared/ui/skeleton';

/** The shape of FlightCard while the flight plan or route loads. */
export default function FlightCardSkeleton() {
  return (
    <div className="my-4" role="status" aria-label={t('Loading flight')}>
      <div className="grid grid-cols-2 gap-px">
        <Skeleton className="h-[88px] rounded-none" />
        <Skeleton className="h-[88px] rounded-none" />
        {[0, 1, 2, 3].map((row) => (
          <Skeleton key={row} className="h-9 rounded-none" />
        ))}
      </div>
      <Skeleton className="mx-2.5 mt-4 h-1" />
      <div className="mt-3 flex justify-between">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-3 w-20" />
      </div>
    </div>
  );
}
