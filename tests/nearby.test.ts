import { expect, test } from 'bun:test';
import type { LatLon } from '../src/features/flight/model/flightProgress';
import { describeWhere, findNearby } from '../src/features/nearby/model/nearby';
import type { Cat021 } from '../src/features/traffic/model/cat021';

const jakarta: LatLon = [-6.2, 106.8];
const plane = (icaoAddress: string, latitude: number, longitude: number, other: Partial<Cat021> = {}) => ({ icaoAddress, latitude, longitude, positionTimeMs: Date.now(), ...other }) as Cat021;

test('the nearest first, only what flies and is seen within 100 km', () => {
  const nearby = findNearby(
    [
      plane('far', -6.2, 107.2),
      plane('near', -6.1, 106.8),
      plane('bali', -8.7, 115.2),
      plane('parked', -6.2, 106.8, { onGround: true }),
      plane('bus', -6.2, 106.8, { vehicle: true }),
      plane('lost', -6.2, 106.8, { positionTimeMs: Date.now() - 5 * 60_000 }),
    ],
    jakarta
  );

  expect(nearby.map(({ plane }) => plane.icaoAddress)).toEqual(['near', 'far']);
});

test('where to look', () => {
  expect(describeWhere(jakarta, { latitude: -6.1, longitude: 106.9 })).toBe('16 km NE');
  expect(describeWhere(jakarta, { latitude: -6.15, longitude: 106.7999 })).toBe('5.6 km N');
  expect(describeWhere(jakarta, { latitude: -6.2, longitude: 106.3 })).toBe('55 km W');
});
