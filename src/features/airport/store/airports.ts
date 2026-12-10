import { fetchAirports, fetchWorldAirports } from '../api';
import type { Airport, WorldAirport } from '../model/airport';
import { create } from 'zustand';

interface AirportState {
  airports: Airport[] | null;
  /** Airports worldwide by ICAO code. The backend only has those in and near Indonesia. */
  worldAirports: Record<string, WorldAirport> | null;
  fetchAirport: () => Promise<void>;
  fetchWorldAirports: () => Promise<void>;
}

const useAirport = create<AirportState>((set) => ({
  airports: null,
  worldAirports: null,
  fetchAirport: async () => set({ airports: await fetchAirports() }),
  fetchWorldAirports: async () => set({ worldAirports: await fetchWorldAirports() }),
}));

export default useAirport;
