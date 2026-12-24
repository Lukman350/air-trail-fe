// No map imports here, so tests can run without a browser
import type { Cat021 } from './cat021';

/** An aircraft in the air is reported at least once a minute. After this long, ms, where it is drawn is a guess. */
export const ESTIMATED_AFTER = 120_000;

/** How long ago, in ms, a sensor last saw an aircraft that is drawn at a guessed position; undefined for others. */
export function getLostTime({ onGround, positionTimeMs }: Pick<Cat021, 'onGround' | 'positionTimeMs'>, now = Date.now()) {
  // Without a position time it comes from the playback
  const age = now - (positionTimeMs ?? now);

  return !onGround && age > ESTIMATED_AFTER ? age : undefined;
}
