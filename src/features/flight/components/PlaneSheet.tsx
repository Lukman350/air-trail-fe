import { useEffect } from 'react';
import { Crosshair, History } from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/shared/ui/sheet';
import { Button } from '@/shared/ui/button';
import { getEmergency } from '@/features/traffic/model/emergency';
import { useAirport } from '@/features/airport';
import usePanel from '@/app/panels/usePanel';
import { usePlayback } from '@/features/playback';
import usePlaneSheet from '../store/sheet';
import useClickedPlane from '../store/selection';
import { getFlightPhase } from '../model/flightPhase';
import { timeOf } from '../model/flightTimes';
import usePlanePhotos from '../hooks/usePlanePhotos';
import useFlightPlan from '../hooks/useFlightPlan';
import FlightCard from './FlightCard';
import FlightCardSkeleton from './FlightCardSkeleton';
import PhotoCarousel from './PhotoCarousel';
import PlaneDetails from './PlaneDetails';

export default function PlaneSheet() {
  const planeSheet = usePlaneSheet();
  const { setClickedPlane, plane, path, following, setFollowing } = useClickedPlane();
  const { worldAirports, fetchWorldAirports } = useAirport();
  const { photos, loading } = usePlanePhotos(plane?.registration);
  const routeLoading = useFlightPlan(plane);

  const phase = plane && getFlightPhase(plane, path, timeOf(plane));
  // In playback the panel chooses what is played
  const playbackActive = usePlayback((state) => state.active);
  const emergency = plane && getEmergency(plane);

  const openPlayback = () => {
    if (!plane) return;
    usePlayback.getState().pickFlight(plane);
    const { panels, togglePanel } = usePanel.getState();
    const panel = panels.find(({ title }) => title === 'Playback');
    if (panel && !panel.opened) togglePanel(panel);
    // On a phone the sheet covers the panel
    if (!matchMedia('(min-width: 640px)').matches) planeSheet.closeSheet();
  };

  useEffect(() => {
    if (planeSheet.open && !worldAirports) fetchWorldAirports().catch((err) => console.warn('Failed to fetch world airports', err));
  }, [planeSheet.open, worldAirports, fetchWorldAirports]);

  return (
    <Sheet
      open={planeSheet.open}
      onOpenChange={(open) => {
        planeSheet.toggle();
        if (!open) setClickedPlane(undefined);
      }}
      modal={false}
    >
      <SheetContent className="w-screen sm:w-96 z-[1000]" onInteractOutside={(e) => e.preventDefault()}>
        <SheetHeader className="min-h-0 overflow-y-auto [scrollbar-width:thin]">
          <div className="flex items-center justify-between pr-10">
            <SheetTitle className="scroll-m-20 text-xl font-semibold tracking-tight">
              {plane?.callsign}
              {!plane?.vehicle && <span className="ml-2 text-sm font-normal text-muted-foreground">{phase}</span>}
            </SheetTitle>
            <Button variant={following ? 'default' : 'secondary'} size="sm" className="h-7 cursor-pointer" aria-pressed={following} onClick={() => setFollowing(!following)}>
              <Crosshair /> Follow
            </Button>
          </div>
          <SheetDescription asChild>
            <div>
              {!plane?.vehicle && (
                <>
                  <PhotoCarousel registration={plane?.registration} photos={photos} loading={loading} />
                  {plane && phase && (routeLoading ? <FlightCardSkeleton /> : <FlightCard plane={plane} phase={phase} />)}
                  {plane && !plane.vehicle && !playbackActive && (
                    <Button variant="outline" size="sm" className="mt-3 w-full cursor-pointer" onClick={openPlayback}>
                      <History /> Playback this flight
                    </Button>
                  )}
                </>
              )}
              <PlaneDetails plane={plane} emergency={emergency} />
            </div>
          </SheetDescription>
        </SheetHeader>
      </SheetContent>
    </Sheet>
  );
}
