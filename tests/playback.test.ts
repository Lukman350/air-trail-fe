import { expect, test } from 'bun:test';
import { mergeTracks, positionAt, type PlaybackPoint, type PlaybackTrack } from '@/features/playback/model/playback';

const points: PlaybackPoint[] = [
  [0, 100, -6, 100, 200, 350],
  [60_000, 101, -5, 200, 300, 10],
  [400_000, 102, -4, 300, 300, 90],
];

test('interpolates between points, turning the short way', () => {
  expect(positionAt(points, 30_000)).toEqual([30_000, 100.5, -5.5, 150, 250, 0]);
});

test('hides the aircraft before its first point and after a gap or its last point', () => {
  expect(positionAt(points, -1)).toBeUndefined();
  // 340 s to the next point: it holds the last one for a minute, then is gone
  expect(positionAt(points, 100_000)?.[1]).toBe(101);
  expect(positionAt(points, 200_000)).toBeUndefined();
  expect(positionAt(points, 460_000)?.[1]).toBe(102);
  expect(positionAt(points, 460_001)).toBeUndefined();
});

test('merging a later chunk adds only new points', () => {
  const tracks = new Map<string, PlaybackTrack>([['A', { icaoAddress: 'A', callsign: '', registration: null, aircraftType: null, points: points.slice(0, 2) }]]);
  mergeTracks(tracks, [{ icaoAddress: 'A', callsign: 'GIA1', registration: null, aircraftType: null, points: points.slice(1) }]);
  expect(tracks.get('A')?.points).toEqual(points);
  expect(tracks.get('A')?.callsign).toBe('GIA1');
});
