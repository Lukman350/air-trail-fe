import type { Cat021, Near } from './cat021';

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
  if (!seconds) return `${distance.toFixed(1)} NM, ${Math.round(height / 100) * 100} ft apart`;

  return `${closest.toFixed(1)} NM apart in ${seconds < 60 ? `${seconds} s` : `${Math.round(seconds / 60)} min`}`;
}
