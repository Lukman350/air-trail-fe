import { expect, test } from 'bun:test';
import { describeSigmet, type Sigmet } from '../src/features/weather/model/sigmet';

const ash: Sigmet = {
  firId: 'WAAF',
  firName: 'WAAF UJUNG PANDANG',
  seriesId: '05',
  hazard: 'VA',
  qualifier: 'ERUPTION MT SEMERU',
  base: 0,
  top: 15000,
  direction: 'E',
  speed: 10,
  change: 'NC',
  validFrom: 0,
  validTo: 0,
  raw: '',
  areas: [],
};

test('volcanic ash in words', () => {
  expect(describeSigmet(ash)).toEqual({ title: 'Volcanic ash', detail: 'Mt Semeru', heights: 'Ground to FL150', movement: 'E at 10 kt', change: 'No change', region: 'Ujung Pandang' });
});

test('thunderstorms that stay, with only a top', () => {
  const storm = describeSigmet({ ...ash, hazard: 'TS', qualifier: 'EMBD', base: null, top: 51000, direction: '', speed: 0, change: '' });
  expect(storm).toMatchObject({ title: 'Thunderstorms', detail: 'Hidden in other clouds', heights: 'Up to FL510', movement: 'None reported', change: undefined });
});

test('heights', () => {
  const heights = (base: number | null, top: number | null) => describeSigmet({ ...ash, base, top }).heights;
  expect([heights(24000, 38000), heights(6000, null), heights(null, null)]).toEqual(['FL240 to FL380', 'Above FL060', 'Not given']);
});
