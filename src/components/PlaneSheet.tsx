import usePlaneSheet from '@/hooks/usePlaneSheet';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/shared/ui/sheet';
import { Table, TableCaption, TableRow, TableBody, TableCell } from '@/shared/ui/table';
import { Crosshair, History } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from '@/shared/ui/carousel';
import { useEffect, useState } from 'react';
import { Skeleton } from '@/shared/ui/skeleton';
import useClickedPlane from '@/hooks/useClickedPlane';
import useAirport from '@/services/useAirport';
import { getFlightPhase } from '@/utils/flightPhase';
import { timeOf } from '@/utils/flightTimes';
import { getEmergency } from '@/features/traffic/model/emergency';
import FlightCard, { FlightCardSkeleton } from './FlightCard';
import usePanel from '@/hooks/usePanel';
import usePlayback from '@/services/usePlayback';
import { cn } from '@/shared/lib/cn';

/** A photo with a skeleton until it has loaded. */
function Photo({ src, alt }: { src: string; alt: string }) {
  const [loaded, setLoaded] = useState(false);

  return (
    <>
      {!loaded && <Skeleton className="absolute inset-0 rounded-none" />}
      <img
        src={src}
        loading="lazy"
        alt={alt}
        onLoad={() => setLoaded(true)}
        onError={() => setLoaded(true)}
        className={cn('w-full h-[200px] object-cover transition-opacity', !loaded && 'opacity-0')}
      />
    </>
  );
}

export default function PlaneSheet() {
  const planeSheet = usePlaneSheet();
  const { fetchJetPhotos, fetchAftn, fetchUsualRoute, setPhotos, setAftn } = planeSheet;
  const { setClickedPlane, plane, path, following, setFollowing } = useClickedPlane();
  const { worldAirports, fetchWorldAirports } = useAirport();
  const [loading, setLoading] = useState<boolean>(false);
  const [routeLoading, setRouteLoading] = useState(false);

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

  const flightLevelToFeet = (flightLevel: number | undefined): number => {
    if (flightLevel == null || isNaN(flightLevel)) return 0;
    return flightLevel * 100;
  };

  useEffect(() => {
    if (planeSheet.open && !worldAirports) fetchWorldAirports().catch((err) => console.warn('Failed to fetch world airports', err));
  }, [planeSheet.open, worldAirports, fetchWorldAirports]);

  useEffect(() => {
    let active = true;
    setPhotos([]);
    setLoading(false);

    if (plane?.registration) {
      setLoading(true);
      fetchJetPhotos(plane.registration)
        .catch((err) => console.warn('Failed to fetch photos', err))
        .finally(() => {
          if (active) setLoading(false);
        });
    }

    return () => {
      active = false;
    };
  }, [plane?.registration, fetchJetPhotos, setPhotos]);

  useEffect(() => {
    let active = true;
    setAftn(null);
    setRouteLoading(false);

    const callsign = plane?.callsign;

    // 404 is normal: not every flight has AFTN data or a usual route
    if (callsign && !plane.vehicle) {
      setRouteLoading(true);
      fetchAftn(callsign)
        .catch(() => fetchUsualRoute(callsign))
        .catch(() => {})
        .finally(() => {
          if (active) setRouteLoading(false);
        });
    }

    return () => {
      active = false;
    };
  }, [plane?.callsign, plane?.vehicle, fetchAftn, fetchUsualRoute, setAftn]);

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
                  <Carousel className="w-full relative mt-4">
                    <CarouselContent className="m-0">
                      {loading ? (
                        <Skeleton className="h-[200px] w-full rounded" />
                      ) : planeSheet.photos && planeSheet.photos.length > 0 ? (
                        planeSheet.photos?.map((image) => (
                          <CarouselItem key={image.Image} className="relative h-[200px] m-0 px-2">
                            <div className="relative shadow-lg">
                              <Photo src={image.Image} alt={`${plane?.registration}'s Photo`} />
                              <div className="flex justify-between items-center w-full absolute bottom-2 px-2 bg-gradient-to-r from-slate-900 to-slate-100/0">
                                <p className="text-white font-light text-xs truncate w-full">&copy; {image.Photographer}</p>
                                <p className="text-white font-light text-xs truncate w-full">{image.Location}</p>
                              </div>
                            </div>
                          </CarouselItem>
                        ))
                      ) : (
                        <CarouselItem className="h-[200px] flex items-center justify-center m-0 p-0">
                          <img src="/assets/images/default-photo.jpg" alt="No Image" />
                          <h4 className="scroll-m-20 text-xl font-semibold tracking-tight absolute bottom-4">No Photos Available</h4>
                        </CarouselItem>
                      )}
                    </CarouselContent>
                    {planeSheet.photos && planeSheet.photos.length > 0 && (
                      <>
                        <CarouselPrevious className="absolute -left-2 top-1/2 bottom-1/2" />
                        <CarouselNext className="absolute -right-2 top-1/2 bottom-1/2" />
                      </>
                    )}
                  </Carousel>
                  {plane && phase && (routeLoading ? <FlightCardSkeleton /> : <FlightCard plane={plane} phase={phase} />)}
                  {plane && !plane.vehicle && !playbackActive && (
                    <Button variant="outline" size="sm" className="mt-3 w-full cursor-pointer" onClick={openPlayback}>
                      <History /> Playback this flight
                    </Button>
                  )}
                </>
              )}
              <Table>
                <TableCaption>Last Received: {plane?.updateTimestamp ? new Date(plane?.updateTimestamp).toUTCString() : ''}</TableCaption>
                <TableBody className="border-t border-b">
                  <TableRow>
                    <TableCell className="font-medium">{plane?.vehicle ? 'Type' : 'Aircraft Type'}</TableCell>
                    <TableCell>{plane?.vehicle ? 'Airport vehicle' : plane?.aircraftType || 'N/A'}</TableCell>
                  </TableRow>
                  {!plane?.vehicle && (
                    <TableRow>
                      <TableCell className="font-medium">Aircraft Registration</TableCell>
                      <TableCell>{plane?.registration || 'N/A'}</TableCell>
                    </TableRow>
                  )}
                  {!plane?.vehicle && (
                    <TableRow>
                      <TableCell className="font-medium">Squawk</TableCell>
                      <TableCell className={emergency ? 'font-semibold text-orange-600' : undefined}>
                        {plane?.mode3A || 'N/A'}
                        {emergency && ` (${emergency})`}
                      </TableCell>
                    </TableRow>
                  )}
                  <TableRow>
                    <TableCell className="font-medium">Ground Speed</TableCell>
                    <TableCell>{Math.floor(plane?.speed || 0)} kts</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="font-medium">Heading</TableCell>
                    <TableCell>{Math.floor(plane?.heading || 0)}°</TableCell>
                  </TableRow>
                  {!plane?.vehicle && (
                    <TableRow>
                      <TableCell className="font-medium">Altitude</TableCell>
                      <TableCell>{flightLevelToFeet(plane?.flightLevel).toFixed(0)} ft</TableCell>
                    </TableRow>
                  )}
                  <TableRow>
                    <TableCell className="font-medium">Latitude</TableCell>
                    <TableCell>{plane?.coordinates[1].toFixed(4)}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="font-medium">Longitude</TableCell>
                    <TableCell>{plane?.coordinates[0].toFixed(4)}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="font-medium">Data Source</TableCell>
                    <TableCell>{plane?.asterixType}</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>
          </SheetDescription>
        </SheetHeader>
      </SheetContent>
    </Sheet>
  );
}
