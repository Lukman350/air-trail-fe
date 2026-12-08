import usePlaneSheet from '@/hooks/usePlaneSheet';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from './ui/sheet';
import { Table, TableCaption, TableRow, TableBody, TableCell } from './ui/table';
import { Crosshair, Plane, PlaneLanding, PlaneTakeoff, TowerControl, type LucideIcon } from 'lucide-react';
import { Button } from './ui/button';
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from './ui/carousel';
import { useEffect, useState } from 'react';
import { Skeleton } from './ui/skeleton';
import useClickedPlane from '@/hooks/useClickedPlane';
import useAirport from '@/services/useAirport';
import { getFlightPhase, type FlightPhase } from '@/utils/flightPhase';
import { getFlightProgress, type LatLon } from '@/utils/flightProgress';

const phaseIcons: Record<FlightPhase, LucideIcon> = {
  'On ground': TowerControl,
  'Take-off': PlaneTakeoff,
  Climbing: PlaneTakeoff,
  Cruise: Plane,
  Descending: PlaneLanding,
  Landing: PlaneLanding,
};

export default function PlaneSheet() {
  const planeSheet = usePlaneSheet();
  const { fetchJetPhotos, fetchAftn, setPhotos, setAftn } = planeSheet;
  const { setClickedPlane, plane, path, following, setFollowing } = useClickedPlane();
  const { airports, worldAirports, fetchWorldAirports } = useAirport();
  const [loading, setLoading] = useState<boolean>(false);

  const { aftn } = planeSheet;
  const departure = plane?.fpDep || aftn?.departure;
  const destination = plane?.fpDest || aftn?.destination;
  const phase = plane && getFlightPhase(plane, path);
  const PhaseIcon = phase && phaseIcons[phase];

  // Our own list only has airports in and near Indonesia. The flight plan can be of another flight than fpDep and fpDest.
  const getAirportName = (code?: string) =>
    airports?.find((airport) => airport.code === code)?.name ||
    (code === aftn?.departure ? aftn?.departure_airport?.airport_name : code === aftn?.destination ? aftn?.destination_airport?.airport_name : undefined);

  const getAirportPosition = (code = ''): LatLon | undefined => {
    const airport = airports?.find((airport) => airport.code === code);

    return airport ? [airport.latitude, airport.longitude] : worldAirports?.[code];
  };

  const from = getAirportPosition(departure);
  const to = getAirportPosition(destination);
  const progress = plane && from && to && getFlightProgress(from, to, [plane.latitude, plane.longitude]);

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
    setAftn(null);

    // 404 is normal: not every flight has AFTN data
    if (plane?.callsign && !plane.vehicle) fetchAftn(plane.callsign).catch(() => {});
  }, [plane?.callsign, plane?.vehicle, fetchAftn, setAftn]);

  return (
    <Sheet
      open={planeSheet.open}
      onOpenChange={(open) => {
        planeSheet.toggle();
        if (!open) setClickedPlane(undefined);
      }}
      modal={false}
    >
      <SheetContent className="w-screen md:w-[400px] h-max absolute md:top-8 md:right-8 z-[1000] rounded" onInteractOutside={(e) => e.preventDefault()}>
        <SheetHeader>
          <div className="flex items-center justify-between pr-10">
            <SheetTitle className="scroll-m-20 text-xl font-semibold tracking-tight">{plane?.callsign}</SheetTitle>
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
                        planeSheet.photos?.map((image, index) => (
                          <CarouselItem key={index} className="relative h-[200px] m-0 px-2">
                            <div className="relative shadow-lg">
                              <img src={image.Image} loading="lazy" alt={`${plane?.registration}'s Photo`} className="w-full h-[200px] object-cover" />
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
                  <div className="my-4 grid grid-cols-[1fr_auto_1fr] gap-3">
                    <div>
                      <h2 className="text-3xl font-semibold tracking-tight">{departure || 'N/A'}</h2>
                      <p className="text-xs">{getAirportName(departure)}</p>
                    </div>
                    <div className="flex flex-col items-center gap-1 text-xs">
                      {/* The icon points up and to the right */}
                      {PhaseIcon && <PhaseIcon className={phase === 'Cruise' ? 'size-8 rotate-45' : 'size-8'} />}
                      {phase}
                    </div>
                    <div className="text-right">
                      <h2 className="text-3xl font-semibold tracking-tight">{destination || 'N/A'}</h2>
                      <p className="text-xs">{getAirportName(destination)}</p>
                    </div>
                  </div>
                  {progress !== undefined && (
                    <div role="progressbar" aria-label="Flight progress" aria-valuenow={progress} className="relative mx-2.5 mt-5 mb-6 h-1.5 rounded-full bg-muted">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${progress}%` }} />
                      <Plane className="absolute top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rotate-45 fill-primary text-primary" style={{ left: `${progress}%` }} />
                    </div>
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
