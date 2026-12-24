// Backend calls about airports. axios rejects on 404, which callers treat as "no data".
import axiosApi from '@/shared/api/http';
import type { Airport, WorldAirport } from './model/airport';
import type { AirportStats } from './model/airportStats';
import type { Metar } from './model/metar';

export async function fetchAirports(): Promise<Airport[]> {
  const { data } = await axiosApi.get<Airport[]>('/airports');
  return data;
}

/** Airports worldwide by ICAO code, from a static file */
export async function fetchWorldAirports(): Promise<Record<string, WorldAirport>> {
  const response = await fetch('/assets/data/airports.json');
  if (!response.ok) throw new Error(`airports.json: ${response.status}`);
  return response.json();
}

/** Usual routes by callsign, like {"GIA408": ["WIII", "WARR"]}. The backend takes at most 1000 callsigns. */
export async function fetchRoutes(callsigns: string[]): Promise<Record<string, string[]>> {
  const { data } = await axiosApi.get<Record<string, string[]>>('/routes', { params: { callsigns: callsigns.join(',') } });
  return data;
}

/** The last 24 hours, or the 24 hours from a time in unix ms. */
export async function fetchAirportStats(icao: string, from?: number): Promise<AirportStats> {
  const { data } = await axiosApi.get<AirportStats>('/airport_stats', { params: { icao, from } });
  return data;
}

export async function fetchMetar(icao: string): Promise<Metar> {
  const { data } = await axiosApi.get<Metar>('/metar', { params: { icao } });
  return data;
}
