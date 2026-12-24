import { create } from 'zustand';
import { Cartesian3 } from '@cesium/core';
import { useClickedPlane } from '@/features/flight';
import type { LatLon } from '@/features/flight/model/flightProgress';
import useMap from '@/shared/map/useMap';
import { panTo } from '@/shared/map/view';
import { t } from '@/shared/lib/i18n';
import youLayer from './map/youLayer';

// Metres from where the aircraft around the visitor fit on the screen
const VIEW_RANGE = 250_000;

interface NearbyState {
  /** The visitor's position. Never send it to the backend. */
  position?: LatLon;
  /** Why there is no position */
  error?: string;
  /** Asks the browser where the visitor is, and shows that on the map. */
  locate: () => void;
}

const useNearby = create<NearbyState>()((set) => ({
  locate: () => {
    set({ error: undefined });

    if (!window.isSecureContext) {
      set({ error: t('Browsers only share a location with sites on https.') });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const { map } = useMap.getState();

        set({ position: [coords.latitude, coords.longitude] });
        youLayer.set([coords.latitude, coords.longitude]);
        useClickedPlane.getState().setFollowing(false);
        if (map) panTo(map, Cartesian3.fromDegrees(coords.longitude, coords.latitude), VIEW_RANGE);
      },
      ({ code, PERMISSION_DENIED }) =>
        set({ error: code === PERMISSION_DENIED ? t('Allow Air Trail to use your location in the settings of your browser, then try again.') : t('Your location could not be found.') }),
      { timeout: 15_000, maximumAge: 60_000 }
    );
  },
}));

export default useNearby;
