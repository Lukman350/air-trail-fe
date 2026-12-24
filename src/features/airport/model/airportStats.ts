/** What was received of an airport's traffic in the last 24 hours, from GET /airport_stats. Times in unix ms. */
export interface AirportStats {
  /** 24 whole hours, oldest first; the last one is still going on */
  hours: { from: number; arrivals: number; departures: number }[];
  /** Most used first */
  runways: { name: string; arrivals: number; departures: number; inUse: boolean }[];
  /** Newest first */
  goArounds: { icaoAddress: string; callsign: string; runway: string; time: number }[];
  /** Median minutes from landing to stand, and from stand to take-off. Only where there is a ground radar. */
  taxiIn: number | null;
  taxiOut: number | null;
}
