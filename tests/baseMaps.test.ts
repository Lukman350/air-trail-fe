import { expect, test } from 'bun:test';
import { readBaseMap } from '@/shared/map/baseMaps';

test('uses the stored base map', () => expect(readBaseMap('osm')).toBe('osm'));

test('falls back to the light map for nothing or an unknown value', () => {
  expect(readBaseMap(null)).toBe('light');
  expect(readBaseMap('carto')).toBe('light');
});
