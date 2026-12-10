import { expect, test } from 'bun:test';
import type { Cat021 } from '@/features/traffic/model/cat021';
import { airportTraffic } from '@/features/airport/model/airportTraffic';
import type { LatLon } from '@/features/flight/model/flightProgress';

const airports: Record<string, LatLon> = { WIII: [-6.13, 106.66], WARR: [-7.38, 112.79], WADD: [-8.75, 115.17] };
const plane = (callsign: string, latitude: number, longitude: number, heading: number, extra: Partial<Cat021> = {}) =>
  ({ icaoAddress: callsign, callsign, latitude, longitude, heading, speed: 450, flightLevel: 350, ...extra }) as Cat021;

const planes = [
  plane('EAST1', -6.75, 109.7, 100), // Jakarta to Surabaya, halfway
  plane('WEST1', -6.5, 108.5, 280), // Surabaya to Jakarta, a third of the way from Jakarta
  plane('WAIT1', -6.13, 106.66, 0, { onGround: true, speed: 0, flightLevel: 0 }),
  plane('LAND1', -6.13, 106.66, 0, { onGround: true, speed: 20, flightLevel: 0 }),
  plane('BALI1', -8, 114, 290), // Bali to Surabaya, not via Jakarta
  plane('CAR1', -6.13, 106.66, 0, { vehicle: true, onGround: true }),
  plane('NONE1', -6.5, 108.5, 280),
];
const routes = { EAST1: ['WIII', 'WARR'], WEST1: ['WARR', 'WIII'], WAIT1: ['WIII', 'WADD'], LAND1: ['WARR', 'WIII'], BALI1: ['WADD', 'WARR'], CAR1: ['WIII', 'WARR'] };

test('aircraft to and from an airport, flying ones first', () => {
  const { arrivals, departures } = airportTraffic('WIII', planes, routes, (code) => airports[code]);

  expect(arrivals.map(({ plane, airport }) => [plane.callsign, airport])).toEqual([
    ['WEST1', 'WARR'],
    ['LAND1', 'WARR'],
  ]);
  expect(arrivals[0].timeLeft).toBeGreaterThan(15 * 60_000);
  expect(arrivals[1].timeLeft).toBeUndefined();
  expect(departures.map(({ plane, airport }) => [plane.callsign, airport])).toEqual([
    ['EAST1', 'WARR'],
    ['WAIT1', 'WADD'],
  ]);
  expect(Math.round(departures[0].distance / 10)).toBe(34);
});
