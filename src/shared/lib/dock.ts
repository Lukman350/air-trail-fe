import { create } from 'zustand';

export type DockId = 'filter' | 'layer' | 'playback' | 'alerts' | 'nearby' | 'about';

interface DockState {
  /** The dock panel that is open; one at a time. */
  open: DockId | null;
  toggle: (id: DockId) => void;
  show: (id: DockId) => void;
  close: () => void;
}

/** Which panel of the bottom dock is open. In shared, so a feature can open one without importing the app. */
export const useDock = create<DockState>()((set, get) => ({
  open: null,
  toggle: (id) => set({ open: get().open === id ? null : id }),
  show: (id) => set({ open: id }),
  close: () => set({ open: null }),
}));
