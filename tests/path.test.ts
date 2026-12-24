import { expect, test } from 'bun:test';
import { curveAfter, isGap, type Coordinates } from '@/features/flight/model/path';
import { getLostTime } from '@/features/traffic/model/estimate';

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

test('a gap is straight and does not bend the path around it, but silence on the ground is no gap', () => {
  // HVN657 flew a holding, and came back 5 minutes later further south (2026-12-24)
  const path: Coordinates[] = [[104.197, 2.251, 7376, 0], [104.183, 2.255, 7330, 8_000], [104.121, 1.818, 5105, 334_000], [104.121, 1.758, 4923, 378_000]];

  expect(path.slice(1).map((point, i) => isGap(path[i], point))).toEqual([false, true, false]);
  for (const i of [0, 1, 2]) expect(curveAfter(path, i)).toEqual([]);

  expect(isGap([106.65, -6.12, 0, 0], [106.65, -6.13, 0, 600_000])).toBe(false);
});

test('an aircraft is lost 2 minutes after its last position, but not on the ground or in the playback', () => {
  expect(getLostTime({ positionTimeMs: 0 }, 120_000)).toBeUndefined();
  expect(getLostTime({ positionTimeMs: 0 }, 120_001)).toBe(120_001);
  expect(getLostTime({ positionTimeMs: 0, onGround: true }, 600_000)).toBeUndefined();
  expect(getLostTime({}, 600_000)).toBeUndefined();
});
