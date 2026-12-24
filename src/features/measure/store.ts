import { create } from 'zustand';
import measureLayer from './map/measureLayer';
import type { MeasurePoint } from './model/measure';

interface MeasureState {
  /** While on, clicks on the map choose points instead of aircraft */
  active: boolean;
  /** At most two */
  points: MeasurePoint[];
  toggle: () => void;
  /** The third point starts over. */
  add: (point: MeasurePoint) => void;
}

const useMeasure = create<MeasureState>()((set, get) => {
  const setPoints = (points: MeasurePoint[]) => {
    measureLayer.set(points);
    set({ points });
  };

  return {
    active: false,
    points: [],
    toggle: () => {
      set({ active: !get().active });
      setPoints([]);
    },
    add: (point) => setPoints(get().points.length === 2 ? [point] : [...get().points, point]),
  };
});

export default useMeasure;
