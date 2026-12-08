import useClickedPlane from '@/hooks/useClickedPlane';
import pathLayer from '@/lib/map/layer/pathLayer';
import axiosApi from '@/utils/axiosApi';
import { flightLevelToMeters } from '@/utils/geo';
import type { Cat021 } from './useCat021';

/** [longitude, latitude, flightLevel, unixMs] */
type PathPoint = [number, number, number, number];

// The path of the clicked aircraft, oldest point first
let selected: string | undefined;
let points: PathPoint[] = [];

const lastTime = (list: PathPoint[]) => list.at(-1)?.[3] ?? 0;

function setPoints(next: PathPoint[]) {
  points = next;
  pathLayer.setPath(points.map(([longitude, latitude, flightLevel]) => [longitude, latitude, flightLevelToMeters(flightLevel)]));
}

/** Loads the path the clicked aircraft has flown so far. */
export async function loadPath() {
  const icaoAddress = selected;

  if (!icaoAddress) return;

  try {
    const { data } = await axiosApi.get<PathPoint[]>('/tracks', { params: { icao: icaoAddress } });

    // Another aircraft may have been clicked, and live points may have come in, while this was loading
    if (icaoAddress === selected) setPoints([...data, ...points.filter((point) => point[3] > lastTime(data))]);
  } catch (err) {
    console.warn('Failed to load flight path', err);
  }
}

/** Extends the path. The backend decides which reports become path points. */
export function updatePath({ icaoAddress, longitude, latitude, flightLevel, pathTimeMs }: Cat021) {
  if (icaoAddress === selected && pathTimeMs && pathTimeMs > lastTime(points)) {
    const gap = pathTimeMs - lastTime(points);

    setPoints([...points, [longitude, latitude, flightLevel ?? 0, pathTimeMs]]);

    // It may have been parked; the backend knows where the new flight starts
    if (points.length > 1 && gap > 20 * 60_000) loadPath();
  }
}

useClickedPlane.subscribe(({ plane }) => {
  if (plane?.icaoAddress === selected) return;

  selected = plane?.icaoAddress;
  setPoints([]);
  loadPath();
});
