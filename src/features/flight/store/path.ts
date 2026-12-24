import useClickedPlane from './selection';
import { DRAW_DELAY } from '@/features/traffic/model/interpolator';
import type { Cat021 } from '@/features/traffic/model/cat021';
import pathLayer from '../map/pathLayer';
import type { PathPoint } from '../model/path';
import { fetchPath } from '../api';
import { flightLevelToMeters } from '@/shared/lib/geo';

// The path of the clicked aircraft, oldest point first
let selected: string | undefined;
let points: PathPoint[] = [];
// During playback the path comes from the playback, not from /tracks
let playback = false;
let loadedAt = 0;

// The backend smooths radar points a minute after they came in
const RADAR_RELOAD = 30_000;

const lastTime = (list: PathPoint[]) => list.at(-1)?.[3] ?? 0;

function setPoints(next: PathPoint[]) {
  points = next;
  useClickedPlane.setState({ path: points });
  pathLayer.setPath(points.map(([longitude, latitude, flightLevel, time]) => [longitude, latitude, flightLevelToMeters(flightLevel), time]));
}

/** Loads the path the clicked aircraft has flown so far. */
export async function loadPath() {
  const icaoAddress = selected;

  if (!icaoAddress || playback) return;

  loadedAt = Date.now();

  try {
    const data = await fetchPath(icaoAddress);

    // Another aircraft may have been clicked while this was loading
    if (icaoAddress !== selected) return;

    // Leave out points that an aircraft that is drawn late has not reached yet
    const isLate = ['Cat062', 'Cat048'].includes(useClickedPlane.getState().plane?.asterixType ?? '');
    const history = isLate ? data.filter((point) => point[3] < Date.now() - DRAW_DELAY) : data;

    // Live points may have come in too
    setPoints([...history, ...points.filter((point) => point[3] > lastTime(history))]);
  } catch (err) {
    console.warn('Failed to load flight path', err);
  }
}

/** Shows a path from the playback, or with null goes back to the live path. */
export function setPlaybackPath(next: PathPoint[] | null) {
  playback = !!next;
  setPoints(next ?? []);
  if (!next) loadPath();
}

/** Extends the path. The backend decides which reports become path points. */
export function updatePath(report: Cat021, delay: number) {
  if (report.icaoAddress !== selected) return;
  if (report.asterixType === 'Cat048' && Date.now() - loadedAt > RADAR_RELOAD) loadPath();
  if (!report.pathTimeMs) return;

  // On the ground and with radar the aircraft is drawn late, and its path must not run ahead of it
  if (delay) setTimeout(addPoint, delay, report);
  else addPoint(report);
}

function addPoint({ icaoAddress, longitude, latitude, flightLevel, pathTimeMs, onGround }: Cat021) {
  if (icaoAddress === selected && pathTimeMs && pathTimeMs > lastTime(points)) {
    const gap = pathTimeMs - lastTime(points);

    setPoints([...points, [longitude, latitude, flightLevel ?? 0, pathTimeMs]]);

    // It may have been parked; the backend knows where the new flight starts, and how it left its gate
    if (points.length > 1 && gap > (onGround ? 2 : 20) * 60_000) loadPath();
  }
}

useClickedPlane.subscribe(({ plane }) => {
  if (plane?.icaoAddress === selected) return;

  selected = plane?.icaoAddress;
  setPoints([]);
  loadPath();
});
