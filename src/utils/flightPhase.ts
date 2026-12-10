// No map imports here, so tests can run without a browser
import type { PathPoint } from '@/services/flightPath';
import type { Cat021 } from '@/features/traffic/model/cat021';

export type FlightPhase = 'On ground' | 'Take-off' | 'Climbing' | 'Cruise' | 'Descending' | 'Landing';

/**
 * Upstream sends no vertical speed, so this looks for the last path point at least 300 ft higher or
 * lower. Below 10,000 ft an aircraft often stays level for a while before landing or after takeoff;
 * that is not cruising yet.
 */
export function getFlightPhase({ flightLevel, onGround }: Cat021, path: PathPoint[], now = Date.now()): FlightPhase {
  if (onGround) return 'On ground';
  if (flightLevel == null) return 'Cruise';

  const isLow = flightLevel < 100;
  // An unknown altitude is stored as 0
  const last = path.filter((point) => Math.abs(point[2] - flightLevel) >= 3 && (isLow || point[2] > 0)).at(-1);

  if (last && now - last[3] < (isLow ? 5 * 60_000 : 90_000)) {
    if (last[2] < flightLevel) return isLow ? 'Take-off' : 'Climbing';

    return isLow ? 'Landing' : 'Descending';
  }

  // Fast on the runway, without having come down
  return flightLevel < 5 ? 'Take-off' : 'Cruise';
}
