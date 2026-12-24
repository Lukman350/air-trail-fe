/** Another aircraft that is close, or will be within two minutes when both fly straight on. */
export interface Near {
  icaoAddress: string;
  /** Nautical miles and feet between them now */
  distance: number;
  height: number;
  /** Nautical miles at the closest moment ahead, and the seconds until then; 0 when that is now */
  closest: number;
  seconds: number;
}

/** A live track, as the backend sends it over the WebSocket. */
export interface Cat021 {
  asterixType: string;
  sac: number;
  sic: number;
  sacSicName: string;
  systemTrackID: string;
  timeOfMessage: number;
  flightLevel: number;
  /** Squawk, such as "7700". Not in every report. */
  mode3A?: string | null;
  callsign: string;
  icaoAddress: string;
  speed: number;
  heading: number;
  firIcao: string;
  firName: string;
  fpDep: string;
  fpDest: string;
  fpRoute: string;
  aircraftType: string;
  registration: string;
  updateTimestamp: Date;
  updateDelete: string;
  coordinates: number[];
  latitude: number;
  longitude: number;
  /** Seen on the ground by the airport's ground radar. */
  onGround?: boolean;
  /** An airport vehicle, not an aircraft. */
  vehicle?: boolean;
  /** Flying laps, or just broke off its approach. */
  maneuver?: 'holding' | 'goAround';
  /** Turning or holding, so without reports nobody knows where it goes. */
  circling?: boolean;
  /** Longitude and latitude of where an aircraft that no sensor sees usually flies. */
  destination?: [number, number];
  near?: Near;
  updateTimestampMs?: number;
  /** Age of the position when the server sent it. */
  positionAgeMs?: number;
  /** When the position was measured, on this browser's clock. */
  positionTimeMs?: number;
  /** Set when the backend stored this position as a point of the flight path. */
  pathTimeMs?: number;
}

/** One entry of a WebSocket message: a track, or an aircraft that is gone. */
export type Cat021Message = Cat021 | { icaoAddress: string; delete: true };

/** The area the client looks at; the backend keeps it but does not filter by it yet. */
export interface BBox {
  minLon: number;
  maxLon: number;
  minLat: number;
  maxLat: number;
}
