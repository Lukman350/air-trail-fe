import { fetchAirports, fetchWorldAirports } from '../api';
import type { Airport, WorldAirport } from '../model/airport';
import { create } from 'zustand';

interface AirportState {
  airports: Airport[] | null;
  /** Airports worldwide by ICAO code. The backend only has those in and near Indonesia. */
  worldAirports: Record<string, WorldAirport> | null;
  /** Loads the airports, and tries again until it works, because the page can open while the server is down. */
  fetchAirport: () => Promise<void>;
  fetchWorldAirports: () => Promise<void>;
}

const RETRY = 10_000;

const useAirport = create<AirportState>((set, get) => ({
  airports: null,
  worldAirports: null,
  fetchAirport: async () => {
    try {
      set({ airports: await fetchAirports() });
    } catch (err) {
      console.warn('Failed to load airports', err);
      setTimeout(get().fetchAirport, RETRY);
    }
  },
  fetchWorldAirports: async () => set({ worldAirports: await fetchWorldAirports() }),
}));

export default useAirport;
