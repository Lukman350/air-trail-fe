import { expect, test } from 'bun:test';
import { readdirSync } from 'node:fs';
import { aircraftIcons, getIcons } from '@/features/traffic/model/icons';
import { rotors } from '@/features/traffic/model/rotors';
import { similarIcons } from '@/features/traffic/model/similarIcons';

test('types without their own icon get a similar one', () => {
  expect(['P28A', 'KT1', 'B505', 'CN35', 'H25B', 'A320', 'unknown'].map((type) => getIcons(type).icon)).toEqual(['p28x', 'tex2', 'b06', 'at4x', 'cl60', 'a320', 'a320']);
});

test('every similar icon exists and no type is listed twice', () => {
  const types = Object.values(similarIcons).flatMap((list) => list.split(' '));

  expect(Object.keys(similarIcons).filter((icon) => !(icon in aircraftIcons))).toEqual([]);
  expect(new Set(types).size).toBe(types.length);
});

test('every rotor has a helicopter without blades', () => {
  const images = readdirSync('public/assets/icons/helicopters').map((file) => file.replace('.svg', ''));

  expect(Object.keys(rotors).sort()).toEqual(images.sort());
});
