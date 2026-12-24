// Links between features that react to each other. Loaded by App, after every feature has initialised,
// so no feature has to import another one at load time.
import { checkAlerts } from '@/features/alerts';
import { nearLayer, useCat021 } from '@/features/traffic';
import { findPairs } from '@/features/traffic/model/proximity';
import { useClickedPlane } from '@/features/flight';
import { usePlayback } from '@/features/playback';
import { sigmetLayer } from '@/features/weather';

// The selected plane follows its newest report
useCat021.subscribe(({ aircrafts }) => {
  const { setClickedPlane, plane } = useClickedPlane.getState();

  if (plane) {
    const latestPlane = aircrafts[plane.icaoAddress];

    if (latestPlane) setClickedPlane(latestPlane.current);
  }
});

useCat021.subscribe(({ aircrafts }) => {
  const planes = Object.values(aircrafts).map(({ current }) => current);

  checkAlerts(planes);
  nearLayer.set(findPairs(planes));
});

usePlayback.subscribe(({ active }) => sigmetLayer.setLive(!active));
