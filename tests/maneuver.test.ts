import { expect, test } from 'bun:test';
import { airlinerLength } from '@/features/traffic/model/airliners';
import { getManeuver } from '@/features/traffic/model/maneuver';

test('only holding and go-around are maneuvers', () => {
  expect([getManeuver({ maneuver: 'holding' }), getManeuver({ maneuver: 'goAround' }), getManeuver({})]).toEqual(['Holding', 'Go-around', undefined]);
});

test('only airliners that look like the 3D model have a length', () => {
  expect(airlinerLength('B77W')).toBeGreaterThan(airlinerLength('a320')!);
  // Drawn with the A320 icon too
  expect(airlinerLength(null)).toBe(airlinerLength('A320'));
  expect([airlinerLength('AT76'), airlinerLength('B06'), airlinerLength('A388')]).toEqual([undefined, undefined, undefined]);
});
