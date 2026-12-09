import type { AircraftIcon } from './icons';

/**
 * The spinning rotor of each helicopter icon: the number of blades, and their length compared to half the icon.
 * The helicopter without blades is in public/assets/icons/helicopters, with the middle of the rotor in the middle of the image.
 */
export const rotors: Partial<Record<AircraftIcon, { blades: number; length: number }>> = {
  a139: { blades: 5, length: 0.71 },
  a149: { blades: 5, length: 0.67 },
  a169: { blades: 5, length: 0.73 },
  a189: { blades: 5, length: 0.66 },
  as32: { blades: 5, length: 0.67 },
  as50: { blades: 3, length: 0.63 },
  b06: { blades: 2, length: 0.58 },
  b105: { blades: 4, length: 0.66 },
  b407: { blades: 4, length: 0.64 },
  ec45: { blades: 4, length: 0.66 },
  eh10: { blades: 5, length: 0.65 },
  g2ca: { blades: 3, length: 0.77 },
  h160: { blades: 5, length: 0.77 },
  h60: { blades: 4, length: 0.69 },
  h64: { blades: 4, length: 0.7 },
  r22: { blades: 2, length: 0.72 },
  r44: { blades: 2, length: 0.72 },
  r66: { blades: 2, length: 0.73 },
  s92: { blades: 4, length: 0.67 },
};
