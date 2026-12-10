import { expect, test } from 'bun:test';
import type { PathPoint } from '@/features/flight/model/path';
import type { Cat021 } from '@/features/traffic/model/cat021';
import { getFlightPhase } from '@/features/flight/model/flightPhase';

const NOW = 1_800_000_000_000;

/** Phase at a flight level, after [seconds ago, flight level] points. */
const phase = (flightLevel: number | null, points: [number, number][], onGround = false) =>
  getFlightPhase({ flightLevel, onGround } as Cat021, points.map(([ago, level]): PathPoint => [106, -6, level, NOW - ago * 1000]), NOW);

test('tells the flight phase from the altitudes before', () => {
  expect(phase(0, [[60, 20]], true)).toBe('On ground');
  expect(phase(0, [[60, 0]])).toBe('Take-off');
  expect(phase(30, [[60, 0], [20, 15]])).toBe('Take-off');
  expect(phase(200, [[60, 180], [10, 199]])).toBe('Climbing');
  expect(phase(350, [[600, 300], [60, 350], [5, 351]])).toBe('Cruise');
  expect(phase(300, [[60, 320]])).toBe('Descending');
  expect(phase(2, [[30, 10]])).toBe('Landing');
});

test('level at low altitude is still landing, until it takes long', () => {
  expect(phase(21, [[120, 40], [60, 21]])).toBe('Landing');
  expect(phase(21, [[900, 0], [840, 21], [60, 21]])).toBe('Cruise');
});

test('an unknown altitude or an empty path is no climb', () => {
  expect(phase(350, [[60, 350], [30, 0]])).toBe('Cruise');
  expect(phase(350, [])).toBe('Cruise');
  expect(phase(null, [[30, 100]])).toBe('Cruise');
});
