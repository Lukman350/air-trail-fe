import { expect, test } from 'bun:test';
import { indexWaypoints, routePoints } from '@/features/flight/model/flightRoute';
import type { RoutePoint } from '@/features/flight/model/flightRoute';

const waypoints = indexWaypoints([
  { name: 'EGUKO', type: 'POINT', latitude: -4.71, longitude: 108.81 },
  { name: 'EGUKO', type: 'POINT', latitude: -4.71, longitude: 108.81 },
  { name: 'SILJA', type: 'POINT', latitude: -1.69, longitude: 115.23 },
  { name: 'HLM VOR/DME', type: 'VOR/DME', latitude: -6.27, longitude: 106.89 },
  { name: 'BALIKPAPAN HARBOUR', type: 'POINT', latitude: -1.27, longitude: 116.8 },
]);
const jakarta: RoutePoint = [-6.13, 106.66, 'WIII'];
const balikpapan: RoutePoint = [-1.27, 116.89, 'WALL'];

test('a route goes from airport to airport through the points it names', () => {
  expect(routePoints('EGUKO T9 SILJA', waypoints, jakarta, balikpapan)).toEqual([jakarta, [-4.71, 108.81, 'EGUKO'], [-1.69, 115.23, 'SILJA'], balikpapan]);
});

test('navaids, new levels and coordinates are found; airways, procedures and unknown points are left out', () => {
  expect(routePoints('N0450F350 HLM DCT EGUKO/M078F350 W17N UNKWN 0422S11023E SILJA1A', waypoints, jakarta, balikpapan)).toEqual([
    jakarta,
    [-6.27, 106.89, 'HLM'],
    [-4.71, 108.81, 'EGUKO'],
    [-(4 + 22 / 60), 110 + 23 / 60, '0422S11023E'],
    balikpapan,
  ]);
  expect(routePoints('30S144E', waypoints, jakarta, balikpapan)[1]).toEqual([-30, 144, '30S144E']);
  expect(waypoints.has('BALIKPAPAN')).toBe(false);
});

test('a point at an airport is not drawn twice', () => {
  const atAirports = indexWaypoints([
    { name: 'CKG VOR/DME', type: 'VOR/DME', latitude: jakarta[0], longitude: jakarta[1] },
    { name: 'BPN VOR/DME', type: 'VOR/DME', latitude: balikpapan[0], longitude: balikpapan[1] },
  ]);

  expect(routePoints('CKG BPN', atAirports, jakarta, balikpapan)).toEqual([jakarta, balikpapan]);
});
