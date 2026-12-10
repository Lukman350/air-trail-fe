import { beforeEach, expect, test } from 'bun:test';
import { useDock } from '@/shared/lib/dock';

beforeEach(() => useDock.getState().close());

test('opens one panel at a time and toggles it shut', () => {
  const { toggle } = useDock.getState();
  toggle('filter');
  expect(useDock.getState().open).toBe('filter');
  toggle('layer');
  expect(useDock.getState().open).toBe('layer');
  toggle('layer');
  expect(useDock.getState().open).toBe(null);
});

test('show keeps a panel open', () => {
  useDock.getState().show('playback');
  useDock.getState().show('playback');
  expect(useDock.getState().open).toBe('playback');
});
