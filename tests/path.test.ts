import { expect, test } from 'bun:test';
import { curveAfter, type Coordinates } from '@/features/flight/model/path';

const METERS = 111_195;

test('draws a turn as a circle, not as corners', () => {
  // 290 kt at 3 degrees a second, a point every 18 degrees
  const radius = 2850 / METERS;
  const turn = Array.from({ length: 10 }, (_, i): Coordinates => {
    const angle = (i * 18 * Math.PI) / 180;

    return [103 - radius * Math.cos(angle), radius * Math.sin(angle), 1000 + i * 100];
  });
  const curve = curveAfter(turn, 4);

  expect(curve).toHaveLength(7);
  expect(curve[3][2]).toBe(1450);

  // Straight lines cut the corner by 35 m
  for (const [longitude, latitude] of curve) expect(Math.abs(Math.hypot(longitude - 103, latitude) - radius) * METERS).toBeLessThan(2);
});

test('keeps straight pieces straight, also next to a turn', () => {
  const path: Coordinates[] = [[103, 0, 0], [103.05, 0, 0], [103.15, 0, 0], [103.157, 0.002, 0], [103.162, 0.007, 0]];

  expect(curveAfter(path, 0)).toEqual([]);
  // 11 km before the turn
  for (const [, latitude] of curveAfter(path, 1)) expect(Math.abs(latitude) * METERS).toBeLessThan(50);
});

test('keeps sharp corners, the ends of the path and repeated points', () => {
  const back: Coordinates[] = [[103, 0, 0], [103.1, 0, 0], [103, 0.01, 0]];

  expect(curveAfter(back, 0)).toEqual([]);
  expect(curveAfter(back, 1)).toEqual([]);

  const repeated: Coordinates[] = [[103, 0, 0], [103.1, 0, 0], [103.1, 0, 0], [103.1, 0.1, 0]];

  for (const i of [0, 1, 2]) expect(curveAfter(repeated, i).flat().every(Number.isFinite)).toBe(true);
});
