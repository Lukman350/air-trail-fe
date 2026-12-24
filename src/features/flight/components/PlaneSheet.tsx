import { useEffect, useState } from 'react';
import { Crosshair, History } from 'lucide-react';
import { Sheet, SheetContent, SheetTitle, SheetDescription } from '@/shared/ui/sheet';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs';
import { Button } from '@/shared/ui/button';
import { getEmergency } from '@/features/traffic/model/emergency';
import { getManeuver } from '@/features/traffic/model/maneuver';
import { getLostTime } from '@/features/traffic/model/estimate';
import { useAirport } from '@/features/airport';
import { useDock } from '@/shared/lib/dock';
import { t } from '@/shared/lib/i18n';
import useMediaQuery, { DESKTOP } from '@/shared/lib/useMediaQuery';
import { FlightHistory, usePlayback } from '@/features/playback';
import { WatchButton } from '@/features/alerts';
import { getFlightId } from '@/features/filter/model/planeFilter';
import usePlaneSheet from '../store/sheet';
import useClickedPlane from '../store/selection';
import { getFlightPhase } from '../model/flightPhase';
import { timeOf } from '../model/flightTimes';
import usePlanePhotos from '../hooks/usePlanePhotos';
import useFlightPlan from '../hooks/useFlightPlan';
import FlightCard from './FlightCard';
import FlightCardSkeleton from './FlightCardSkeleton';
import FlightPlan from './FlightPlan';
import AircraftDetails from './AircraftDetails';
import PathDownload from './PathDownload';
import PhotoCarousel from './PhotoCarousel';
import PlaneDetails from './PlaneDetails';
import ShareButton from './ShareButton';

// Kept mounted when hidden: the flight card draws the route on the map while it is mounted
const tabClass = 'data-[state=inactive]:hidden';

export default function PlaneSheet() {
  const planeSheet = usePlaneSheet();
  const { setClickedPlane, plane, path, following, setFollowing } = useClickedPlane();
  const { worldAirports, fetchWorldAirports } = useAirport();
  const { photos, loading } = usePlanePhotos(plane?.registration);
  const routeLoading = useFlightPlan(plane);
  const desktop = useMediaQuery(DESKTOP);

  const phase = plane && getFlightPhase(plane, path, timeOf(plane));
  // In playback the panel chooses what is played
  const playbackActive = usePlayback((state) => state.active);
  const emergency = plane && getEmergency(plane);

  // Another plane opens on its flight, not on the tab the last one was left at
  const [tab, setTab] = useState('flight');
  const [tabPlane, setTabPlane] = useState(plane?.icaoAddress);
  if (plane?.icaoAddress !== tabPlane) {
    setTabPlane(plane?.icaoAddress);
    setTab('flight');
  }

  const openPlayback = () => {
    if (!plane) return;
    usePlayback.getState().pickFlight(plane);
    useDock.getState().show('playback');
    // On a phone the sheet covers the panel
    if (!desktop) planeSheet.closeSheet();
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
      <SheetContent
        side={desktop ? 'right' : 'bottom'}
        className={`z-[1000] gap-0 overflow-y-auto border-line [scrollbar-width:thin] ${desktop ? 'w-96 sm:max-w-96' : 'max-h-[85vh] rounded-t-xl'}`}
        onInteractOutside={(e) => e.preventDefault()}
        // The map keeps the keyboard; opening a plane is not a dialog
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        {!plane?.vehicle && <PhotoCarousel registration={plane?.registration} photos={photos} loading={loading} />}

        <div className="flex items-start justify-between gap-3 px-4 pt-3 pr-12">
          <div className="min-w-0">
            <SheetTitle className="font-mono text-xl font-semibold tracking-tight">
              {plane?.callsign?.trim() || 'N/A'}
              {!plane?.vehicle && phase && <span className="ml-2 font-sans text-sm font-normal text-muted-foreground">{getLostTime(plane) ? t('Estimated') : (getManeuver(plane) ?? t(phase))}</span>}
            </SheetTitle>
            <SheetDescription className="truncate font-mono text-xs">
              {plane?.vehicle ? t('Airport vehicle') : [plane?.registration, plane?.aircraftType].filter(Boolean).join(' · ') || plane?.icaoAddress}
            </SheetDescription>
          </div>
          <div className="flex shrink-0 gap-1">
            {plane && !plane.vehicle && <WatchButton name={getFlightId(plane)} />}
            <Button variant={following ? 'default' : 'outline'} size="sm" className="h-7 cursor-pointer" aria-pressed={following} onClick={() => setFollowing(!following)}>
              <Crosshair /> {t('Follow')}
            </Button>
          </div>
        </div>

        <div className="px-4 pb-4">
          {!plane || plane.vehicle ? (
            <div className="pt-3">
              <PlaneDetails plane={plane} emergency={emergency} />
            </div>
          ) : (
            <Tabs value={tab} onValueChange={setTab}>
              <TabsList>
                <TabsTrigger value="flight">{t('Flight')}</TabsTrigger>
                <TabsTrigger value="aircraft">{t('Aircraft')}</TabsTrigger>
                <TabsTrigger value="plan">{t('Flight plan')}</TabsTrigger>
              </TabsList>
              <TabsContent value="flight" forceMount className={tabClass}>
                {phase && (routeLoading ? <FlightCardSkeleton /> : <FlightCard plane={plane} phase={phase} />)}
                {!playbackActive && (
                  <div className="mb-2 grid grid-cols-2 gap-2">
                    <Button variant="outline" size="sm" className="cursor-pointer" onClick={openPlayback}>
                      <History /> {t('Playback')}
                    </Button>
                    <ShareButton name={getFlightId(plane)} />
                  </div>
                )}
                <PathDownload name={getFlightId(plane)} />
                <PlaneDetails plane={plane} emergency={emergency} />
              </TabsContent>
              <TabsContent value="aircraft" forceMount className={tabClass}>
                <AircraftDetails plane={plane} />
                {/* Only once the tab is open, so selecting a plane does not load it.
                    On a phone the sheet covers the panel. */}
                {tab === 'aircraft' && <FlightHistory key={plane.icaoAddress} icaoAddress={plane.icaoAddress} onChoose={desktop ? undefined : planeSheet.closeSheet} />}
              </TabsContent>
              <TabsContent value="plan" forceMount className={tabClass}>
                <FlightPlan plane={plane} loading={routeLoading} />
              </TabsContent>
            </Tabs>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
