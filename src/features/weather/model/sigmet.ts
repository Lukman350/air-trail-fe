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
  VA: 'Volcanic ash',
  TS: 'Thunderstorms',
  TSGR: 'Thunderstorms with hail',
  TC: 'Tropical cyclone',
  TURB: 'Turbulence',
  MTW: 'Mountain waves',
  ICE: 'Icing',
  DS: 'Dust storm',
  SS: 'Sandstorm',
};

const QUALIFIERS: Record<string, string> = {
  SEV: 'Severe',
  HVY: 'Heavy',
  EMBD: 'Hidden in other clouds',
  OBSC: 'Hidden by haze or smoke',
  FRQ: 'Close together',
  SQL: 'In a line',
};

const CHANGES: Record<string, string> = { NC: 'No change', WKN: 'Weakening', INTSF: 'Intensifying' };

const titleCase = (text: string) => text.toLowerCase().replace(/(^|[\s-])\p{L}/gu, (letter) => letter.toUpperCase());
const level = (feet: number) => (feet ? `FL${String(Math.round(feet / 100)).padStart(3, '0')}` : 'ground');

function heights({ base, top }: Sigmet) {
  if (top == null) return base == null ? 'Not given' : `Above ${level(base)}`;
  return base == null ? `Up to ${level(top)}` : `${titleCase(level(base)).replace(/^Fl/, 'FL')} to ${level(top)}`;
}

/** A SIGMET in words. */
export const describeSigmet = (sigmet: Sigmet) => ({
  title: HAZARDS[sigmet.hazard] ?? sigmet.hazard,
  // The volcano, or how the weather is
  detail: QUALIFIERS[sigmet.qualifier] ?? titleCase(sigmet.qualifier.replace(/^ERUPTION /, '')),
  heights: heights(sigmet),
  movement: sigmet.speed ? `${sigmet.direction} at ${sigmet.speed} kt` : 'None reported',
  change: CHANGES[sigmet.change],
  region: titleCase(sigmet.firName.replace(`${sigmet.firId} `, '')),
});
