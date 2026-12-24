import { expect, test } from 'bun:test';
import { findLeg, getCourse, getFlightProgress, type LatLon } from '@/features/flight/model/flightProgress';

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

test('a holding far from the airport does not change the part of the route', () => {
  // QFA1 on 2026-12-24, 100 km from Singapore, flying east for a moment
  const airports: Record<string, LatLon> = { YSSY: [-33.95, 151.18], WSSS: [1.36, 103.99], EGLL: [51.47, -0.46] };
  const position: LatLon = [1.0693, 104.844];
  const course = getCourse([[106.09, -0.05, 400, 0], [105.12, 1.2, 217, 1], [104.77, 1.07, 190, 2]], position);

  expect(findLeg(['YSSY', 'WSSS', 'EGLL'], (code) => airports[code], position, course)).toEqual(['YSSY', 'WSSS']);
  expect(getCourse([[104.77, 1.07, 190, 2]], position)).toBeUndefined();
});
