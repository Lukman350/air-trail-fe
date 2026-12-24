/** Length in metres of airliners with two engines under the wing, which the 3D model looks like. Other types keep their icon. */
const lengths: Record<string, number> = {
  A318: 31, A319: 34, A19N: 34, A320: 38, A20N: 38, A321: 45, A21N: 45,
  A306: 54, A310: 47, A332: 59, A333: 64, A338: 59, A339: 64, A359: 67, A35K: 74,
  B733: 33, B734: 36, B735: 31, B736: 31, B737: 34, B738: 40, B739: 42, B37M: 36, B38M: 40, B39M: 42, B3XM: 44,
  B752: 47, B753: 54, B762: 49, B763: 55, B764: 61, B772: 64, B77L: 64, B773: 74, B77W: 74, B788: 57, B789: 63, B78X: 68,
  BCS1: 35, BCS3: 39, C919: 39, E170: 30, E75L: 32, E75S: 32, E190: 36, E195: 39, E290: 36, E295: 42,
};

/** The length of an airliner, or undefined when the 3D model does not look like this type. An unknown type shows as an A320, as its icon does. */
export const airlinerLength = (type?: string | null) => lengths[type?.toUpperCase() || 'A320'] as number | undefined;
