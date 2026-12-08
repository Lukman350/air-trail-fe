import usePlaneSheet from '@/hooks/usePlaneSheet';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from './ui/sheet';
import { Table, TableCaption, TableRow, TableBody, TableCell } from './ui/table';
import { Crosshair, PlaneTakeoff } from 'lucide-react';
import { Button } from './ui/button';
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from './ui/carousel';
import { useEffect, useState } from 'react';
import { Skeleton } from './ui/skeleton';
import useClickedPlane from '@/hooks/useClickedPlane';

export default function PlaneSheet() {
  const planeSheet = usePlaneSheet();
  const { fetchJetPhotos, fetchAftn, setPhotos, setAftn } = planeSheet;
  const { setClickedPlane, plane, following, setFollowing } = useClickedPlane();
  const [loading, setLoading] = useState<boolean>(false);

  const flightLevelToFeet = (flightLevel: number | undefined): number => {
    if (flightLevel == null || isNaN(flightLevel)) return 0;
    return flightLevel * 100;
  };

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
            <SheetTitle className="scroll-m-20 text-xl font-semibold tracking-tight">
              {plane?.callsign}
              {plane?.onGround && <span className="ml-2 text-sm font-normal text-muted-foreground">On ground</span>}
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
                  <div className="my-4 flex justify-between">
                    <h2 className="scroll-m-20 border-b pb-2 text-3xl font-semibold tracking-tight first:mt-0">{plane?.fpDep || planeSheet.aftn?.departure || 'N/A'}</h2>
                    <PlaneTakeoff className="size-8" />
                    <h2 className="scroll-m-20 border-b pb-2 text-3xl font-semibold tracking-tight first:mt-0">{plane?.fpDest || planeSheet.aftn?.destination || 'N/A'}</h2>
                  </div>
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
