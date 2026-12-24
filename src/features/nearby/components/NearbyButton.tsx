import { Navigation } from 'lucide-react';
import { usePlaneSheet } from '@/features/flight';
import { usePlayback } from '@/features/playback';
import { useDock } from '@/shared/lib/dock';
import { t } from '@/shared/lib/i18n';
import { Button } from '@/shared/ui/button';
import useNearby from '../store';

/** Lists the aircraft around the visitor, above the button that measures. */
export default function NearbyButton() {
  // The plane sheet covers the right 24rem
  const sheetOpen = usePlaneSheet((state) => state.open);
  const playbackActive = usePlayback((state) => state.active);

  // In playback the aircraft are from another time
  if (playbackActive) return null;

  return (
    <Button
      variant="outline"
      size="icon"
      aria-label={t('Aircraft near me')}
      title={t('Aircraft near me')}
      className={`absolute bottom-52 right-4 md:bottom-34 ${sheetOpen ? 'max-md:hidden md:right-100' : ''} z-[1000] size-11 cursor-pointer rounded-full border-line bg-white shadow-lg`}
      onClick={() => {
        useNearby.getState().locate();
        useDock.getState().show('nearby');
      }}
    >
      <Navigation className="size-5" aria-hidden />
    </Button>
  );
}
