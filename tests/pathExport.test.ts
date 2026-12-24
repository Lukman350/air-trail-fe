import { expect, test } from 'bun:test';
import { pathFileName, pathToCsv, pathToKml } from '../src/features/flight/model/pathExport';
import type { PathPoint } from '../src/features/flight/model/path';

const points: PathPoint[] = [
  [106.65, -6.12, 0, Date.UTC(2026, 11, 24, 23, 59)],
  [107.5, -6.5, 100.25, Date.UTC(2026, 11, 25, 0, 10)],
];

test('CSV with latitude first and feet', () => {
  expect(pathToCsv(points)).toBe('time_utc,latitude,longitude,altitude_ft\n2026-12-24T23:59:00.000Z,-6.12,106.65,0\n2026-12-25T00:10:00.000Z,-6.5,107.5,10025\n');
});

test('KML with longitude first and metres, and a safe name', () => {
  const kml = pathToKml('A<B>&', points);

  expect(kml).toContain('<coordinates>106.65,-6.12,0 107.5,-6.5,3056</coordinates>');
  expect(kml).toContain('<name>A&#60;B&#62;&#38;</name>');
});

test('file name with the day it begins', () => expect(pathFileName('PK/GIA 564 ', points)).toBe('PK_GIA_564_2026-12-24'));
