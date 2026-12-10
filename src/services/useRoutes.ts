import axiosApi from '@/shared/api/http';
import { create } from 'zustand';

interface RoutesState {
  /** Usual routes by callsign, like ["WIII", "WARR"]; null while loading or when there is none */
  routes: Record<string, string[] | null>;
  /** Loads the routes of callsigns not asked for yet. */
  fetchRoutes: (callsigns: string[]) => Promise<void>;
}

// The backend takes at most 1000 per request
const BATCH = 500;

const useRoutes = create<RoutesState>()((set, get) => ({
  routes: {},
  fetchRoutes: async (callsigns) => {
    const missing = [...new Set(callsigns)].filter((callsign) => !(callsign in get().routes));
    if (!missing.length) return;

    // Marked first, so the next aircraft update does not ask again
    set(({ routes }) => ({ routes: { ...routes, ...Object.fromEntries(missing.map((callsign) => [callsign, null])) } }));

    for (let i = 0; i < missing.length; i += BATCH) {
      const batch = missing.slice(i, i + BATCH);
      try {
        const { data } = await axiosApi.get<Record<string, string[]>>('/routes', { params: { callsigns: batch.join(',') } });
        set(({ routes }) => ({ routes: { ...routes, ...data } }));
      } catch (err) {
        console.warn('Failed to load usual routes', err);
        // Forgotten, so they are asked again
        set(({ routes }) => ({ routes: Object.fromEntries(Object.entries(routes).filter(([callsign, route]) => route || !batch.includes(callsign))) }));
      }
    }
  },
}));

export default useRoutes;
