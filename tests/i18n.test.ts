import { expect, test } from 'bun:test';
import { Glob } from 'bun';
import { readLanguage, translate } from '@/shared/lib/i18n';
import INDONESIAN from '@/shared/lib/indonesian';

const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort().join();

test('follows the choice, else the browser', () => {
  expect(readLanguage('en', 'id-ID')).toBe('en');
  expect(readLanguage('id', 'en-US')).toBe('id');
  expect(readLanguage(null, 'id-ID')).toBe('id');
  expect(readLanguage(null, 'ms-MY')).toBe('en');
  expect(readLanguage('xx')).toBe('en');
});

test('puts the values in place', () => {
  expect(translate('id', '{count} of {total} aircraft', { count: 2, total: 30 })).toBe('2 dari 30 pesawat');
  expect(translate('en', '{count} of {total} aircraft', { count: 2, total: 30 })).toBe('2 of 30 aircraft');
});

test('translations keep the values of the English text', () => {
  for (const [english, indonesian] of Object.entries(INDONESIAN)) expect([english, placeholders(indonesian)]).toEqual([english, placeholders(english)]);
});

test('has no translations that nothing uses', async () => {
  let source = '';
  for await (const file of new Glob('src/**/*.{ts,tsx}').scan('.')) if (!file.endsWith('indonesian.ts')) source += await Bun.file(file).text();

  // Compass directions come from upstream
  const unused = Object.keys(INDONESIAN).filter((text) => !source.includes(`'${text}'`) && !/^[NESW]{1,3}$/.test(text));
  expect(unused).toEqual([]);
});
