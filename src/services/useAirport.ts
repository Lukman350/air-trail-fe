import axiosApi from '@/shared/api/http';
import { create } from 'zustand';

/** [latitude, longitude, IATA code, city, time zone] */
export type WorldAirport = [number, number, string, string, string];

interface AirportState {
  airports: Airport[] | null;
  /** Airports worldwide by ICAO code. The backend only has those in and near Indonesia. */
  worldAirports: Record<string, WorldAirport> | null;
  fetchAirport: () => Promise<void>;
  fetchWorldAirports: () => Promise<void>;
}

export interface Airport {
  id: number;
  code: string;
  name: string;
  country: string;
  longitude: number;
  latitude: number;
  total_day_arrivals: number | null;
  total_day_departures: number | null;
  total_month_arrivals: number | null;
  total_month_departures: number | null;
  total_year_arrivals: number | null;
  total_year_departures: number | null;
  total_on_ground: number | null;
  status: string;
  city: string;
  volume: string;
  point_type: string;
  designator: string;
}

const useAirport = create<AirportState>((set) => ({
  airports: null,
  worldAirports: null,
  fetchAirport: async () => {
    const response = await axiosApi.get<Airport[]>('/airports');

    if (response.status === 200) {
      set({ airports: response.data });
    }
  },
  fetchWorldAirports: async () => {
    const response = await fetch('/assets/data/airports.json');

    if (response.ok) set({ worldAirports: await response.json() });
  },
}));

export default useAirport;
