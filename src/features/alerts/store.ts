import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { selectPlane } from '@/features/flight';
import { findFlight } from '@/features/filter/model/planeFilter';
import type { Cat021 } from '@/features/traffic/model/cat021';
import { checkPlane, describeAlert, type WatchState } from './model/alerts';
import { askPermission, notify } from './notify';

const MAX_BANNERS = 3;
const MAX_RANGE = 500_000;

export interface Banner {
  id: number;
  name: string;
  text: string;
  plane: Cat021;
}

interface AlertsState {
  /** Callsigns, registrations or ICAO addresses, kept in this browser */
  watched: string[];
  /** The newest alerts, until they are closed */
  banners: Banner[];
  watch: (name: string) => Promise<void>;
  unwatch: (name: string) => void;
  dismiss: (id: number) => void;
}

const states = new Map<string, WatchState>();
let lastId = 0;

const useAlerts = create<AlertsState>()(
  persist(
    (set, get) => ({
      watched: [],
      banners: [],
      watch: async (name) => {
        const wanted = name.trim().toUpperCase();

        if (!wanted) return;
        if (!get().watched.includes(wanted)) set({ watched: [...get().watched, wanted] });
        await askPermission();
      },
      unwatch: (name) => {
        states.delete(name);
        set({ watched: get().watched.filter((watched) => watched !== name) });
      },
      dismiss: (id) => set({ banners: get().banners.filter((banner) => banner.id !== id) }),
    }),
    { name: 'air-trail.alerts', partialize: ({ watched }) => ({ watched }) },
  ),
);

/** Opens the aircraft of a banner and closes the banner. */
export function openBanner({ id, plane }: Banner) {
  useAlerts.getState().dismiss(id);
  selectPlane(plane, MAX_RANGE);
}

/** Looks for news of the watched aircraft. Called with every batch of live reports. */
export function checkAlerts(planes: Cat021[]) {
  const { watched } = useAlerts.getState();

  // Before the first batch nothing is known, and playback fills the store with the past
  if (!watched.length || !planes.length || planes[0].asterixType === 'History') return;

  for (const name of watched) {
    const plane = findFlight(planes, name);
    const { state, alerts } = checkPlane(plane, states.get(name));

    states.set(name, state);
    if (!plane) continue;

    for (const kind of alerts) {
      const banner: Banner = { id: ++lastId, name, text: describeAlert(kind, plane, planes.find(({ icaoAddress }) => icaoAddress === plane.near?.icaoAddress)), plane };

      useAlerts.setState(({ banners }) => ({ banners: [...banners, banner].slice(-MAX_BANNERS) }));
      notify(name, `${name} ${banner.text}`, () => openBanner(banner));
    }
  }
}

export default useAlerts;
