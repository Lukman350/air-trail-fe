import { expect, test } from 'bun:test';
import { addDays, dateAt, startOfDay } from '../src/features/airport/model/airportStats';

test('a day starts at midnight at the airport', () => {
  expect(startOfDay('2026-12-24', 'Asia/Jakarta')).toBe(Date.UTC(2026, 11, 23, 17));
  expect(startOfDay('2026-12-24', 'Asia/Jayapura')).toBe(Date.UTC(2026, 11, 23, 15));
  expect(startOfDay('2026-12-24', 'America/New_York')).toBe(Date.UTC(2026, 11, 24, 5));
});

test('the date at the airport', () => {
  expect(dateAt(Date.UTC(2026, 11, 23, 16, 59), 'Asia/Jakarta')).toBe('2026-12-23');
  expect(dateAt(Date.UTC(2026, 11, 23, 17), 'Asia/Jakarta')).toBe('2026-12-24');
});

test('days before and after, over a new year', () => {
  expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
});
