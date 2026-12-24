import type { Cat021, Near } from './cat021';
import { formatNumber, t } from '@/shared/lib/i18n';

/** Two aircraft that are close together, or will be within two minutes. */
export interface Pair {
  plane: Cat021;
  other: Cat021;
  near: Near;
}

export const nameOf = (plane: Cat021) => plane.callsign?.trim() || plane.registration || plane.icaoAddress;

/** Each pair once, the closest first. */
export function findPairs(planes: Cat021[]): Pair[] {
  const byAddress = new Map(planes.map((plane) => [plane.icaoAddress, plane]));
  const pairs = new Map<string, Pair>();

  for (const plane of planes) {
    const other = plane.near && byAddress.get(plane.near.icaoAddress);

    // The other one can be gone already
    if (plane.near && other) pairs.set([plane.icaoAddress, other.icaoAddress].sort().join(), { plane, other, near: plane.near });
  }

  return [...pairs.values()].sort((a, b) => a.near.closest - b.near.closest);
}

/** How close a pair is, or will be. */
export function describeNear({ distance, height, closest, seconds }: Near) {
  if (!seconds) return t('{distance} NM, {height} ft apart', { distance: formatNumber(distance, 1), height: Math.round(height / 100) * 100 });

  const ahead = formatNumber(closest, 1);

  return seconds < 60 ? t('{distance} NM apart in {seconds} s', { distance: ahead, seconds }) : t('{distance} NM apart in {minutes} min', { distance: ahead, minutes: Math.round(seconds / 60) });
}
