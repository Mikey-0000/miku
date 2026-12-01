// Draggable desktop toys (leeks). Ephemeral: they are not saved between sessions.
import { create } from './createStore';
import { dropToy, holdToy, removeToy, spawnToy, stepToys, clampToys, type Toy } from '@/services/toysLogic';
import { uid } from '@/services/util';

interface ToyState {
  toys: Toy[];
  drop: (x: number, y: number, w: number) => string;
  hold: (id: string, x: number, y: number, w: number, floorY: number) => void;
  release: (id: string) => void;
  remove: (id: string) => void;
  step: (floorY: number, dt: number) => void;
  fit: (w: number, floorY: number) => void;
  clear: () => void;
}

export const useToys = create<ToyState>()((set, get) => ({
  toys: [],
  drop: (x, y, w) => {
    const id = uid('leek');
    set({ toys: spawnToy(get().toys, id, x, y, w) });
    return id;
  },
  hold: (id, x, y, w, floorY) => set({ toys: holdToy(get().toys, id, x, y, w, floorY) }),
  release: (id) => set({ toys: dropToy(get().toys, id) }),
  remove: (id) => set({ toys: removeToy(get().toys, id) }),
  step: (floorY, dt) => {
    const next = stepToys(get().toys, floorY, dt);
    if (next !== get().toys) set({ toys: next });
  },
  fit: (w, floorY) => set({ toys: clampToys(get().toys, w, floorY) }),
  clear: () => set({ toys: [] }),
}));
