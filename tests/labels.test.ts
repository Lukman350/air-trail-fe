import { expect, test } from 'bun:test';
import { withoutOverlap } from '@/shared/lib/labels';

test('labels that would cover an earlier one are left out', () => {
  const box = (name: string, x: number, y: number) => ({ name, x, y, width: 60, height: 18 });
  const boxes = [box('selected', 100, 100), box('covered', 130, 110), box('beside', 161, 100), box('below', 100, 118), box('far', 400, 400)];

  expect(withoutOverlap(boxes).map(({ name }) => name)).toEqual(['selected', 'beside', 'below', 'far']);
});
