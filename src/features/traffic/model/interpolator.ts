import type { Cat021 } from './cat021';
import { bearing, destinationPoint, distance, toRad } from '@/shared/lib/geo';

const KNOTS_TO_MPS = 0.514444;

// Every update redraws the whole map. 30 a second looks smooth and leaves the GPU room for panning.
const FRAME_INTERVAL = 1000 / 30;

interface Position {
  latitude: number;
  longitude: number;
  flightLevel: number;
  heading: number;
}

interface TrailPoint {
  time: number;
  latitude: number;
  longitude: number;
}

interface AircraftState {
  report: Cat021;
  /** Recent positions, oldest first. The last one is the report. */
  trail: TrailPoint[];
  /** How far behind the aircraft was drawn when the report came in. */
  delay: number;
  /** Whether the delay grows: while landing and taxiing, not during takeoff. */
  isDelayed: boolean;
  /** Drawn heading on the ground. The ground radar's own heading is wrong at low speed. */
  groundHeading?: number;
  /** Degrees a second, to the right. Only in the air. */
  turnRate: number;
  /** The turn between the last two headings. For radar it only becomes turnRate once confirmed. */
  measuredTurn: number;
  receivedAt: number;
  /** Distance between the drawn and the predicted position when the report came in. Fades to zero. */
  offset: Position;
  /** Length of the offset in metres. */
  offsetDistance: number;
}

interface InterpolatorConfig {
  /** How long a correction towards a new report takes. A newer report restarts it. */
  correctionDuration?: number;
  /** Report an aircraft as gone after this long without updates. */
  timeoutDuration?: number;
  /** Jump instead of gliding when a correction is larger than this, in degrees. */
  maxPositionJump?: number;
  /** When false, things on the ground stand still and jump to each new position. */
  animateGround?: boolean;
}

/**
 * An aircraft is gone when its position is older than this. Same limits as maxAge in the backend.
 * Below 3,000 ft reports come every few seconds, so silence means it landed and must not fly on.
 * The ground radar is silent about parked aircraft for longer.
 */
const getMaxPositionAge = ({ flightLevel, onGround }: Cat021) => (!onGround && (flightLevel ?? 0) < 30 ? 20000 : 120000);

/**
 * On the ground things stop and turn at any moment, so a prediction is often wrong. They are drawn
 * this long ago instead, between positions that are already known. A position is up to 7 s old
 * before the next one arrives.
 */
export const GROUND_DELAY = 8000;
// Knots. Faster than this it is on a runway, where prediction works and a delay would be far behind.
const MAX_DELAYED_SPEED = 30;
// The delay grows by half a second a second during landing, so the aircraft brakes instead of jumping
// back. During takeoff it shrinks.
const DELAY_RATE = 0.5;
// Ground positions are averaged over this time before and after, which rounds corners and braking
const SMOOTHING = 2000;
// Metres in twice that time. Below it, the heading stays as it is.
const MIN_MOVE = 3;
// Knots. Slower than this, the heading from the backend is the last one it saw while moving.
const MIN_HEADING_SPEED = 3;
// Ground positions jump around by 11 to 24 m, also when parked. The drawn position follows as if
// pulled by a rope of this many metres, so small jumps do not move it.
const ROPE_LENGTH = 15;
// Degrees a millisecond
const MAX_TURN_RATE = 25 / 1000;

// Seconds that a turn is expected to go on after the last report
const TURN_DURATION = 12;
// Degrees a second. Airliners turn at 3 at most; more is a wrong heading.
const MAX_AIR_TURN_RATE = 4;
// A wrong heading is more visible than a wrong position, so it is corrected faster
const HEADING_CORRECTION = 3000;
// Radar positions weave hundreds of metres around a straight flight. Corrected faster, the aircraft
// visibly slides sideways.
const RADAR_CORRECTION = 15000;
// Metres a second. Another source can place an aircraft kilometres away; it then drifts there no faster than this.
const MAX_SLIDE = 40;

const NO_OFFSET: Position = { latitude: 0, longitude: 0, flightLevel: 0, heading: 0 };

/** Shortest way round from one heading to another, between -180 and 180. */
const turnTo = (from: number, to: number) => ((((to - from + 180) % 360) + 360) % 360) - 180;

/** How fast the aircraft turns, from its last two headings. Radar headings wobble, so there two turns in a row must agree. */
function getTurn(report: Cat021, time: number, previous?: AircraftState): Pick<AircraftState, 'turnRate' | 'measuredTurn'> {
  const none = { turnRate: 0, measuredTurn: 0 };

  if (!previous || report.onGround || report.heading == null || previous.report.heading == null || report.asterixType !== previous.report.asterixType) return none;

  const seconds = (time - previous.trail[previous.trail.length - 1].time) / 1000;

  // The same position again
  if (seconds < 0.5) return { turnRate: previous.turnRate, measuredTurn: previous.measuredTurn };

  const rate = turnTo(previous.report.heading, report.heading) / seconds;

  if (seconds > 20 || Math.abs(rate) > MAX_AIR_TURN_RATE) return none;
  if (report.asterixType !== 'Cat048') return { turnRate: rate, measuredTurn: rate };

  const before = previous.measuredTurn;
  const slowest = Math.abs(before) < Math.abs(rate) ? before : rate;

  return { turnRate: before * rate > 0 ? slowest : 0, measuredTurn: rate };
}

/** Moving, the drawn heading follows the movement. Standing, it is the backend's, which remembers more. */
const getGroundHeading = ({ speed, heading }: Cat021, drawn?: number) => (heading != null && (drawn === undefined || speed < MIN_HEADING_SPEED) ? heading : (drawn ?? 0));

function extendTrail(trail: TrailPoint[], { latitude, longitude, onGround }: Cat021, time: number) {
  const last = trail.at(-1);

  // The backend repeats a position until there is a newer one; its time then differs by some network delay
  if (last && time - last.time < 500) return trail;

  if (last && onGround) {
    const pull = Math.max(0, 1 - ROPE_LENGTH / distance(last.latitude, last.longitude, latitude, longitude));

    latitude = last.latitude + (latitude - last.latitude) * pull;
    longitude = last.longitude + (longitude - last.longitude) * pull;
  }

  return [...trail.filter((point) => time - point.time < 40000), { time, latitude, longitude }];
}

/**
 * Moves aircraft continuously: each frame predicts the position from the last report's speed,
 * heading and turn. A new report never makes the aircraft jump; the difference is blended away.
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
    animateGround: true,
  };

  constructor(config?: InterpolatorConfig) {
    this.config = { ...this.config, ...config };
  }

  updateAircraft(icaoAddress: string, report: Cat021): void {
    const now = Date.now();
    const previous = this.aircraftStates.get(icaoAddress);
    const time = report.positionTimeMs ?? now;
    const next: AircraftState = {
      report,
      ...getTurn(report, time, previous),
      receivedAt: now,
      offset: NO_OFFSET,
      offsetDistance: 0,
      trail: extendTrail(previous?.trail ?? [], report, time),
      // Fast on the ground radar: braking is a landing, anything else a takeoff
      isDelayed:
        report.asterixType === 'Cat062' &&
        (report.flightLevel ?? 0) < 5 &&
        (!!report.vehicle || report.speed < MAX_DELAYED_SPEED || (!!previous && (report.speed < previous.report.speed || (report.speed === previous.report.speed && previous.isDelayed)))),
      delay: previous ? this.delayAt(previous, now) : report.onGround ? GROUND_DELAY : 0,
      groundHeading: report.onGround ? getGroundHeading(report, previous && (previous.groundHeading ?? this.positionAt(previous, now).heading)) : undefined,
    };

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
          heading: turnTo(predicted.heading, previous.groundHeading ?? drawn.heading),
        };
        next.offsetDistance = distance(predicted.latitude, predicted.longitude, drawn.latitude, drawn.longitude);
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

  /** Where the aircraft is drawn now, which can be km from its last report while a correction fades. */
  getPosition(icaoAddress: string): { latitude: number; longitude: number } | undefined {
    const state = this.aircraftStates.get(icaoAddress);

    if (!state) return undefined;

    const { latitude, longitude } = this.positionAt(state, Date.now());

    return { latitude, longitude };
  }

  /** How many ms ago the drawn position was. */
  getDelay(icaoAddress: string): number {
    const state = this.aircraftStates.get(icaoAddress);

    return state ? this.delayAt(state, Date.now()) : 0;
  }

  clear(): void {
    this.aircraftStates.clear();
  }

  private animate = (frameTime: number): void => {
    if (!this.isRunning) return;

    this.animationFrame = requestAnimationFrame(this.animate);

    // A few ms of tolerance, so a 60 Hz screen does not drop to 20
    if (frameTime - this.lastFrame < FRAME_INTERVAL - 4) return;

    const frameDuration = Math.min(frameTime - this.lastFrame, 1000);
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

      if (state.groundHeading !== undefined) {
        const turn = turnTo(state.groundHeading, this.directionAt(state, now) ?? state.groundHeading);
        const maxTurn = this.config.animateGround ? MAX_TURN_RATE * frameDuration : 180;

        state.groundHeading = (state.groundHeading + Math.max(-maxTurn, Math.min(maxTurn, turn)) + 360) % 360;
        position.heading = state.groundHeading;
      }

      this.updateCallback?.(icaoAddress, { ...position, coordinates: [position.longitude, position.latitude] });
    });
  };

  private delayAt({ isDelayed, receivedAt, delay }: AircraftState, now: number) {
    if (!this.config.animateGround) return 0;

    const elapsed = now - receivedAt;

    return isDelayed ? Math.min(delay + elapsed * DELAY_RATE, GROUND_DELAY) : Math.max(delay - elapsed * DELAY_RATE, 0);
  }

  /** Where the aircraft was at a time, or will be when that is after its last report. */
  private locate({ report, trail, turnRate }: AircraftState, time: number, maxPrediction: number): [number, number] {
    const next = trail.findIndex((point) => point.time > time);

    if (next === 0) return [trail[0].latitude, trail[0].longitude];

    if (next > 0) {
      const [from, to] = [trail[next - 1], trail[next]];
      const t = (time - from.time) / (to.time - from.time);

      return [from.latitude + (to.latitude - from.latitude) * t, from.longitude + (to.longitude - from.longitude) * t];
    }

    const last = trail[trail.length - 1];

    if (!report.speed || report.heading == null) return [last.latitude, last.longitude];

    const speed = report.speed * KNOTS_TO_MPS;
    const seconds = Math.min(time - last.time, maxPrediction) / 1000;
    const turning = Math.min(seconds, TURN_DURATION);
    const turn = turnRate * turning;
    // The straight line between the ends of the curve is a bit shorter than the curve
    const halfTurn = toRad(turn / 2);
    const chord = speed * turning * (halfTurn ? Math.sin(halfTurn) / halfTurn : 1);
    const end = destinationPoint(last.latitude, last.longitude, report.heading + turn / 2, chord);

    return destinationPoint(...end, report.heading + turn, speed * (seconds - turning));
  }

  /** Direction of movement on the ground, or undefined when standing still. */
  private directionAt(state: AircraftState, now: number) {
    if (!this.config.animateGround) {
      const [last, previous] = [...state.trail].reverse();

      if (!previous || distance(previous.latitude, previous.longitude, last.latitude, last.longitude) < MIN_MOVE) return undefined;

      return bearing(previous.latitude, previous.longitude, last.latitude, last.longitude);
    }

    const delay = this.delayAt(state, now);
    const from = this.locate(state, now - delay - SMOOTHING, GROUND_DELAY - delay);
    const to = this.locate(state, now - delay + SMOOTHING, GROUND_DELAY - delay);
    if (distance(...from, ...to) < MIN_MOVE) return undefined;

    return bearing(...from, ...to);
  }

  private positionAt(state: AircraftState, now: number): Position {
    const { report, receivedAt, offset, offsetDistance } = state;

    if (report.onGround && !this.config.animateGround) {
      const { latitude, longitude } = state.trail[state.trail.length - 1];

      return { latitude, longitude, flightLevel: report.flightLevel ?? 0, heading: state.groundHeading ?? report.heading ?? 0 };
    }

    const delay = this.delayAt(state, now);
    const maxPrediction = report.onGround ? GROUND_DELAY - delay : Infinity;
    let [latitude, longitude] = this.locate(state, now - delay, maxPrediction);

    if (report.onGround) {
      const points = [-1, -0.5, 0.5, 1].map((part) => this.locate(state, now - delay + part * SMOOTHING, maxPrediction));

      latitude = points.reduce((sum, point) => sum + point[0], latitude) / 5;
      longitude = points.reduce((sum, point) => sum + point[1], longitude) / 5;
    }

    // Smoothstep from 1 to 0, so a correction starts and ends without a change in speed
    const duration = report.asterixType === 'Cat048' ? RADAR_CORRECTION : this.config.correctionDuration;
    const t = Math.min((now - receivedAt) / duration, 1);
    const slid = (MAX_SLIDE * (now - receivedAt)) / 1000;
    const remaining = Math.max(1 - t * t * (3 - 2 * t), offsetDistance ? 1 - slid / offsetDistance : 0);
    const seconds = (now - state.trail[state.trail.length - 1].time) / 1000;
    const heading = (report.heading ?? 0) + state.turnRate * Math.max(0, Math.min(seconds, TURN_DURATION));
    const headingRemaining = Math.max(0, 1 - (now - receivedAt) / HEADING_CORRECTION);

    return {
      latitude: latitude + offset.latitude * remaining,
      longitude: longitude + offset.longitude * remaining,
      flightLevel: (report.flightLevel ?? 0) + offset.flightLevel * remaining,
      heading: (heading + offset.heading * headingRemaining + 720) % 360,
    };
  }
}
