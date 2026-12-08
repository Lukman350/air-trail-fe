import type { PlaneFilter } from '@/utils/planeFilter';
import { create } from 'zustand';

export const NO_FILTER: PlaneFilter = { airline: '', type: '', minAltitude: '', maxAltitude: '' };

const useFilter = create<PlaneFilter>(() => NO_FILTER);

export default useFilter;
