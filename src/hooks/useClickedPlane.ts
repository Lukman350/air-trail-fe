import type { PathPoint } from '@/services/flightPath';
import type { Cat021 } from '@/features/traffic/model/cat021';
import { create } from 'zustand';
import { unfollow } from '@/shared/map/view';

interface UseClickedPlaneState {
  plane?: Cat021;
  /** Where the plane has flown, oldest first. Set by flightPath.ts. */
  path: PathPoint[];
  /** Whether the camera follows the plane */
  following: boolean;
  setClickedPlane: (plane: Cat021 | undefined) => void;
  setFollowing: (following: boolean) => void;
}

const useClickedPlane = create<UseClickedPlaneState>((set) => ({
  plane: undefined,
  path: [],
  following: false,
  // Also called with newer data of the same plane
  setClickedPlane: (plane) => set((state) => ({ plane, following: state.following && plane?.icaoAddress === state.plane?.icaoAddress })),
  setFollowing: (following) => set({ following }),
}));

// Another plane, or the Follow button, ends following
useClickedPlane.subscribe(({ following }) => {
  if (!following) unfollow();
});

export default useClickedPlane;
