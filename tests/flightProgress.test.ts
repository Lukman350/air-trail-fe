import { expect, test } from 'bun:test';
import { getFlightProgress, type LatLon } from '@/utils/flightProgress';

const JAKARTA: LatLon = [-6.13, 106.66];
const BALI: LatLon = [-8.75, 115.17];
const AUCKLAND: LatLon = [-37.01, 174.79];
const LOS_ANGELES: LatLon = [33.94, -118.41];

test('goes from 0 to 100 along the route', () => {
  expect(getFlightProgress(JAKARTA, BALI, JAKARTA)).toBe(0);
  expect(getFlightProgress(JAKARTA, BALI, [-7.44, 110.91])).toBe(50);
  expect(getFlightProgress(JAKARTA, BALI, BALI)).toBe(100);
  // Across the date line
  expect(getFlightProgress(AUCKLAND, LOS_ANGELES, [-1.6, -155])).toBeWithin(45, 55);
});

test('has no progress away from the route or without one', () => {
  expect(getFlightProgress(JAKARTA, BALI, [3.6, 98.7])).toBeUndefined();
  expect(getFlightProgress(JAKARTA, JAKARTA, JAKARTA)).toBeUndefined();
});
