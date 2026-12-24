import type { Cat021 } from './cat021';
import { bearing, courseTo, destinationPoint, distance, toRad } from '@/shared/lib/geo';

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
  /** Whether the delay grows: with radar, and while landing and taxiing, not during takeoff. */
  isDelayed: boolean;
  /** Drawn heading on the ground. The ground radar's own heading is wrong at low speed. */
  groundHeading?: number;
  /** Degrees a second, to the right. Only in the air. */
  turnRate: number;
  /** Flight levels a second, up. Only in the air. */
  climbRate: number;
  receivedAt: number;
  /** Distance between the drawn and the predicted position when the report came in. Fades to zero. */
  offset: Position;
  /** How fast the aircraft was still being moved by the previous correction, per ms. This one goes on from there. */
  drift: Position;
  /** How long the correction takes, in ms. */
  fadeDuration: number;
}

interface InterpolatorConfig {
  /**
   * How long a correction towards a new report takes; a newer report starts another. ADS-B positions are
   * up to 100 m too far ahead or behind, and radar positions weave. Corrected faster, aircraft visibly
   * speed up and slow down, or slide sideways.
   */
  correctionDuration?: number;
  /** Report an aircraft as gone after this long without updates. */
  timeoutDuration?: number;
  /** Jump instead of gliding when a correction is larger than this, in metres. */
  maxPositionJump?: number;
  /** When false, things on the ground stand still and jump to each new position. */
  animateGround?: boolean;
}

/**
 * An aircraft is gone when its position is older than this. Same limits as maxAge in the backend.
 * Below 3,000 ft reports come every few seconds, so silence means it landed and must not fly on.
 * The ground radar is silent about parked aircraft for longer. High and fast, an aircraft that no sensor
 * sees is still flying; the backend leaves it out earlier when it has probably landed.
 */
function getMaxPositionAge({ flightLevel, onGround, speed, heading, destination }: Cat021) {
  if (onGround) return 120_000;
  if ((flightLevel ?? 0) < 30) return 20_000;

  if (flightLevel < 100 || speed < 100 || heading == null) return 120_000;

  return destination ? 1_800_000 : 600_000;
}

// A lost aircraft flies straight on for this long, ms, and then turns to its destination. Both sooner and later
// were further from where aircraft came back (measured on gaps in track_points, 2026-12-24).
const STRAIGHT_ON = 600_000;
// Degrees a second, as airliners turn up high
const TURN_TO_DESTINATION = 1;

// A circling aircraft waits here after its last report: straight on, it would end up further from the truth
const MAX_CIRCLING_PREDICTION = 30_000;

/**
 * On the ground things stop and turn at any moment, so a prediction is often wrong. They are drawn
 * this long ago instead, between positions that are already known. A position is up to 7 s old
 * before the next one arrives. Aircraft that only radar sees are drawn late too: a turn shows some seconds
 * after it began, so the prediction flew past it, 448 m beside the path instead of 131 (p90, 2026-12-24).
 */
export const DRAW_DELAY = 8000;
// Knots. Faster than this it is on a runway, where prediction works and a delay would be far behind.
const MAX_DELAYED_SPEED = 30;
// The delay grows by 0.3 seconds a second during landing, so the aircraft brakes instead of jumping
// back. During takeoff it shrinks. Any faster, and a landing aircraft seems to stop on the runway.
const DELAY_RATE = 0.3;
// Positions that are drawn late are averaged over this time before and after, which rounds corners and braking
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

// Seconds that a turn or climb is expected to go on after the last report
const TURN_DURATION = 12;
// Flight levels a second: 9,000 ft a minute. More is a wrong altitude.
const MAX_CLIMB_RATE = 1.5;
// Degrees a second. Airliners turn at 3 at most; more is a wrong heading.
const MAX_AIR_TURN_RATE = 4;
// A wrong heading is more visible than a wrong position, so it is corrected faster
const HEADING_CORRECTION = 3000;
// Metres a second. Another source, or the first report after a silence in a turn, can place an aircraft kilometres
// away; it then drifts there no faster than about this. At 40 it was drawn beside its path for a minute.
const MAX_SLIDE = 80;

const NO_OFFSET: Position = { latitude: 0, longitude: 0, flightLevel: 0, heading: 0 };

/** Brings an offset to zero. It starts at the speed of drift and ends at a standstill, so nothing jerks. */
function fade(offset: number, drift: number, elapsed: number, duration: number) {
  const t = Math.min(elapsed / duration, 1);

  return offset * (1 - t * t * (3 - 2 * t)) + drift * duration * t * (1 - t) ** 2;
}

/** What is left of a state's offset. */
const offsetAt = ({ receivedAt, offset, drift, fadeDuration }: AircraftState, now: number): Position => ({
  latitude: fade(offset.latitude, drift.latitude, now - receivedAt, fadeDuration),
  longitude: fade(offset.longitude, drift.longitude, now - receivedAt, fadeDuration),
  flightLevel: fade(offset.flightLevel, drift.flightLevel, now - receivedAt, fadeDuration),
  heading: fade(offset.heading, drift.heading, now - receivedAt, HEADING_CORRECTION),
});

/** Shortest way round from one heading to another, between -180 and 180. */
const turnTo = (from: number, to: number) => ((((to - from + 180) % 360) + 360) % 360) - 180;

/** How fast the aircraft turns, from its last two headings. */
function getTurnRate(report: Cat021, time: number, previous?: AircraftState) {
  if (!previous || report.onGround || report.heading == null || previous.report.heading == null || report.asterixType !== previous.report.asterixType) return 0;

  const seconds = (time - previous.trail[previous.trail.length - 1].time) / 1000;

  // The same position again
  if (seconds < 0.5) return previous.turnRate;

  const rate = turnTo(previous.report.heading, report.heading) / seconds;

  return seconds > 20 || Math.abs(rate) > MAX_AIR_TURN_RATE ? 0 : rate;
}

/** How fast the aircraft climbs, from its last two reports. Without this it is drawn 100 m too low in every climb. */
function getClimbRate(report: Cat021, time: number, previous?: AircraftState) {
  if (!previous || report.onGround || report.flightLevel == null || previous.report.flightLevel == null || report.asterixType !== previous.report.asterixType) return 0;

  const seconds = (time - previous.trail[previous.trail.length - 1].time) / 1000;

  // The same position again
  if (seconds < 0.5) return previous.climbRate;

  const rate = (report.flightLevel - previous.report.flightLevel) / seconds;

  return seconds > 20 || Math.abs(rate) > MAX_CLIMB_RATE ? 0 : rate;
}

/** Where an aircraft is after turning at an even rate. The straight line between the ends of the curve is a bit shorter than the curve. */
function flyTurn(latitude: number, longitude: number, heading: number, turn: number, metres: number) {
  const halfTurn = toRad(turn / 2);

  return destinationPoint(latitude, longitude, heading + turn / 2, metres * (halfTurn ? Math.sin(halfTurn) / halfTurn : 1));
}

/** Where an aircraft is, and its heading, some seconds after it began to turn to its destination. speed in metres a second. */
function flyToDestination(from: [number, number], heading: number, speed: number, seconds: number, [longitude, latitude]: [number, number]): [number, number, number] {
  let turn = 0;
  let end = from;

  // The turn moves the aircraft, which changes the way to the destination a little
  for (let i = 0; i < 3; i++) {
    turn = turnTo(heading, courseTo(...end, latitude, longitude));
    end = flyTurn(...from, heading, turn, (speed * Math.abs(turn)) / TURN_TO_DESTINATION);
  }

  const straight = seconds - Math.abs(turn) / TURN_TO_DESTINATION;

  if (straight < 0) {
    const part = Math.sign(turn) * TURN_TO_DESTINATION * seconds;

    return [...flyTurn(...from, heading, part, speed * seconds), heading + part];
  }

  const course = courseTo(...end, latitude, longitude);

  return [...destinationPoint(...end, course, Math.min(speed * straight, distance(...end, latitude, longitude))), course];
}

/** The radar that sees the aircraft. Radars and ADS-B place the same aircraft up to km apart. */
const radarOf = ({ asterixType, sacSicName }: Cat021) => (asterixType === 'Cat048' ? sacSicName : undefined);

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
    correctionDuration: 15000,
    timeoutDuration: 30000,
    // Mostly lost aircraft that turned while no sensor saw them. Gliding, CEB803 was drawn 6 km beside its path 90 s
    // after it came back, and arrived there after 3 minutes (2026-12-24).
    maxPositionJump: 2000,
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
      turnRate: getTurnRate(report, time, previous),
      climbRate: getClimbRate(report, time, previous),
      receivedAt: now,
      offset: NO_OFFSET,
      drift: NO_OFFSET,
      fadeDuration: this.config.correctionDuration,
      trail: extendTrail(previous ? this.trailFor(report, time, previous) : [], report, time),
      // Fast on the ground radar: braking is a landing, anything else a takeoff
      isDelayed:
        report.asterixType === 'Cat048' ||
        (report.asterixType === 'Cat062' &&
          (report.flightLevel ?? 0) < 5 &&
          (!!report.vehicle || report.speed < MAX_DELAYED_SPEED || (!!previous && (report.speed < previous.report.speed || (report.speed === previous.report.speed && previous.isDelayed))))),
      delay: previous ? this.delayAt(previous, now) : report.onGround || report.asterixType === 'Cat048' ? DRAW_DELAY : 0,
      groundHeading: report.onGround ? (previous ? (previous.groundHeading ?? this.positionAt(previous, now).heading) : (report.heading ?? 0)) : undefined,
    };

    if (previous) {
      const offset = this.gapBetween(previous, next, now);
      const metres = distance(report.latitude, report.longitude, report.latitude + offset.latitude, report.longitude + offset.longitude);

      if (metres <= this.config.maxPositionJump) {
        const reports = [previous.report, report];
        // There the delay sets in and speeds change a lot, so the aircraft keeps its whole speed, not only
        // that of the correction. In the air that would carry it wide in every turn.
        const isOnRunway = reports.some(({ asterixType }) => asterixType === 'Cat062') && reports.some(({ speed }) => speed > MAX_DELAYED_SPEED);
        const [before, after] = [now, now + 1].map((time) => (isOnRunway ? this.gapBetween(previous, next, time) : offsetAt(previous, time)));

        next.offset = offset;
        next.drift = {
          latitude: after.latitude - before.latitude,
          longitude: after.longitude - before.longitude,
          flightLevel: after.flightLevel - before.flightLevel,
          heading: turnTo(before.heading, after.heading),
        };
        // Halfway, a fade is 1.5 times as fast as on average
        next.fadeDuration = Math.max(next.fadeDuration, (1500 * metres) / MAX_SLIDE);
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
  getPosition(icaoAddress: string): { latitude: number; longitude: number; flightLevel: number } | undefined {
    const state = this.aircraftStates.get(icaoAddress);

    if (!state) return undefined;

    const { latitude, longitude, flightLevel } = this.positionAt(state, Date.now());

    return { latitude, longitude, flightLevel };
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
        const { speed, heading } = state.report;
        // Moving, it points where it goes. Standing, the radar's jitter looks like movement, and the backend remembers the heading.
        const target = heading != null && speed < MIN_HEADING_SPEED ? heading : this.directionAt(state, now);
        const turn = turnTo(state.groundHeading, target ?? state.groundHeading);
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

    return isDelayed ? Math.min(delay + elapsed * DELAY_RATE, DRAW_DELAY) : Math.max(delay - elapsed * DELAY_RATE, 0);
  }

  /** The trail so far. When a radar takes over or ends, it is moved to where the new source sees the aircraft, or that would seem to fly from one to the other. */
  private trailFor(report: Cat021, time: number, previous: AircraftState) {
    if (radarOf(report) === radarOf(previous.report)) return previous.trail;

    const [latitude, longitude] = this.locate(previous, time, Infinity);

    return previous.trail.map((point) => ({ ...point, latitude: point.latitude + report.latitude - latitude, longitude: point.longitude + report.longitude - longitude }));
  }

  /** Where the aircraft was at a time, or will be when that is after its last report. */
  private locate({ report, trail, turnRate }: AircraftState, time: number, maxPrediction: number): [number, number] {
    const next = trail.findIndex((point) => point.time > time);

    if (next === 0) {
      const { latitude, longitude, time: start } = trail[0];

      if (report.onGround || !report.speed || report.heading == null) return [latitude, longitude];

      // Drawn late, before its first known position. Waiting there, it would stand still in the air.
      return destinationPoint(latitude, longitude, report.heading, (report.speed * KNOTS_TO_MPS * (time - start)) / 1000);
    }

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
    const end = flyTurn(last.latitude, last.longitude, report.heading, turn, speed * turning);

    return destinationPoint(...end, report.heading + turn, speed * (seconds - turning));
  }

  /** Direction of movement of an aircraft that is drawn late, or undefined when standing still. */
  private directionAt(state: AircraftState, now: number) {
    if (!this.config.animateGround) {
      const [last, previous] = [...state.trail].reverse();

      if (!previous || distance(previous.latitude, previous.longitude, last.latitude, last.longitude) < MIN_MOVE) return undefined;

      return bearing(previous.latitude, previous.longitude, last.latitude, last.longitude);
    }

    const delay = this.delayAt(state, now);
    const maxPrediction = state.report.onGround ? DRAW_DELAY - delay : Infinity;
    const from = this.locate(state, now - delay - SMOOTHING, maxPrediction);
    const to = this.locate(state, now - delay + SMOOTHING, maxPrediction);
    if (distance(...from, ...to) < MIN_MOVE) return undefined;

    return bearing(...from, ...to);
  }

  /** From where next puts the aircraft to where previous does. */
  private gapBetween(previous: AircraftState, next: AircraftState, time: number): Position {
    const from = this.positionAt(next, time);
    const to = this.positionAt(previous, time);

    return {
      latitude: to.latitude - from.latitude,
      longitude: to.longitude - from.longitude,
      flightLevel: to.flightLevel - from.flightLevel,
      heading: turnTo(from.heading, previous.groundHeading ?? to.heading),
    };
  }

  private positionAt(state: AircraftState, now: number): Position {
    const { report } = state;

    if (report.onGround && !this.config.animateGround) {
      const { latitude, longitude } = state.trail[state.trail.length - 1];

      return { latitude, longitude, flightLevel: report.flightLevel ?? 0, heading: state.groundHeading ?? report.heading ?? 0 };
    }

    const delay = this.delayAt(state, now);
    const maxPrediction = report.onGround ? DRAW_DELAY - delay : report.circling ? MAX_CIRCLING_PREDICTION : Infinity;
    let [latitude, longitude] = this.locate(state, now - delay, maxPrediction);

    if (report.onGround || delay) {
      // In the air it grows with the delay: set in at once, it would move the aircraft
      const smoothing = report.onGround ? SMOOTHING : Math.min(delay, SMOOTHING);
      const points = [-1, -0.5, 0.5, 1].map((part) => this.locate(state, now - delay + part * smoothing, maxPrediction));

      latitude = points.reduce((sum, point) => sum + point[0], latitude) / 5;
      longitude = points.reduce((sum, point) => sum + point[1], longitude) / 5;
    }

    const offset = offsetAt(state, now);
    const seconds = (now - delay - state.trail[state.trail.length - 1].time) / 1000;
    // Below zero when drawn late: the last turn and climb backwards
    const predicted = Math.max(-delay / 1000, Math.min(seconds, TURN_DURATION));
    let heading = (!report.onGround && delay ? this.directionAt(state, now) : undefined) ?? (report.heading ?? 0) + state.turnRate * predicted;
    const flightLevel = (report.flightLevel ?? 0) + state.climbRate * predicted;

    if (report.destination && seconds * 1000 > STRAIGHT_ON) {
      const turnsAt = this.locate(state, state.trail[state.trail.length - 1].time + STRAIGHT_ON, Infinity);

      [latitude, longitude, heading] = flyToDestination(turnsAt, heading, report.speed * KNOTS_TO_MPS, seconds - STRAIGHT_ON / 1000, report.destination);
    }

    return {
      latitude: latitude + offset.latitude,
      longitude: longitude + offset.longitude,
      flightLevel: Math.max(0, flightLevel + offset.flightLevel),
      heading: (heading + offset.heading + 720) % 360,
    };
  }
}
