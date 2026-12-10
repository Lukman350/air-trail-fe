// The loaded history of the playback, in chunks the backend allows
import { fetchPlayback } from './api';
import { mergeTracks, type PlaybackTrack } from './model/playback';

const CHUNK = 10 * 60_000; // the backend allows at most 15 minutes
export const BEFORE = 2 * 60_000; // points before the start, to interpolate from
export const PREFETCH = 3 * 60_000;

// Loaded history, by ICAO address
let loadedTracks = new Map<string, PlaybackTrack>();
let loadedStart = 0;
let loadedEnd = 0;
let loading = false;
let session = 0;

/** Loads a chunk from from on, up to end and now; of one aircraft when icao is set. */
export async function load(from: number, end: number, icao?: string) {
  const to = Math.min(from + CHUNK, end, Date.now());
  const id = session;

  loading = true;
  try {
    const data = await fetchPlayback(from, to, icao);
    // Another time may have been chosen while this was loading
    if (id !== session) return;
    // An older backend ignores icao
    mergeTracks(loadedTracks, icao ? data.filter((track) => track.icaoAddress === icao) : data);
    loadedEnd = to;
  } catch (err) {
    console.warn('Failed to load playback', err);
  } finally {
    if (id === session) loading = false;
  }
}

/** Forgets what is loaded and loads from time on. */
export function reload(time: number, end: number, icao?: string) {
  forget();
  loading = false;
  loadedStart = loadedEnd = time - BEFORE;
  load(loadedEnd, end, icao);
}

/** Forgets what is loaded; answers still on their way are ignored. */
export function forget() {
  session++;
  loadedTracks = new Map();
}

export const tracks = () => loadedTracks;

export const loaded = () => ({ start: loadedStart, end: loadedEnd, loading });
