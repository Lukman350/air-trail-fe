// Backend calls of the playback: stored tracks and flights
import axiosApi from '@/shared/api/http';
import type { FlightSummary, PlaybackTrack } from './model/playback';

/** Stored points between from and to, unix ms, at most 15 minutes apart; of one aircraft when icao is set. */
export async function fetchPlayback(from: number, to: number, icao?: string): Promise<PlaybackTrack[]> {
  const { data } = await axiosApi.get<PlaybackTrack[]>('/playback', { params: { from, to, icao } });
  return data;
}

/** Stored flights with this callsign in the last 7 days, newest first */
export async function fetchFlights(callsign: string): Promise<FlightSummary[]> {
  const { data } = await axiosApi.get<FlightSummary[]>('/flights', { params: { callsign } });
  return data;
}

/** Every stored flight of an aircraft, newest first */
export async function fetchAircraftFlights(icao: string): Promise<FlightSummary[]> {
  const { data } = await axiosApi.get<FlightSummary[]>('/flights', { params: { icao } });
  return data;
}
