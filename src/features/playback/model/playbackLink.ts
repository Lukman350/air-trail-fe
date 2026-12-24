/** What a link to a playback holds, times in unix ms: ?from=…&to=…&at=…&icao=8a0448 */
export interface PlaybackLink {
  from: number;
  to: number;
  /** Where the clock starts */
  at: number;
  /** Only this aircraft, when set */
  icao?: string;
}

// The latest time a Date can hold
const MAX_TIME = 8.64e15;
const KEYS = ['from', 'to', 'at', 'icao'] as const;

/** The playback in an address, or undefined when there is none or it makes no sense. */
export function readPlaybackLink(url: URL, now = Date.now()): PlaybackLink | undefined {
  const [from, to, at] = ['from', 'to', 'at'].map((key) => Number(url.searchParams.get(key)));
  const icao = url.searchParams.get('icao')?.toLowerCase();

  if (!(from > 0 && from < to && from < now && to <= MAX_TIME)) return undefined;

  return { from, to, at: at >= from && at <= to ? at : from, icao: icao && /^[0-9a-f]{6}$/.test(icao) ? icao : undefined };
}

/** The address with this playback, or without any. */
export function withPlayback(url: URL, link?: PlaybackLink) {
  const next = new URL(url);

  for (const key of KEYS) {
    const value = link?.[key];
    if (value === undefined) next.searchParams.delete(key);
    else next.searchParams.set(key, String(typeof value === 'number' ? Math.round(value) : value));
  }

  return next;
}
