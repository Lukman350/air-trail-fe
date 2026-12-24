import { create } from 'zustand';
import type { AftnResponse } from '../model/aftn';

interface PlaneSheetState {
  open: boolean;
  aftn: AftnResponse | null;
  /** ICAO codes of the airports this callsign usually flies between. Only loaded without AFTN data of this flight. */
  usualRoute: string[] | null;
  toggle: () => void;
  openSheet: () => void;
  closeSheet: () => void;
  setAftn: (aftn: AftnResponse | null) => void;
}

const usePlaneSheet = create<PlaneSheetState>()((set) => ({
  open: false,
  aftn: null,
  usualRoute: null,
  toggle: () => set((state) => ({ open: !state.open })),
  openSheet: () => set(() => ({ open: true })),
  closeSheet: () => set(() => ({ open: false })),
  setAftn: (aftn) => set({ aftn, usualRoute: null }),
}));

export default usePlaneSheet;
