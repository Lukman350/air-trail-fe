import { formatNumber, t, type Text } from '@/shared/lib/i18n';

/** A decoded METAR from the backend's /metar, as aviationweather.gov gives it. */
export interface Metar {
  icaoId: string;
  /** Unix seconds */
  obsTime: number;
  /** Degrees Celsius */
  temp: number | null;
  dewp: number | null;
  /** Degrees, or "VRB" when the wind is variable */
  wdir: number | string | null;
  /** Knots */
  wspd: number | null;
  wgst: number | null;
  /** Statute miles, or "6+" when farther */
  visib: number | string | null;
  /** Hectopascal */
  altim: number | null;
  wxString: string | null;
  clouds: { cover: string; base: number | null }[] | null;
  /** VFR, MVFR, IFR or LIFR */
  fltCat: string | null;
  rawOb: string;
}

const PHENOMENA: Record<string, Text> = {
  TS: 'thunderstorm',
  RA: 'rain',
  DZ: 'drizzle',
  SN: 'snow',
  GR: 'hail',
  BR: 'mist',
  FG: 'fog',
  HZ: 'haze',
  FU: 'smoke',
  DU: 'dust',
  SA: 'sand',
};

const COVERS: Record<string, Text> = { FEW: 'Few clouds', SCT: 'Scattered clouds', BKN: 'Broken clouds', OVC: 'Overcast' };

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** The weather in words: the first weather group, else the most clouded layer, else clear. */
export function describeWeather({ wxString, clouds }: Pick<Metar, 'wxString' | 'clouds'>): string {
  const group = wxString?.split(' ')[0];

  if (group) {
    const codes: string[] = group.replace(/^[-+]|VC/g, '').match(/../g) ?? [];
    const names = codes.filter((code) => PHENOMENA[code]).map((code) => t(PHENOMENA[code]));
    const showers = codes.includes('SH');

    if (names.length || showers) {
      let weather = names.join(t(' and ')) || t('rain');
      if (showers) weather = t('{weather} showers', { weather });
      if (group.startsWith('-')) weather = t('light {weather}', { weather });
      if (group.startsWith('+')) weather = t('heavy {weather}', { weather });
      if (group.includes('VC')) weather = t('{weather} nearby', { weather });

      return capitalize(weather);
    }
  }

  const order = Object.keys(COVERS);
  const cover = clouds?.map(({ cover }) => cover).sort((a, b) => order.indexOf(b) - order.indexOf(a))[0];

  return t((cover && COVERS[cover]) || 'Clear');
}

/** Visibility in km: "10+" for the reports' upper limit. */
export function visibilityKm(visib: Metar['visib']): string | undefined {
  if (visib == null) return undefined;
  if (typeof visib === 'string' && visib.endsWith('+')) return '10+';

  const km = Number(visib) * 1.609;

  return Number.isFinite(km) ? formatNumber(km, Number.isInteger(Math.round(km * 10) / 10) ? 0 : 1) : undefined;
}
