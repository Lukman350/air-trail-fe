import { create } from 'zustand';
import aircraftLayer from './map/aircraftLayer';
import type { Cat021 } from './model/cat021';
import { Cat021Interpolator } from './model/interpolator';

interface Cat021State {
  aircrafts: Record<string, { cache?: Cat021; current: Cat021 }>;
  interpolator: Cat021Interpolator | null;
  updateAircrafts: (reports: Cat021[]) => void;
  remove: (index: string) => void;
  startInterpolation: () => void;
  stopInterpolation: () => void;
}

/** The live aircraft, newest report by ICAO address, and the interpolator that moves them on the map. */
const useCat021 = create<Cat021State>()((set, get) => ({
  aircrafts: {},
  interpolator: null,
  updateAircrafts: (reports) => {
    const { aircrafts, interpolator } = get();
    const next = { ...aircrafts };

    for (const data of reports) {
      const prev = next[data.icaoAddress]?.current;

      // ignore duplicates or outdated data
      if (prev && new Date(data.updateTimestamp) <= new Date(prev.updateTimestamp)) continue;

      // Many reports leave the squawk out, and an emergency must not blink
      data.mode3A ??= prev?.mode3A;
      next[data.icaoAddress] = { cache: prev, current: data };
      interpolator?.updateAircraft(data.icaoAddress, data);

      // The interpolator moves known aircraft; only a new one has to be added here.
      if (!prev) aircraftLayer.put(data);
    }

    // One store update per batch, so React renders once
    set({ aircrafts: next });
  },
  remove: (icaoAddress: string) =>
    set((state) => {
      const { interpolator } = state;

      // Remove from map
      aircraftLayer.remove(icaoAddress);

      // Remove from interpolator
      if (interpolator) {
        interpolator.removeAircraft(icaoAddress);
      }

      // Remove from state
      const newAircrafts = { ...state.aircrafts };
      delete newAircrafts[icaoAddress];

      return { aircrafts: newAircrafts };
    }),

  startInterpolation: () => {
    const { interpolator } = get();

    if (interpolator) {
      console.log('[Cat021Interpolator] Already running');
      return;
    }

    // Create new interpolator
    const newInterpolator = new Cat021Interpolator({ animateGround: false });

    // After a reconnect, aircraft that are gone must time out too
    for (const [icaoAddress, { current }] of Object.entries(get().aircrafts)) {
      newInterpolator.updateAircraft(icaoAddress, current);
    }

    // Start interpolation with callback to move the aircraft on the map
    newInterpolator.start((icaoAddress, interpolatedData) => {
      const { aircrafts } = get();
      const aircraftData = aircrafts[icaoAddress];

      if (!aircraftData) return;

      aircraftLayer.put({ ...aircraftData.current, ...interpolatedData });
    }, get().remove);

    set({ interpolator: newInterpolator });
    console.log('[Cat021Interpolator] Started successfully');
  },

  stopInterpolation: () => {
    const { interpolator } = get();

    if (interpolator) {
      interpolator.stop();
      console.log('[Cat021Interpolator] Stopped');
      set({ interpolator: null });
    }
  },
}));

export default useCat021;
