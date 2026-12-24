import { expect, test } from 'bun:test';
import { checkPlane, type WatchState } from '@/features/alerts/model/alerts';
import { findHappenings } from '@/features/alerts/model/happening';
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

test('a maneuver counts once, also when its mark goes out for a few minutes', () => {
  const marked = (minute: number, maneuver?: Cat021['maneuver']) => ({ ...plane(minute, 80), maneuver }) as Cat021;

  expect(alertsOf(marked(0), marked(1, 'holding'), marked(2, 'holding'), marked(4), marked(8, 'holding'), marked(9, 'goAround'))).toEqual(['holding', '', '', '', 'goAround']);
  // Later it is another holding; at the first look it is no news
  expect(alertsOf(marked(0, 'holding'), marked(1, 'holding'), marked(2), marked(15, 'holding'))).toEqual(['', '', 'holding']);
});

test('coming close to another aircraft counts once per aircraft', () => {
  const close = (minute: number, icaoAddress?: string) => ({ ...plane(minute, 350), near: icaoAddress && { icaoAddress } }) as Cat021;

  expect(alertsOf(close(0), close(1, 'a'), close(2, 'a'), close(3), close(4, 'a'), close(5, 'b'))).toEqual(['near', '', '', '', 'near']);
});

test('what happens now lists emergencies, go-arounds and holdings in that order', () => {
  const planes = [{ callsign: 'B', maneuver: 'holding' }, { callsign: 'X' }, { callsign: 'A', maneuver: 'holding' }, { callsign: 'C', maneuver: 'goAround' }, { callsign: 'D', maneuver: 'holding', mode3A: '7700' }] as Cat021[];

  expect(findHappenings(planes).map(({ plane, text }) => `${plane.callsign} ${text}`)).toEqual(['D Emergency', 'C Go-around', 'A Holding', 'B Holding']);
});
