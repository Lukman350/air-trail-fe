import { fetchWaypoints } from '../api';
import { create } from 'zustand';
import type { Waypoint } from '../model/waypoint';

interface WaypointState {
  waypoints: Waypoint[];
  fetchWaypoints: () => Promise<void>;
}

const useWaypoint = create<WaypointState>((set) => ({
  waypoints: [],
  fetchWaypoints: async () => set({ waypoints: await fetchWaypoints() }),
}));

export default useWaypoint;
