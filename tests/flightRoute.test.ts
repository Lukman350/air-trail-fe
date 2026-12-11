import { expect, test } from 'bun:test';
import { indexAirways, indexWaypoints, routePoints } from '@/features/flight/model/flightRoute';

const waypoints = indexWaypoints([
  { name: 'EGUKO', type: 'POINT', latitude: -4.71, longitude: 108.81 },
  { name: 'EGUKO', type: 'POINT', latitude: -4.71, longitude: 108.81 },
  { name: 'SILJA', type: 'POINT', latitude: -1.69, longitude: 115.23 },
  { name: 'HLM VOR/DME', type: 'VOR/DME', latitude: -6.27, longitude: 106.89 },
  { name: 'BALIKPAPAN HARBOUR', type: 'POINT', latitude: -1.27, longitude: 116.8 },
]);
const jakarta = { name: 'WIII', type: 'AIRPORT', latitude: -6.13, longitude: 106.66 };
const balikpapan = { name: 'WALL', type: 'AIRPORT', latitude: -1.27, longitude: 116.89 };

const draw = (...route: Parameters<typeof routePoints>) => routePoints(...route).map(({ latitude, longitude, name }) => [latitude, longitude, name]);
const [from, to] = [jakarta, balikpapan].map(({ latitude, longitude, name }) => [latitude, longitude, name]);

test('a route goes from airport to airport through the points it names', () => {
  expect(draw('EGUKO T9 SILJA', waypoints, jakarta, balikpapan)).toEqual([from, [-4.71, 108.81, 'EGUKO'], [-1.69, 115.23, 'SILJA'], to]);
});

test('navaids, new levels and coordinates are found; airways, procedures and unknown points are left out', () => {
  expect(draw('N0450F350 HLM DCT EGUKO/M078F350 W17N UNKWN 0422S11023E SILJA1A', waypoints, jakarta, balikpapan)).toEqual([
    from,
    [-6.27, 106.89, 'HLM'],
    [-4.71, 108.81, 'EGUKO'],
    [-(4 + 22 / 60), 110 + 23 / 60, '0422S11023E'],
    to,
  ]);
  expect(draw('30S144E', waypoints, jakarta, balikpapan)[1]).toEqual([-30, 144, '30S144E']);
  expect(waypoints.has('BALIKPAPAN')).toBe(false);
});

test('a point at an airport is not drawn twice', () => {
  const atAirports = indexWaypoints([
    { name: 'CKG VOR/DME', type: 'VOR/DME', latitude: jakarta.latitude, longitude: jakarta.longitude },
    { name: 'BPN VOR/DME', type: 'VOR/DME', latitude: balikpapan.latitude, longitude: balikpapan.longitude },
  ]);

  expect(draw('CKG BPN', atAirports, jakarta, balikpapan)).toEqual([from, to]);
});

test('an airway becomes the points along it, in both directions', () => {
  const point = (name: string, longitude: number, latitude = -5, route_type = 'RNAV') => ({ name, type: name.includes(' ') ? 'VOR/DME' : 'POINT', route_type, latitude, longitude });
  // Two points for each piece, as upstream sends them
  const pieces = [
    ...[point('CA VOR/DME', 107), point('ANY VOR/DME', 110), point('ANY VOR/DME', 110), point('BA VOR/DME', 112), point('BA VOR/DME', 112), point('MOVMO', 114)],
    // Also connects them, but goes round
    ...[point('CA VOR/DME', 107), point('NORTH', 111, 2), point('NORTH', 111, 2), point('MOVMO', 114)],
    ...[point('NORTH', 111, 2), point('EAST', 125), point('EAST', 125), point('ANY VOR/DME', 110)],
    ...[point('CA VOR/DME', 107, -5, 'VFR'), point('MOVMO', 114, -5, 'VFR')],
  ];
  const names = (route: string) => routePoints(route, indexWaypoints(pieces), jakarta, balikpapan, indexAirways(pieces)).map(({ name }) => name);

  expect(names('CA T3 MOVMO')).toEqual(['WIII', 'CA', 'ANY', 'BA', 'MOVMO', 'WALL']);
  expect(names('MOVMO/N0450F350 T3 ANY')).toEqual(['WIII', 'MOVMO', 'BA', 'ANY', 'WALL']);
  expect(names('CA DCT MOVMO')).toEqual(['WIII', 'CA', 'MOVMO', 'WALL']);
  // Only connected by a long way round
  expect(names('NORTH T24 ANY')).toEqual(['WIII', 'NORTH', 'ANY', 'WALL']);
  expect(names('CA L644 UNKWN')).toEqual(['WIII', 'CA', 'WALL']);
});

test('each point knows its type, how the plan gets there, and the planned level and speed', () => {
  const route = routePoints('HLM DCT EGUKO/N0477F360 T9 SILJA W45 IPLEV B458', waypoints, jakarta, balikpapan, [], 'FL340, 460 kt');

  expect(route.map(({ name, type, via, plan }) => [name, type, via.join(' '), plan])).toEqual([
    ['WIII', 'AIRPORT', '', ''],
    ['HLM', 'VOR/DME', '', 'FL340, 460 kt'],
    ['EGUKO', 'POINT', 'DCT', 'FL340, 460 kt'],
    ['SILJA', 'POINT', 'T9', 'FL360, 477 kt'],
    ['WALL', 'AIRPORT', 'W45 IPLEV B458', 'FL360, 477 kt'],
  ]);
});

test('points along an airway keep its name', () => {
  const pieces = ['EGUKO', 'TAVIP', 'TAVIP', 'SILJA'].map((name, i) => ({ name, type: 'POINT', route_type: 'RNAV', latitude: -4, longitude: 108 + Math.ceil(i / 2) }));
  const route = routePoints('EGUKO T9 SILJA', indexWaypoints(pieces), jakarta, balikpapan, indexAirways(pieces));

  expect(route.map(({ name, via }) => `${via} ${name}`)).toEqual([' WIII', ' EGUKO', 'T9 TAVIP', 'T9 SILJA', ' WALL']);
});
