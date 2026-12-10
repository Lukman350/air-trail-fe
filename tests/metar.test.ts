import { expect, test } from 'bun:test';
import { describeWeather, visibilityKm } from '@/features/airport/model/metar';

test('weather in words', () => {
  const clouds = [
    { cover: 'FEW', base: 1700 },
    { cover: 'BKN', base: 3000 },
  ];

  expect(describeWeather({ wxString: 'HZ', clouds })).toBe('Haze');
  expect(describeWeather({ wxString: '-SHRA BR', clouds })).toBe('Light rain showers');
  expect(describeWeather({ wxString: '+TSRA', clouds })).toBe('Heavy thunderstorm and rain');
  expect(describeWeather({ wxString: 'VCSH', clouds })).toBe('Rain showers nearby');
  expect(describeWeather({ wxString: null, clouds })).toBe('Broken clouds');
  expect(describeWeather({ wxString: 'NSW', clouds: [] })).toBe('Clear');
});

test('visibility in km', () => {
  expect(visibilityKm(3.11)).toBe('5');
  expect(visibilityKm('6+')).toBe('10+');
  expect(visibilityKm(null)).toBeUndefined();
});
