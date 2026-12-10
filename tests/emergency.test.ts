import { expect, test } from 'bun:test';
import { getEmergency } from '@/features/traffic/model/emergency';

test('only the three emergency squawks are emergencies', () => {
  expect(['7500', '7600', '7700'].map((mode3A) => getEmergency({ mode3A }))).toEqual(['Hijack', 'Radio failure', 'Emergency']);
  expect([undefined, null, '', '2000', '7000', '0770'].map((mode3A) => getEmergency({ mode3A }))).toEqual(Array(6).fill(undefined));
});
