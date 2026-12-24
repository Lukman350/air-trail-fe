import { useClickedPlane, usePlaneSheet } from '@/features/flight';
import { useCat021 } from '@/features/traffic';
import usePlayback from './store';

/** Plays back one aircraft between two times, unix ms, and selects it once it is there. The camera stays where it is. */
export function replay({ icaoAddress, callsign }: { icaoAddress: string; callsign: string }, from: number, to: number) {
  usePlayback.getState().openLink({ from, to: Math.min(to, Date.now()), at: from, icao: icaoAddress }, callsign);

  const stop = useCat021.subscribe(({ aircrafts }) => {
    const { active, begin, icao } = usePlayback.getState();
    const plane = aircrafts[icaoAddress]?.current;
    const isOver = !active || begin !== from || icao !== icaoAddress;

    if (plane || isOver) stop();
    if (plane && !isOver) {
      useClickedPlane.getState().setClickedPlane(plane);
      usePlaneSheet.getState().openSheet();
    }
  });
}
