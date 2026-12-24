import type { Cat021 } from './cat021';

export type StreamStatus = 'connecting' | 'live' | 'delayed' | 'lost';

/** When the stream was opened, and when its last message came. */
export interface StreamTimes {
  startedAt: number;
  messageAt?: number;
}

// A message comes at least every 5 s
const MAX_SILENCE = 10_000;
// The newest ADS-B position is normally at most 5 s old (2026-12-24)
const MAX_ADSB_AGE = 30_000;

/** Whether the map shows live traffic. Delayed means that the server answers but gets no ADS-B itself, the main source. */
export function getStreamStatus({ startedAt, messageAt }: StreamTimes, aircrafts: Cat021[], now = Date.now()): StreamStatus {
  if (now - (messageAt ?? startedAt) > MAX_SILENCE) return 'lost';
  if (!messageAt) return 'connecting';

  const fresh = aircrafts.some(({ asterixType, positionTimeMs }) => asterixType === 'Cat021' && now - (positionTimeMs ?? 0) <= MAX_ADSB_AGE);

  return fresh ? 'live' : 'delayed';
}
