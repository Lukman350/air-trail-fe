import { expect, test } from 'bun:test';
import { checkPlane, type WatchState } from '@/features/alerts/model/alerts';
import type { Cat021 } from '@/features/traffic/model/cat021';

const MINUTE = 60_000;
const T = 1_800_000_000_000;
const plane = (minute: number, flightLevel: number, mode3A?: string) => ({ updateTimestamp: new Date(T + minute * MINUTE), flightLevel, mode3A }) as Cat021;

/** Every alert of a series of reports, after a first look at `first`. */
function alertsOf(first: Cat021 | undefined, ...reports: (Cat021 | undefined)[]) {
  let state: WatchState = checkPlane(first).state;

  return reports.map((report) => {
    const result = checkPlane(report, state);
    state = result.state;
    return result.alerts.join();
  });
}

test('an aircraft that was not there appears once', () => {
  expect(alertsOf(undefined, undefined, plane(0, 50), plane(1, 60))).toEqual(['', 'appeared', '']);
});

test('one already flying at the first look is no news, nor is a gap of a few minutes', () => {
  expect(alertsOf(plane(0, 300), plane(1, 300), undefined, plane(10, 300))).toEqual(['', '', '']);
  expect(alertsOf(plane(0, 300), plane(45, 50))).toEqual(['appeared']);
});

test('a hidden tab keeps an aircraft that is gone, and still notices its return', () => {
  expect(alertsOf(plane(0, 300), plane(0, 300), plane(45, 50))).toEqual(['', 'appeared']);
});

test('coming down through 10,000 ft counts once, and only from higher up', () => {
  expect(alertsOf(plane(0, 300), plane(1, 110), plane(2, 98), plane(3, 102), plane(4, 90))).toEqual(['', 'descent', '', '']);
  // Climbing, levelling off at 10,000 ft, and an unknown altitude
  expect(alertsOf(plane(0, 50), plane(1, 101), plane(2, 99), plane(3, 300), plane(4, 0))).toEqual(['', '', '', '']);
});

test('an emergency squawk counts when it starts or changes', () => {
  expect(alertsOf(plane(0, 300), plane(1, 300, '7700'), plane(2, 300, '7700'), plane(3, 300, '7600'))).toEqual(['emergency', '', 'emergency']);
  expect(alertsOf(undefined, plane(0, 300, '7700'))).toEqual(['appeared,emergency']);
});
