import { afterEach, expect, setSystemTime, test } from 'bun:test';
import { Cat021Interpolator } from '@/hooks/aircraftInterpolator';
import type { Cat021 } from '@/services/useCat021';

let frame: () => void = () => {};
let frameTime = 0;
globalThis.requestAnimationFrame = (callback) => {
  frame = () => callback((frameTime += 1000));
  return 1;
};
globalThis.cancelAnimationFrame = () => {};

// 360 kt due east on the equator: about 185 m, or 0.00167 degrees, per second
const report = (longitude: number, positionTimeMs: number, heading = 90) =>
  ({ latitude: 0, longitude, heading, speed: 360, flightLevel: 300, positionTimeMs }) as Cat021;

function setup() {
  const drawn: Partial<Cat021> = {};
  const gone: string[] = [];
  const interpolator = new Cat021Interpolator();
  interpolator.start((_, data) => Object.assign(drawn, data), (id) => gone.push(id));
  const at = (ms: number) => {
    setSystemTime(new Date(ms));
    frame();
    return drawn;
  };
  return { interpolator, at, gone };
}

const T = 1_000_000;
afterEach(() => {
  setSystemTime();
});

test('keeps moving when a poll repeats the same report', () => {
  const { interpolator, at } = setup();
  at(T);
  interpolator.updateAircraft('a', report(100, T));
  const before = at(T + 10_000).longitude!;
  interpolator.updateAircraft('a', report(100, T));
  expect(at(T + 10_000).longitude).toBeCloseTo(before, 6);
  expect(at(T + 11_000).longitude! - before).toBeCloseTo(0.00167, 4);
});

test('glides to a corrected position and turns the short way', () => {
  const { interpolator, at } = setup();
  at(T);
  interpolator.updateAircraft('a', report(100, T, 350));
  const before = at(T + 10_000).longitude!;
  interpolator.updateAircraft('a', { ...report(100.02, T + 10_000, 10), speed: 0 });
  expect(at(T + 10_000).longitude).toBeCloseTo(before, 6);
  expect(at(T + 14_000).heading).toBeCloseTo(0, 3);
  expect(at(T + 18_000).longitude).toBeCloseTo(100.02, 6);
});

test('reports an aircraft as gone once its position is 2 minutes old', () => {
  const { interpolator, at, gone } = setup();
  at(T);
  interpolator.updateAircraft('a', report(100, T - 115_000));
  at(T + 5_000);
  expect(gone).toEqual([]);
  at(T + 5_001);
  expect(gone).toEqual(['a']);
});

test('removes a landed aircraft 20 seconds after its last position, even while the backend repeats it', () => {
  const { interpolator, at, gone } = setup();
  at(T);
  interpolator.updateAircraft('a', { ...report(100, T), flightLevel: 0.75 });
  at(T + 15_000);
  interpolator.updateAircraft('a', { ...report(100, T), flightLevel: 0.75 });
  at(T + 20_000);
  expect(gone).toEqual([]);
  at(T + 20_001);
  expect(gone).toEqual(['a']);
});

test('reports an aircraft without updates as gone', () => {
  const { interpolator, at, gone } = setup();
  at(T);
  interpolator.updateAircraft('a', report(100, T));
  at(T + 30_001);
  expect(gone).toEqual(['a']);
});

test('keeps a target of the ground radar for 2 minutes, but does not let it drift away', () => {
  const { interpolator, at, gone } = setup();
  at(T);
  interpolator.updateAircraft('a', { ...report(100, T), flightLevel: 0, onGround: true });
  const stopped = at(T + 12_000).longitude!;
  interpolator.updateAircraft('a', { ...report(100, T), flightLevel: 0, onGround: true });
  expect(at(T + 25_000).longitude).toBeCloseTo(stopped, 6);
  expect(gone).toEqual([]);
});
