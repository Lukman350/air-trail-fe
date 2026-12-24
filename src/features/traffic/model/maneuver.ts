import type { Cat021 } from './cat021';

const maneuvers = {
  // Training and survey flights fly laps too
  holding: 'Holding',
  goAround: 'Go-around',
};

/** What the backend saw the aircraft do: fly laps, or break off its approach. */
export const getManeuver = ({ maneuver }: Pick<Cat021, 'maneuver'>) => (maneuver ? maneuvers[maneuver] : undefined);
