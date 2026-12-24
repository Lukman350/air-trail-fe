import { create } from 'zustand';
import { useClickedPlane, setPlaybackPath } from '@/features/flight';
import { useCat021, connectTraffic, disconnectTraffic } from '@/features/traffic';
import type { Cat021 } from '@/features/traffic/model/cat021';
import { fetchFlights } from './api';
import { clearMap, startClock, stopClock } from './clock';
import { BEFORE, forget, loaded, reload } from './loader';
import type { FlightSummary } from './model/playback';
import type { PlaybackLink } from './model/playbackLink';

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
  /** Starts the playback of a link. name is what the link calls the aircraft. */
  openLink: (link: PlaybackLink, name?: string) => void;
  stop: () => void;
  setPlaying: (playing: boolean) => void;
  setSpeed: (speed: number) => void;
  /** Moves the clock, between begin and end. */
  seek: (time: number) => void;
}

let seekTimer: ReturnType<typeof setTimeout> | undefined;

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
      const data = await fetchFlights(query);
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
    stopClock();
    clearTimeout(seekTimer);
    clearMap();

    set({ active: true, playing: true, time, begin: time, end, icao });
    reload(time, end, icao);
    startClock();
  },
  openLink: ({ from, to, at, icao }, name) => {
    const only = icao ? { icao, callsign: name || icao } : null;
    set({ from, to, only, query: only?.callsign ?? '' });
    get().start(from, to, icao);
    if (at > from) get().seek(at);
  },
  stop: () => {
    forget();
    clearTimeout(seekTimer);
    stopClock();
    set({ active: false, playing: false });
    clearMap();
    setPlaybackPath(null);
    connectTraffic();
  },
  setPlaying: (playing) => set({ playing }),
  setSpeed: (speed) => set({ speed }),
  seek: (time) => {
    const { begin, end, icao } = get();
    const target = Math.min(Math.max(time, begin), end);
    set({ time: target });
    clearTimeout(seekTimer);
    // Outside what is loaded: load where the slider stops, not at every step of a drag
    const { start, end: loadedEnd } = loaded();
    if (target < start + BEFORE || target > loadedEnd) seekTimer = setTimeout(reload, 300, target, end, icao);
  },
}));

export default usePlayback;
