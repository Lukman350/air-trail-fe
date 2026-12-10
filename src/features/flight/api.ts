// Backend calls of the selected flight. axios rejects on 404, which callers treat as "no data".
import axiosApi from '@/shared/api/http';
import type { AftnResponse, JetPhotoImage, JetPhotosResponse } from './model/aftn';
import type { PathPoint } from './model/path';
import type { Waypoint } from './model/waypoint';

export async function fetchJetPhotos(registration: string): Promise<JetPhotoImage[]> {
  const { data } = await axiosApi.get<JetPhotosResponse>('/jet_photos', { params: { reg: registration } });
  return data.Images ?? [];
}

export async function fetchAftn(callsign: string): Promise<AftnResponse> {
  const { data } = await axiosApi.get<AftnResponse>(`${encodeURIComponent(callsign)}/aftn`);
  return data;
}

/** ICAO codes of the airports this callsign usually flies between */
export async function fetchUsualRoute(callsign: string): Promise<string[]> {
  const { data } = await axiosApi.get<string[]>(`${encodeURIComponent(callsign)}/route`);
  return data;
}

export async function fetchPath(icao: string): Promise<PathPoint[]> {
  const { data } = await axiosApi.get<PathPoint[]>('/tracks', { params: { icao } });
  return data;
}

export async function fetchWaypoints(): Promise<Waypoint[]> {
  const { data } = await axiosApi.get<Waypoint[]>('/waypoints');
  return data;
}
