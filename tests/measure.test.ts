import { expect, test } from 'bun:test';
import { describeMeasure } from '../src/features/measure/model/measure';

const jakarta = { latitude: -6.1256, longitude: 106.6559 };
const surabaya = { latitude: -7.3798, longitude: 112.7868 };

test('Jakarta to Surabaya at the speed of an airliner', () => {
  const { distance, course, time } = describeMeasure(jakarta, surabaya);

  expect(distance).toBe('373 NM · 691 km');
  expect(course).toBe('102°');
  expect(time).toEndWith('at 450 kt');
});

test('uses the speed of a flying aircraft, not of a parked one', () => {
  expect(describeMeasure({ ...jakarta, speed: 250.4 }, surabaya).time).toEndWith('at 250 kt');
  expect(describeMeasure({ ...jakarta, speed: 0 }, surabaya).time).toEndWith('at 450 kt');
});

test('short distances in metres and without a time, and north as 000', () => {
  const { distance, course, time } = describeMeasure({ latitude: 0, longitude: 100 }, { latitude: 0.005, longitude: 99.99999 });

  expect(distance).toBe('0.3 NM · 556 m');
  expect(course).toBe('000°');
  expect(time).toBeUndefined();
});
