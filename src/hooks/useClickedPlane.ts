import type { Cat021 } from '@/services/useCat021';
import { create } from 'zustand';

interface UseClickedPlaneState {
  plane?: Cat021;
  /** Whether the camera follows the plane */
  following: boolean;
  setClickedPlane: (plane: Cat021 | undefined) => void;
  setFollowing: (following: boolean) => void;
}

const useClickedPlane = create<UseClickedPlaneState>((set) => ({
  plane: undefined,
  following: false,
  // Also called with newer data of the same plane
  setClickedPlane: (plane) => set((state) => ({ plane, following: state.following && plane?.icaoAddress === state.plane?.icaoAddress })),
  setFollowing: (following) => set({ following }),
}));

export default useClickedPlane;
