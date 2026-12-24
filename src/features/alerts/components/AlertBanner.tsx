import { Bell, X } from 'lucide-react';
import { t } from '@/shared/lib/i18n';
import useAlerts, { openBanner } from '../store';

/** The newest alerts of watched aircraft, at the bottom left of the map, until they are closed. */
export default function AlertBanner() {
  const { banners, dismiss } = useAlerts();

  return (
    <div role="status" className="absolute bottom-24 left-4 z-[1000] grid max-w-[calc(100vw-5.5rem)] gap-1">
      {banners.map((banner) => (
        <div key={banner.id} className="flex items-center justify-self-start rounded-full border border-line bg-white text-sm shadow-lg">
          <button type="button" className="flex cursor-pointer items-center gap-2 rounded-l-full py-2 pl-4 text-left hover:underline" onClick={() => openBanner(banner)}>
            <Bell className="size-4 shrink-0 text-signal" aria-hidden />
            <span>
              <span className="font-mono font-medium">{banner.name}</span> {banner.text}
            </span>
          </button>
          <button type="button" aria-label={t('Close alert for {name}', { name: banner.name })} className="cursor-pointer rounded-r-full p-2 pr-3 text-muted-foreground hover:text-foreground" onClick={() => dismiss(banner.id)}>
            <X className="size-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
