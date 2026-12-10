import { expect, test } from 'bun:test';
import { altitudeColor, countPassed } from '@/shared/lib/geo';

test('colours altitude from white on the ground to red at the top', () => {
  expect([-50, 99].map(altitudeColor)).toEqual(['rgb(255, 255, 255)', 'rgb(255, 255, 255)']);
  expect(altitudeColor(100)).toBe('rgb(255, 255, 0)');
  expect(altitudeColor(500)).toBe('rgb(128, 255, 0)');
  expect(altitudeColor(1000)).toBe('rgb(0, 255, 0)');
  expect(altitudeColor(10000)).toBe('rgb(149, 0, 255)');
  expect([13000, 15000].map(altitudeColor)).toEqual(['rgb(255, 0, 0)', 'rgb(255, 0, 0)']);
});

test('leaves out path points that are still ahead of the aircraft', () => {
  // Every 0.0001 degrees is 11 m, due east
  const path = [0, 10, 20, 30].map((i) => [100 + i / 10_000, 0, 0]);
  const plane = { latitude: 0, longitude: 100.0029, heading: 90, onGround: true };

  expect(countPassed(path, plane)).toBe(3);
  expect(countPassed(path, { ...plane, longitude: 100.0031 })).toBe(4);
  // Parked with its nose towards the path: only what is close
  expect(countPassed(path, { ...plane, longitude: 100.0031, heading: 270 })).toBe(3);
  // In the air the difference can be larger
  expect(countPassed(path, { ...plane, longitude: 100.0005, onGround: false })).toBe(1);
});
