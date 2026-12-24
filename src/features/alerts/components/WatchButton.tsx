import { Bell, BellRing } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { t } from '@/shared/lib/i18n';
import useAlerts from '../store';

/** Starts or stops alerts for one aircraft. */
export default function WatchButton({ name }: { name: string }) {
  const { watched, watch, unwatch } = useAlerts();
  const isWatched = watched.includes(name.toUpperCase());
  const label = isWatched ? t('Stop alerts') : t('Alert me about this flight');

  return (
    <Button
      variant={isWatched ? 'default' : 'outline'}
      size="sm"
      className="h-7 cursor-pointer"
      aria-label={label}
      title={label}
      aria-pressed={isWatched}
      onClick={() => (isWatched ? unwatch(name.toUpperCase()) : watch(name))}
    >
      {isWatched ? <BellRing /> : <Bell />}
    </Button>
  );
}
