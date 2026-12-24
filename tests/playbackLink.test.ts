import { expect, test } from 'bun:test';
import { readPlaybackLink, withPlayback } from '@/features/playback/model/playbackLink';

const page = new URL('https://example.com/?flight=GIA174');
const link = { from: 1000, to: 9000, at: 5000, icao: '8a0448' };

test('a link leads back to the same playback and keeps the selected flight', () => {
  const url = withPlayback(page, { ...link, at: 5000.4 });
  expect(readPlaybackLink(url)).toEqual(link);
  expect(url.searchParams.get('flight')).toBe('GIA174');
  expect(withPlayback(url).href).toBe(page.href);
});

test('a link for all aircraft has no address', () => {
  const url = withPlayback(page, { ...link, icao: undefined });
  expect(url.searchParams.has('icao')).toBe(false);
  expect(readPlaybackLink(url)?.icao).toBeUndefined();
});

test('ignores links without a playback, or with a wrong one', () => {
  const read = (query: string) => readPlaybackLink(new URL(`https://example.com/?${query}`), 10_000);
  expect(read('flight=GIA174')).toBeUndefined();
  expect(read('from=abc&to=9000')).toBeUndefined();
  expect(read('from=9000&to=1000')).toBeUndefined();
  expect(read('from=20000&to=30000')).toBeUndefined();
  expect(read('from=1000&to=Infinity')).toBeUndefined();
  // Outside the range, the clock starts at the beginning
  expect(read('from=1000&to=9000&at=99999&icao=x%26y')).toEqual({ from: 1000, to: 9000, at: 1000, icao: undefined });
});
