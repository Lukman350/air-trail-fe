import { expect, test } from 'bun:test';
import { findLeg, getFlightProgress, type LatLon } from '@/features/flight/model/flightProgress';

const JAKARTA: LatLon = [-6.13, 106.66];
const BALI: LatLon = [-8.75, 115.17];
const AUCKLAND: LatLon = [-37.01, 174.79];
const LOS_ANGELES: LatLon = [33.94, -118.41];

test('goes from 0 to 100 along the route', () => {
  expect(getFlightProgress(JAKARTA, BALI, JAKARTA)?.percent).toBe(0);
  expect(getFlightProgress(JAKARTA, BALI, [-7.44, 110.91])?.percent).toBe(50);
  expect(getFlightProgress(JAKARTA, BALI, BALI)?.percent).toBe(100);
  // Across the date line
  expect(getFlightProgress(AUCKLAND, LOS_ANGELES, [-1.6, -155])?.percent).toBeWithin(45, 55);
});

test('has no progress away from the route or without one', () => {
  expect(getFlightProgress(JAKARTA, BALI, [3.6, 98.7])).toBeUndefined();
  expect(getFlightProgress(JAKARTA, JAKARTA, JAKARTA)).toBeUndefined();
});

test('finds the part of a usual route that fits the position and heading', () => {
  const airports: Record<string, LatLon> = { WIII: JAKARTA, WARR: [-7.38, 112.79], WAMM: [1.55, 124.93] };
  const find = (position: LatLon, heading: number | null) => findLeg(['WIII', 'WARR', 'WAMM'], (code) => airports[code], position, heading);

  expect(find([-6.8, 109.8], 100)).toEqual(['WIII', 'WARR']);
  expect(find([-3.6, 118.1], 55)).toEqual(['WARR', 'WAMM']);
  // The other way round, unless the heading is unknown
  expect(find([-3.6, 118.1], 235)).toBeUndefined();
  expect(find([-3.6, 118.1], null)).toEqual(['WARR', 'WAMM']);
  expect(find([5.5, 95.4], 100)).toBeUndefined();
});
