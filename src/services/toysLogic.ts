// Desktop toys: leeks you can drop anywhere. They fall to the floor, and Mini Miku walks over to eat them.
export interface Toy {
  id: string;
  kind: 'leek';
  x: number;
  y: number;
  vy: number;
  held: boolean;
}

export const MAX_TOYS = 5;
export const GRAVITY = 1800; // px/s²
export const MAX_FALL = 1400;

/** Add a toy, dropping the oldest if there are already `MAX_TOYS`. */
export function spawnToy(toys: Toy[], id: string, x: number, y: number, w: number): Toy[] {
  const t: Toy = { id, kind: 'leek', x: Math.min(Math.max(16, x), Math.max(16, w - 16)), y, vy: 0, held: false };
  return [...toys, t].slice(-MAX_TOYS);
}

export const removeToy = (toys: Toy[], id: string): Toy[] => toys.filter((t) => t.id !== id);

export const holdToy = (toys: Toy[], id: string, x: number, y: number, w: number, floorY: number): Toy[] =>
  toys.map((t) => (t.id === id ? { ...t, held: true, x: Math.min(Math.max(12, x), w - 12), y: Math.min(y, floorY), vy: 0 } : t));

export const dropToy = (toys: Toy[], id: string): Toy[] => toys.map((t) => (t.id === id ? { ...t, held: false, vy: 0 } : t));

/** Gravity step. Held toys stay put; toys reaching the floor settle there. Returns the same array when nothing moved. */
export function stepToys(toys: Toy[], floorY: number, dt: number): Toy[] {
  let changed = false;
  const out = toys.map((t) => {
    if (t.held) return t;
    if (t.y >= floorY && t.vy === 0) return t;
    changed = true;
    const vy = Math.min(MAX_FALL, t.vy + GRAVITY * dt);
    const y = t.y + vy * dt;
    return y >= floorY ? { ...t, y: floorY, vy: 0 } : { ...t, y, vy };
  });
  return changed ? out : toys;
}

export const isResting = (t: Toy, floorY: number): boolean => !t.held && t.y >= floorY - 0.5 && t.vy === 0;
export const restingToys = (toys: Toy[], floorY: number): Toy[] => toys.filter((t) => isResting(t, floorY));

/** Nearest resting toy to `x`, or null. */
export function nearestResting(toys: Toy[], x: number, floorY: number): Toy | null {
  let best: Toy | null = null;
  for (const t of restingToys(toys, floorY)) if (!best || Math.abs(t.x - x) < Math.abs(best.x - x)) best = t;
  return best;
}

/** Keep toys on screen after a resize. */
export const clampToys = (toys: Toy[], w: number, floorY: number): Toy[] => toys.map((t) => ({ ...t, x: Math.min(Math.max(12, t.x), Math.max(12, w - 12)), y: Math.min(t.y, floorY) }));
