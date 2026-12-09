import { expect, test } from 'bun:test';
import { altitudeColor } from '@/utils/geo';

test('colours altitude from white on the ground to red at the top', () => {
  expect([-50, 99].map(altitudeColor)).toEqual(['rgb(255, 255, 255)', 'rgb(255, 255, 255)']);
  expect(altitudeColor(100)).toBe('rgb(255, 255, 0)');
  expect(altitudeColor(500)).toBe('rgb(128, 255, 0)');
  expect(altitudeColor(1000)).toBe('rgb(0, 255, 0)');
  expect(altitudeColor(10000)).toBe('rgb(149, 0, 255)');
  expect([13000, 15000].map(altitudeColor)).toEqual(['rgb(255, 0, 0)', 'rgb(255, 0, 0)']);
});
