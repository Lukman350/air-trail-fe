import { expect, test } from 'bun:test';
import type { Cat021 } from '@/features/traffic/model/cat021';
import { findFlight, getAirline, HELICOPTERS, matchesFilter, searchPlanes } from '@/features/filter/model/planeFilter';

const plane = (icaoAddress: string, callsign: string | null, registration: string | null, aircraftType: string | null, flightLevel: number) =>
  ({ icaoAddress, callsign, registration, aircraftType, flightLevel }) as Cat021;

const garuda = plane('8a0001', 'GIA564  ', 'PK-GUM', 'B738', 350);
const trainer = plane('8a0002', 'PKAEF', 'PK-AEF', 'P28A', 12);
const helicopter = plane('8a0003', 'PKWAI', 'PK-WAI', 'A139', 20);
const unknown = plane('8a0004', null, null, null, 150);
const planes = [unknown, helicopter, trainer, garuda];

const ids = (list: Cat021[]) => list.map(({ icaoAddress }) => icaoAddress);
const filter = (changes: object) => ids(planes.filter((item) => matchesFilter(item, { airline: '', type: '', minAltitude: '', maxAltitude: '', ...changes })));

test('searches callsign, registration and type', () => {
  expect(ids(searchPlanes(planes, 'gia 564'))).toEqual(['8a0001']);
  expect(ids(searchPlanes(planes, 'pk-g'))).toEqual(['8a0001']);
  expect(ids(searchPlanes(planes, 'p28a'))).toEqual(['8a0002']);
  // Callsigns that start with the query come first
  expect(ids(searchPlanes(planes, 'pk'))).toEqual(['8a0002', '8a0003', '8a0001']);
  expect(searchPlanes(planes, ' ')).toEqual([]);
});

test('finds the aircraft of a link only on an exact match', () => {
  expect(findFlight(planes, 'gia564')).toBe(garuda);
  expect(findFlight(planes, '8a0004')).toBe(unknown);
  expect(findFlight(planes, 'GIA5')).toBeUndefined();
});

test('filters by airline, type, helicopters and altitude', () => {
  expect(filter({})).toHaveLength(4);
  expect(filter({ airline: 'GIA' })).toEqual(['8a0001']);
  expect(filter({ type: 'P28A' })).toEqual(['8a0002']);
  expect(filter({ type: HELICOPTERS })).toEqual(['8a0003']);
  expect(filter({ minAltitude: '2000', maxAltitude: '15000' })).toEqual(['8a0004', '8a0003']);
});

test('does not take a vehicle for an airline', () => {
  expect(getAirline(garuda)).toBe('GIA');
  expect(getAirline({ ...garuda, callsign: 'OPS01', vehicle: true })).toBeUndefined();
});
