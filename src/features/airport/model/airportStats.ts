/** What was received of an airport's traffic in 24 hours, from GET /airport_stats. Times in unix ms. */
export interface AirportStats {
  /** Oldest first. Of the last 24 hours, the last one is still going on. */
  hours: { from: number; arrivals: number; departures: number }[];
  /** Most used first */
  runways: { name: string; arrivals: number; departures: number; inUse: boolean }[];
  /** Newest first */
  goArounds: { icaoAddress: string; callsign: string; runway: string; time: number }[];
  /** Median minutes from landing to stand, and from stand to take-off. Only where there is a ground radar. */
  taxiIn: number | null;
  taxiOut: number | null;
}

/** The date such as 2026-12-24 at a time in unix ms, in a time zone or else the browser's. */
export const dateAt = (time: number, timeZone?: string) => new Date(time).toLocaleDateString('sv-SE', { timeZone });

export const addDays = (date: string, days: number) => new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);

/**
 * Midnight of a date in a time zone, in unix ms.
 * shortcut: an hour off on the days that summer time starts or ends, which Indonesia does not have.
 */
export function startOfDay(date: string, timeZone?: string) {
  const utc = Date.parse(`${date}T00:00Z`);
  // The zone's clock at that moment, read as if it were UTC, is ahead by the zone's offset
  const there = Date.parse(`${new Date(utc).toLocaleString('sv-SE', { timeZone }).replace(' ', 'T')}Z`);

  return utc - (there - utc);
}
