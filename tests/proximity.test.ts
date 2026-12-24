import { expect, test } from 'bun:test';
import { describeNear, findPairs, nameOf } from '../src/features/traffic/model/proximity';
import type { Cat021 } from '../src/features/traffic/model/cat021';

const near = (icaoAddress: string, closest: number) => ({ icaoAddress, distance: 12.34, height: 325, closest, seconds: 45 });
const plane = (icaoAddress: string, other?: string, closest = 1) => ({ icaoAddress, callsign: `${icaoAddress} `, near: other && near(other, closest) }) as Cat021;

test('each pair once, the closest first, without one whose other aircraft is gone', () => {
  const pairs = findPairs([plane('A', 'B', 2), plane('B', 'A', 2), plane('C'), plane('D', 'E', 0.5), plane('E', 'D', 0.5), plane('F', 'gone')]);

  expect(pairs.map(({ plane, other }) => [nameOf(plane), nameOf(other)].sort().join())).toEqual(['D,E', 'A,B']);
});

test('how close, now or ahead', () => {
  expect(describeNear(near('A', 1.26))).toBe('1.3 NM apart in 45 s');
  expect(describeNear({ ...near('A', 1.26), seconds: 115 })).toBe('1.3 NM apart in 2 min');
  expect(describeNear({ ...near('A', 1.26), seconds: 0 })).toBe('12.3 NM, 300 ft apart');
});
