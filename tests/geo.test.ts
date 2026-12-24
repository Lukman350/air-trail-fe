import { expect, test } from 'bun:test';
import { altitudeColor, countPassed, courseTo } from '@/shared/lib/geo';

test('the course is that of the shortest way, not of a straight line on the map', () => {
  expect(courseTo(0, 100, 0, 110)).toBeCloseTo(90, 6);
  expect(courseTo(0, 0, 60, 90)).toBeCloseTo(30, 6);
  expect(courseTo(0, 0, 60, -90)).toBeCloseTo(330, 6);
});

test('colours altitude from grey on the ground to red at the top, dark enough for a light map', () => {
  expect([-50, 99].map(altitudeColor)).toEqual(['rgb(107, 127, 140)', 'rgb(107, 127, 140)']);
  expect(altitudeColor(100)).toBe('rgb(214, 160, 0)');
  expect(altitudeColor(500)).toBe('rgb(130, 160, 34)');
  expect(altitudeColor(1000)).toBe('rgb(46, 160, 67)');
  expect(altitudeColor(10000)).toBe('rgb(124, 58, 237)');
  expect([13000, 15000].map(altitudeColor)).toEqual(['rgb(214, 40, 40)', 'rgb(214, 40, 40)']);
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
