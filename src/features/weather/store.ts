import { create } from 'zustand';
import type { Sigmet } from './model/sigmet';

interface SigmetState {
  /** What the map shows; undefined when the layer is off or still loading */
  sigmets?: Sigmet[];
  /** The last request failed, so warnings can be missing */
  failed: boolean;
}

const useSigmets = create<SigmetState>(() => ({ failed: false }));

export default useSigmets;
