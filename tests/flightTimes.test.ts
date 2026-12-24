import { expect, test } from 'bun:test';
import type { AftnResponse } from '@/features/flight/model/aftn';
import type { PathPoint } from '@/features/flight/model/path';
import type { Cat021 } from '@/features/traffic/model/cat021';
import { formatDuration, formatPlan, formatTimeZone, getDelay, getFlightTimes, isNextFlight } from '@/features/flight/model/flightTimes';

const NOW = Date.parse('2026-12-08T11:00:00Z');
const MINUTE = 60_000;
const cruising = { flightLevel: 350, speed: 450 } as Cat021;
const parked = { flightLevel: 0, speed: 0, onGround: true } as Cat021;
const halfway = { flown: 1000, left: 1000, percent: 50 };
const plan = (changes: object) => ({ message_type: 'FPL', schedule_departure_utc: '', schedule_destination_utc: '', actual_departure_utc: '', ...changes }) as AftnResponse;
/** [minutes ago, flight level] */
const path = (...points: [number, number][]) => points.map(([ago, level]): PathPoint => [106, -6, level, NOW - ago * MINUTE]);

test('takes the times from the flight plan and estimates the arrival', () => {
  const times = getFlightTimes(cruising, [], plan({ schedule_departure_utc: '2026-12-08T09:30:00Z', actual_departure_utc: '2026-12-08T09:50:00Z' }), halfway, NOW);

  expect(times.scheduledDeparture).toBe(NOW - 90 * MINUTE);
  expect(times.departure).toBe(NOW - 70 * MINUTE);
  // 72 minutes at 450 knots and 12 for the approach
  expect(formatDuration(times.arrival! - NOW)).toBe('01:24');
});

test('a departure message without a plan has no schedule', () => {
  const times = getFlightTimes(cruising, [], plan({ message_type: 'DEP', schedule_departure_utc: '2026-12-08T09:50:00Z' }), halfway, NOW);

  expect(times.scheduledDeparture).toBeUndefined();
  expect(times.departure).toBe(NOW - 70 * MINUTE);
});

test('takes missing takeoff and landing times from the flight path', () => {
  expect(getFlightTimes(cruising, path([40, 0], [30, 0], [29, 12], [5, 350]), null, halfway, NOW).departure).toBe(NOW - 30 * MINUTE);
  // An unknown altitude is stored as 0
  expect(getFlightTimes(cruising, path([40, 0], [30, 350]), null, halfway, NOW).departure).toBeUndefined();
  expect(getFlightTimes(parked, path([30, 100], [10, 8], [9, 0], [2, 0]), null, { flown: 700, left: 1, percent: 100 }, NOW)).toMatchObject({ hasLanded: true, arrival: NOW - 9 * MINUTE });
});

test('has no departure or arrival before takeoff', () => {
  const times = getFlightTimes(parked, path([5, 0]), plan({ actual_departure_utc: '2026-12-08T10:00:00Z' }), { flown: 1, left: 700, percent: 0 }, NOW);

  expect(times.departure).toBeUndefined();
  expect(times.arrival).toBeUndefined();
});

test('formats delays, time zones and plans', () => {
  expect(getDelay(NOW, NOW + 60 * MINUTE)).toBe(60);
  expect(getDelay(NOW + 24 * 60 * MINUTE, NOW - 10 * MINUTE)).toBe(-10);
  expect(formatTimeZone('Asia/Singapore', NOW)).toBe('UTC +08:00');
  expect(formatTimeZone('Asia/Makassar', NOW)).toContain('(UTC +08:00)');
  expect(formatPlan({ altitude: 'F350', speed: 'N046', duration: '0210' } as AftnResponse)).toBe('FL350, 460 kt, 02:10');
  expect(formatPlan({ altitude: 'S0920', speed: '', duration: '0410' } as AftnResponse)).toBe('9200 m, 04:10');
  expect(formatPlan({ altitude: '', speed: '', duration: '' } as AftnResponse)).toBe('');
});

test('a plan that departs later is of the next flight with this callsign', () => {
  const later = plan({ schedule_departure_utc: '2026-12-08T13:30:00Z' });

  expect(isNextFlight(later, cruising, NOW)).toBeTrue();
  expect(isNextFlight(later, parked, NOW)).toBeFalse();
  expect(isNextFlight(plan({ schedule_departure_utc: '2026-12-08T11:30:00Z' }), cruising, NOW)).toBeFalse();
  expect(isNextFlight(plan({ schedule_departure_utc: '2026-12-08T13:30:00Z', actual_departure_utc: '2026-12-08T09:50:00Z' }), cruising, NOW)).toBeFalse();
  expect(isNextFlight(plan({}), cruising, NOW)).toBeFalse();
});
