import { LocateFixed } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import useMap from '@/shared/map/useMap';
import useClickedPlane from '@/hooks/useClickedPlane';
import usePlaneSheet from '@/hooks/usePlaneSheet';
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
    <Button variant="secondary" size="icon" className={`absolute bottom-6 right-4 ${sheetOpen ? 'sm:right-100' : ''} shadow-lg size-8 md:size-12 z-[1000] cursor-pointer`} onClick={locateToCenter}>
      <LocateFixed className="size-4 md:size-8" aria-label="Locate to Center" />
    </Button>
  );
}
