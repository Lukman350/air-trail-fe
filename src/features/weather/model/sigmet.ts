import { t, type Text } from '@/shared/lib/i18n';

/** A warning for aircraft in flight, from GET /sigmets. Heights in feet, times in unix ms. */
export interface Sigmet {
  firId: string;
  /** With its code, such as WAAF UJUNG PANDANG */
  firName: string;
  seriesId: string;
  hazard: string;
  /** Such as SEV, EMBD or ERUPTION MT SEMERU */
  qualifier: string;
  base: number | null;
  top: number | null;
  /** Where it moves to, such as NE, and how fast in knots; empty and 0 when it stays */
  direction: string;
  speed: number;
  /** NC, WKN, INTSF or empty */
  change: string;
  validFrom: number;
  validTo: number;
  raw: string;
  /** Outlines of [longitude, latitude] */
  areas: [number, number][][];
}

const HAZARDS: Record<string, string> = {
  VA: t('Volcanic ash'),
  TS: t('Thunderstorms'),
  TSGR: t('Thunderstorms with hail'),
  TC: t('Tropical cyclone'),
  TURB: t('Turbulence'),
  MTW: t('Mountain waves'),
  ICE: t('Icing'),
  DS: t('Dust storm'),
  SS: t('Sandstorm'),
};

const QUALIFIERS: Record<string, string> = {
  SEV: t('Severe'),
  HVY: t('Heavy'),
  EMBD: t('Hidden in other clouds'),
  OBSC: t('Hidden by haze or smoke'),
  FRQ: t('Close together'),
  SQL: t('In a line'),
};

const CHANGES: Record<string, string> = { NC: t('No change'), WKN: t('Weakening'), INTSF: t('Intensifying') };

const titleCase = (text: string) => text.toLowerCase().replace(/(^|[\s-])\p{L}/gu, (letter) => letter.toUpperCase());
const level = (feet: number) => (feet ? `FL${String(Math.round(feet / 100)).padStart(3, '0')}` : t('ground'));

function heights({ base, top }: Sigmet) {
  if (top == null) return base == null ? t('Not given') : t('Above {level}', { level: level(base) });
  return base == null ? t('Up to {level}', { level: level(top) }) : t('{base} to {top}', { base: titleCase(level(base)).replace(/^Fl/, 'FL'), top: level(top) });
}

/** A SIGMET in words. */
export const describeSigmet = (sigmet: Sigmet) => ({
  title: HAZARDS[sigmet.hazard] ?? sigmet.hazard,
  // The volcano, or how the weather is
  detail: QUALIFIERS[sigmet.qualifier] ?? titleCase(sigmet.qualifier.replace(/^ERUPTION /, '')),
  heights: heights(sigmet),
  movement: sigmet.speed ? t('{direction} at {speed} kt', { direction: t(sigmet.direction as Text), speed: sigmet.speed }) : t('None reported'),
  change: CHANGES[sigmet.change],
  region: titleCase(sigmet.firName.replace(`${sigmet.firId} `, '')),
});
