import useClickedPlane from '@/hooks/useClickedPlane';
import { aircraftLayer, useCat021, connectTraffic, disconnectTraffic } from '@/features/traffic';
import type { Cat021 } from '@/features/traffic/model/cat021';
import axiosApi from '@/shared/api/http';
import { mergeTracks, positionAt, type FlightSummary, type PlaybackTrack } from '@/utils/playback';
import { create } from 'zustand';
import { setPlaybackPath } from './flightPath';

interface PlaybackState {
  active: boolean;
  playing: boolean;
  /** The time shown on the map, unix ms */
  time: number;
  /** Where playback started and stops, unix ms */
  begin: number;
  end: number;
  /** Only this aircraft, when set */
  icao?: string;
  /** Seconds of history per second */
  speed: number;
  /** The panel's choices for the next start */
  from: number;
  to: number;
  only: { icao: string; callsign: string } | null;
  /** The flight number search */
  query: string;
  /** undefined before a search, null when it failed */
  flights?: FlightSummary[] | null;
  searching: boolean;
  setRange: (from: number, to: number) => void;
  /** Another flight number undoes the choice; an empty one plays back all aircraft. */
  setQuery: (query: string) => void;
  search: () => Promise<void>;
  /** Plays back only this flight's aircraft, over the flight's times. */
  choose: (flight: FlightSummary) => void;
  /** Searches this aircraft's flight number and chooses its flight. */
  pickFlight: (plane: Cat021) => Promise<void>;
  start: (from: number, to: number, icao?: string) => void;
  stop: () => void;
  setPlaying: (playing: boolean) => void;
  setSpeed: (speed: number) => void;
  /** Moves the clock, between begin and end. */
  seek: (time: number) => void;
}

const CHUNK = 10 * 60_000; // the backend allows at most 15 minutes
const BEFORE = 2 * 60_000; // points before the start, to interpolate from
const PREFETCH = 3 * 60_000;

// Loaded history, by ICAO address
let tracks = new Map<string, PlaybackTrack>();
let loadedStart = 0;
let loadedEnd = 0;
let seekTimer: ReturnType<typeof setTimeout> | undefined;
let loading = false;
let session = 0;
let frame = 0;
let lastFrame = 0;
let lastStore = 0;
let shown = new Set<string>();

async function load(from: number) {
  const { end, icao } = usePlayback.getState();
  const to = Math.min(from + CHUNK, end, Date.now());
  const id = session;

  loading = true;
  try {
    const { data } = await axiosApi.get<PlaybackTrack[]>('/playback', { params: { from, to, icao } });
    // Another time may have been chosen while this was loading
    if (id !== session) return;
    // An older backend ignores icao
    mergeTracks(tracks, icao ? data.filter((track) => track.icaoAddress === icao) : data);
    loadedEnd = to;
  } catch (err) {
    console.warn('Failed to load playback', err);
  } finally {
    if (id === session) loading = false;
  }
}

/** Forgets what is loaded and loads from time on. */
function reload(time: number) {
  session++;
  tracks = new Map();
  loading = false;
  loadedStart = loadedEnd = time - BEFORE;
  load(loadedEnd);
}

function tick(now: number) {
  const state = usePlayback.getState();
  if (!state.active) return;

  // History does not run ahead of what is loaded
  const time = state.playing ? Math.min(state.time + (now - lastFrame) * state.speed, Math.max(loadedEnd, state.time), state.end) : state.time;
  lastFrame = now;
  if (time !== state.time) usePlayback.setState({ time, playing: time < state.end });

  // Up to a minute ago: the backend may not have stored the last minute yet
  if (!loading && time > loadedEnd - PREFETCH && time <= loadedEnd && loadedEnd < Math.min(state.end, Date.now() - 60_000)) load(loadedEnd);

  const planes: Cat021[] = [];
  for (const track of tracks.values()) {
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
    const points = (selected && tracks.get(selected)?.points) || [];
    setPlaybackPath(points.filter((point) => point[0] <= time).map(([t, longitude, latitude, flightLevel]) => [longitude, latitude, flightLevel, t]));
  }

  frame = requestAnimationFrame(tick);
}

function clearMap() {
  const { aircrafts } = useCat021.getState();
  for (const icaoAddress of [...Object.keys(aircrafts), ...shown]) aircraftLayer.remove(icaoAddress);
  shown = new Set();
  useCat021.setState({ aircrafts: {} });
}

const usePlayback = create<PlaybackState>()((set, get) => ({
  active: false,
  playing: false,
  time: 0,
  begin: 0,
  end: 0,
  speed: 10,
  from: Date.now() - 60 * 60_000,
  to: Date.now() - 30 * 60_000,
  only: null,
  query: '',
  searching: false,
  setRange: (from, to) => set({ from, to }),
  setQuery: (query) => set({ query, only: null, flights: undefined }),
  search: async () => {
    const query = get().query.trim();
    if (!query) return;
    set({ searching: true });
    try {
      const { data } = await axiosApi.get<FlightSummary[]>('/flights', { params: { callsign: query } });
      // Another flight number may have been typed meanwhile
      if (query === get().query.trim()) set({ flights: data });
    } catch {
      if (query === get().query.trim()) set({ flights: null });
    } finally {
      set({ searching: false });
    }
  },
  // The list closes; From and To show the choice
  choose: (flight) => set({ only: { icao: flight.icaoAddress, callsign: flight.callsign }, from: flight.from, to: flight.to + 1000, flights: undefined }),
  pickFlight: async (plane) => {
    const callsign = plane.callsign?.trim() ?? '';
    // Without a callsign there is nothing to search; the address still filters
    set({ query: callsign || plane.icaoAddress, flights: undefined, only: { icao: plane.icaoAddress, callsign: callsign || plane.icaoAddress } });
    const { path, plane: selected } = useClickedPlane.getState();
    // Until the search answers: live, the path is the latest flight; in playback only the part played so far
    if (!get().active && selected?.icaoAddress === plane.icaoAddress && path.length > 1) set({ from: path[0][3], to: path.at(-1)![3] + 1000 });
    if (!callsign) return;

    await get().search();
    const { flights, active, time, only } = get();
    const own = flights?.filter((flight) => flight.icaoAddress === plane.icaoAddress) ?? [];
    // The newest, or in playback the one being played; not another aircraft with the same callsign
    const flight = (active && own.find((f) => f.from <= time && time <= f.to + 60_000)) || own[0];
    if (flight && only?.icao === plane.icaoAddress) get().choose(flight);
  },
  start: (time, end, icao) => {
    if (!get().active) {
      disconnectTraffic();
      useCat021.getState().stopInterpolation();
    }
    cancelAnimationFrame(frame);
    clearTimeout(seekTimer);
    clearMap();

    set({ active: true, playing: true, time, begin: time, end, icao });
    reload(time);
    // Until the first chunk is in, the clock waits at time
    lastFrame = performance.now();
    frame = requestAnimationFrame(tick);
  },
  stop: () => {
    session++;
    clearTimeout(seekTimer);
    cancelAnimationFrame(frame);
    set({ active: false, playing: false });
    clearMap();
    tracks = new Map();
    setPlaybackPath(null);
    connectTraffic();
  },
  setPlaying: (playing) => set({ playing }),
  setSpeed: (speed) => set({ speed }),
  seek: (time) => {
    const { begin, end } = get();
    const target = Math.min(Math.max(time, begin), end);
    set({ time: target });
    clearTimeout(seekTimer);
    // Outside what is loaded: load where the slider stops, not at every step of a drag
    if (target < loadedStart + BEFORE || target > loadedEnd) seekTimer = setTimeout(reload, 300, target);
  },
}));

export default usePlayback;
