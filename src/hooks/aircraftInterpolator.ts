import type { Cat021 } from '@/services/useCat021';
import { destinationPoint } from '@/utils/geo';

const KNOTS_TO_MPS = 0.514444;

// Every update redraws the whole map. 30 a second looks smooth and leaves the GPU room for panning.
const FRAME_INTERVAL = 1000 / 30;

interface Position {
  latitude: number;
  longitude: number;
  flightLevel: number;
  heading: number;
}

interface AircraftState {
  report: Cat021;
  receivedAt: number;
  /** Distance between the drawn and the predicted position when the report came in. Fades to zero. */
  offset: Position;
}

interface InterpolatorConfig {
  /** How long a correction towards a new report takes. A newer report restarts it. */
  correctionDuration?: number;
  /** Report an aircraft as gone after this long without updates. */
  timeoutDuration?: number;
  /** Jump instead of gliding when a correction is larger than this, in degrees. */
  maxPositionJump?: number;
}

/**
 * An aircraft is gone when its position is older than this. Same limits as maxAge in the backend.
 * Below 3,000 ft reports come every few seconds, so silence means it landed and must not fly on.
 * The ground radar is silent about parked aircraft for longer.
 */
const getMaxPositionAge = ({ flightLevel, onGround }: Cat021) => (!onGround && (flightLevel ?? 0) < 30 ? 20000 : 120000);

// On the ground things stop and turn at any moment. The ground radar reports every 6 s.
const MAX_GROUND_PREDICTION = 12000;

const NO_OFFSET: Position = { latitude: 0, longitude: 0, flightLevel: 0, heading: 0 };

/**
 * Moves aircraft continuously: each frame predicts the position from the last report's speed and
 * heading. A new report never makes the aircraft jump; the difference is blended away.
 */
export class Cat021Interpolator {
  private aircraftStates: Map<string, AircraftState> = new Map();
  private animationFrame: number | null = null;
  private isRunning = false;
  private lastFrame = -Infinity;
  private updateCallback: ((icaoAddress: string, data: Partial<Cat021>) => void) | null = null;
  private timeoutCallback: ((icaoAddress: string) => void) | null = null;

  private config: Required<InterpolatorConfig> = {
    correctionDuration: 8000,
    timeoutDuration: 30000,
    maxPositionJump: 0.1,
  };

  constructor(config?: InterpolatorConfig) {
    this.config = { ...this.config, ...config };
  }

  updateAircraft(icaoAddress: string, report: Cat021): void {
    const now = Date.now();
    const previous = this.aircraftStates.get(icaoAddress);
    const next: AircraftState = { report, receivedAt: now, offset: NO_OFFSET };

    if (previous) {
      const drawn = this.positionAt(previous, now);
      const predicted = this.positionAt(next, now);
      const latitude = drawn.latitude - predicted.latitude;
      const longitude = drawn.longitude - predicted.longitude;

      if (Math.abs(latitude) <= this.config.maxPositionJump && Math.abs(longitude) <= this.config.maxPositionJump) {
        next.offset = {
          latitude,
          longitude,
          flightLevel: drawn.flightLevel - predicted.flightLevel,
          // shortest way round, between -180 and 180
          heading: ((drawn.heading - predicted.heading + 540) % 360) - 180,
        };
      }
    }

    this.aircraftStates.set(icaoAddress, next);
  }

  start(callback: (icaoAddress: string, data: Partial<Cat021>) => void, onTimeout: (icaoAddress: string) => void): void {
    if (this.isRunning) {
      console.warn('[Cat021Interpolator] Already running');
      return;
    }

    this.isRunning = true;
    this.updateCallback = callback;
    this.timeoutCallback = onTimeout;
    this.animationFrame = requestAnimationFrame(this.animate);
  }

  stop(): void {
    this.isRunning = false;
    if (this.animationFrame !== null) {
      cancelAnimationFrame(this.animationFrame);
      this.animationFrame = null;
    }
  }

  removeAircraft(icaoAddress: string): void {
    this.aircraftStates.delete(icaoAddress);
  }

  clear(): void {
    this.aircraftStates.clear();
  }

  private animate = (frameTime: number): void => {
    if (!this.isRunning) return;

    this.animationFrame = requestAnimationFrame(this.animate);

    // A few ms of tolerance, so a 60 Hz screen does not drop to 20
    if (frameTime - this.lastFrame < FRAME_INTERVAL - 4) return;

    this.lastFrame = frameTime;
    const now = Date.now();

    this.aircraftStates.forEach((state, icaoAddress) => {
      const positionAge = now - (state.report.positionTimeMs ?? state.receivedAt);

      if (now - state.receivedAt > this.config.timeoutDuration || positionAge > getMaxPositionAge(state.report)) {
        this.aircraftStates.delete(icaoAddress);
        this.timeoutCallback?.(icaoAddress);
        return;
      }

      const position = this.positionAt(state, now);
      this.updateCallback?.(icaoAddress, { ...position, coordinates: [position.longitude, position.latitude] });
    });
  };

  private positionAt({ report, receivedAt, offset }: AircraftState, now: number): Position {
    let { latitude, longitude } = report;

    if (report.speed && report.heading != null) {
      const elapsed = Math.min(now - (report.positionTimeMs ?? receivedAt), report.onGround ? MAX_GROUND_PREDICTION : Infinity);
      [latitude, longitude] = destinationPoint(latitude, longitude, report.heading, (report.speed * KNOTS_TO_MPS * elapsed) / 1000);
    }

    // Smoothstep from 1 to 0, so a correction starts and ends without a change in speed
    const t = Math.min((now - receivedAt) / this.config.correctionDuration, 1);
    const remaining = 1 - t * t * (3 - 2 * t);

    return {
      latitude: latitude + offset.latitude * remaining,
      longitude: longitude + offset.longitude * remaining,
      flightLevel: (report.flightLevel ?? 0) + offset.flightLevel * remaining,
      heading: ((report.heading ?? 0) + offset.heading * remaining + 360) % 360,
    };
  }
}
