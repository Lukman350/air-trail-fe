import { LocateFixed } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import useMap from '@/shared/map/useMap';
import { t } from '@/shared/lib/i18n';
import useClickedPlane from '../store/selection';
import usePlaneSheet from '../store/sheet';
import { IndonesiaBound } from '@/shared/map/view';

export default function ButtonLocate() {
  const { map } = useMap();
  // The plane sheet covers the right 24rem
  const sheetOpen = usePlaneSheet((state) => state.open);

  const locateToCenter = () => {
    useClickedPlane.getState().setFollowing(false);
    map?.camera.flyTo({ destination: IndonesiaBound });

    // map.flyTo([-0.7893, 113.9213], 5.15, {
    //   animate: true,
    //   duration: 3,
    // });
  };

  return (
    <Button variant="outline" size="icon" aria-label={t('Show all of Indonesia')} title={t('Show all of Indonesia')} className={`absolute bottom-24 right-4 md:bottom-6 ${sheetOpen ? 'max-md:hidden md:right-100' : ''} size-11 cursor-pointer rounded-full border-line bg-white shadow-lg z-[1000]`} onClick={locateToCenter}>
      <LocateFixed className="size-5" aria-hidden />
    </Button>
  );
}
