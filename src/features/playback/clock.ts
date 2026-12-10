// Moves the playback clock every frame and draws the aircraft at that time
import { useClickedPlane, setPlaybackPath } from '@/features/flight';
import { aircraftLayer, useCat021 } from '@/features/traffic';
import type { Cat021 } from '@/features/traffic/model/cat021';
import { PREFETCH, load, loaded, tracks } from './loader';
import { positionAt } from './model/playback';
import usePlayback from './store';

let frame = 0;
let lastFrame = 0;
let lastStore = 0;
let shown = new Set<string>();

function tick(now: number) {
  const state = usePlayback.getState();
  if (!state.active) return;
  const { end: loadedEnd, loading } = loaded();

  // History does not run ahead of what is loaded
  const time = state.playing ? Math.min(state.time + (now - lastFrame) * state.speed, Math.max(loadedEnd, state.time), state.end) : state.time;
  lastFrame = now;
  if (time !== state.time) usePlayback.setState({ time, playing: time < state.end });

  // Up to a minute ago: the backend may not have stored the last minute yet
  if (!loading && time > loadedEnd - PREFETCH && time <= loadedEnd && loadedEnd < Math.min(state.end, Date.now() - 60_000)) load(loadedEnd, state.end, state.icao);

  const planes: Cat021[] = [];
  for (const track of tracks().values()) {
    const point = positionAt(track.points, time);
    if (!point) continue;
    const [, longitude, latitude, flightLevel, speed, heading] = point;
    const plane = {
      asterixType: 'History',
      icaoAddress: track.icaoAddress,
      callsign: track.callsign,
      registration: track.registration ?? '',
      aircraftType: track.aircraftType ?? '',
      latitude,
      longitude,
      coordinates: [longitude, latitude],
      flightLevel,
      speed,
      heading,
      updateTimestamp: new Date(time),
    } as Cat021;
    planes.push(plane);
    aircraftLayer.put(plane);
  }

  const visible = new Set(planes.map((plane) => plane.icaoAddress));
  for (const icaoAddress of shown) if (!visible.has(icaoAddress)) aircraftLayer.remove(icaoAddress);
  shown = visible;

  // Once a second is enough for search, the sheet and the flight path
  if (now - lastStore > 1000) {
    lastStore = now;
    useCat021.setState({ aircrafts: Object.fromEntries(planes.map((plane) => [plane.icaoAddress, { current: plane }])) });
    const selected = useClickedPlane.getState().plane?.icaoAddress;
    const points = (selected && tracks().get(selected)?.points) || [];
    setPlaybackPath(points.filter((point) => point[0] <= time).map(([t, longitude, latitude, flightLevel]) => [longitude, latitude, flightLevel, t]));
  }

  frame = requestAnimationFrame(tick);
}

/** Runs the clock from now on; until the first chunk is in, it waits at the start time. */
export function startClock() {
  cancelAnimationFrame(frame);
  lastFrame = performance.now();
  frame = requestAnimationFrame(tick);
}

export function stopClock() {
  cancelAnimationFrame(frame);
}

/** Removes every aircraft, live or played back, from the map and the store. */
export function clearMap() {
  const { aircrafts } = useCat021.getState();
  for (const icaoAddress of [...Object.keys(aircrafts), ...shown]) aircraftLayer.remove(icaoAddress);
  shown = new Set();
  useCat021.setState({ aircrafts: {} });
}
