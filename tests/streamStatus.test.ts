import { expect, test } from 'bun:test';
import { getStreamStatus } from '../src/features/traffic/model/streamStatus';
import type { Cat021 } from '../src/features/traffic/model/cat021';

const NOW = 1_000_000;
const plane = (asterixType: string, age: number) => ({ asterixType, positionTimeMs: NOW - age }) as Cat021;
const status = (startedAgo: number, messageAgo?: number, planes: Cat021[] = []) =>
  getStreamStatus({ startedAt: NOW - startedAgo, messageAt: messageAgo === undefined ? undefined : NOW - messageAgo }, planes, NOW);

test('connecting at first, lost when nothing comes', () => {
  expect(status(3000)).toBe('connecting');
  expect(status(11_000)).toBe('lost');
});

test('live, and lost after 10 s of silence', () => {
  expect(status(60_000, 5000, [plane('Cat021', 4000)])).toBe('live');
  expect(status(60_000, 11_000, [plane('Cat021', 11_000)])).toBe('lost');
});

test('delayed without recent ADS-B, whatever radar sends', () => {
  expect(status(60_000, 1000, [plane('Cat021', 31_000), plane('Cat048', 2000)])).toBe('delayed');
  expect(status(60_000, 1000)).toBe('delayed');
});
