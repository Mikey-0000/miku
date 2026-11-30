import { create } from './createStore';
import type { SnapZone } from './windowLogic';

/** Ephemeral: which snap zone the dragged window would land in (drives the preview overlay). */
export const useSnap = create<{ zone: SnapZone | null; set: (z: SnapZone | null) => void }>()((set) => ({
  zone: null,
  set: (zone) => set({ zone }),
}));
