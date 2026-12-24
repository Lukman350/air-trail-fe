import { useEffect, useState } from 'react';
import type { Cat021 } from '@/features/traffic/model/cat021';
import { fetchAftn, fetchUsualRoute } from '../api';
import { isNextFlight } from '../model/flightTimes';
import useClickedPlane from '../store/selection';
import usePlaneSheet from '../store/sheet';

/**
 * Loads the flight plan of the plane into the sheet store, or else the usual route of its callsign.
 * Returns true while loading. An answer for an earlier callsign is ignored.
 */
export default function useFlightPlan(plane?: Cat021): boolean {
  const [loading, setLoading] = useState(false);
  const callsign = plane?.callsign;
  const vehicle = plane?.vehicle;

  useEffect(() => {
    let active = true;
    const { setAftn } = usePlaneSheet.getState();
    setAftn(null);
    setLoading(false);

    // 404 is normal: not every flight has AFTN data or a usual route
    if (callsign && !vehicle) {
      setLoading(true);
      fetchAftn(callsign)
        .then((aftn) => {
          if (isNextFlight(aftn, useClickedPlane.getState().plane)) throw new Error('No plan of this flight');
          if (active) setAftn(aftn);
        })
        .catch(() =>
          fetchUsualRoute(callsign).then((usualRoute) => {
            if (active) usePlaneSheet.setState({ usualRoute });
          }),
        )
        .catch(() => {})
        .finally(() => {
          if (active) setLoading(false);
        });
    }

    return () => {
      active = false;
    };
  }, [callsign, vehicle]);

  return loading;
}
