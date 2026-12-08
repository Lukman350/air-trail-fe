import { expect, test } from 'bun:test';
import { aircraftIcons, getIcons } from '@/utils/icons';
import { similarIcons } from '@/utils/similarIcons';

test('types without their own icon get a similar one', () => {
  expect(['P28A', 'KT1', 'B505', 'CN35', 'H25B', 'A320', 'unknown'].map((type) => getIcons(type).icon)).toEqual(['p28x', 'tex2', 'b06', 'at4x', 'cl60', 'a320', 'a320']);
});

test('every similar icon exists and no type is listed twice', () => {
  const types = Object.values(similarIcons).flatMap((list) => list.split(' '));

  expect(Object.keys(similarIcons).filter((icon) => !(icon in aircraftIcons))).toEqual([]);
  expect(new Set(types).size).toBe(types.length);
});
