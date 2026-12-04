// Leek Catch: move the basket, catch leeks, dodge onions. Pure and deterministic given the random source.
export const W = 360;
export const H = 480;
export const BASKET_W = 72;
export const BASKET_Y = H - 34;
export const MAX_LIVES = 5;
export const WIN_FLAG_SCORE = 30;

export type Kind = 'leek' | 'gold' | 'onion';
export interface Item { id: number; x: number; y: number; kind: Kind; vy: number }
export interface Game {
  px: number;
  items: Item[];
  score: number;
  lives: number;
  combo: number;
  bestCombo: number;
  caught: number;
  t: number;
  spawnIn: number;
  nextId: number;
  over: boolean;
  /** Short messages for the UI this step (cleared each step). */
  events: Array<'catch' | 'gold' | 'onion' | 'miss' | 'over'>;
}

export const newGame = (): Game => ({ px: W / 2, items: [], score: 0, lives: 3, combo: 0, bestCombo: 0, caught: 0, t: 0, spawnIn: 0.6, nextId: 1, over: false, events: [] });

export const speedAt = (t: number): number => Math.min(360, 130 + t * 4);
export const intervalAt = (t: number): number => Math.max(0.32, 0.95 - t * 0.011);
export const comboBonus = (combo: number): number => 1 + Math.min(4, Math.floor(combo / 5));

export const moveTo = (g: Game, x: number): Game => ({ ...g, px: Math.min(W - BASKET_W / 2, Math.max(BASKET_W / 2, x)) });
export const nudge = (g: Game, dir: -1 | 0 | 1, dt: number): Game => (dir === 0 ? g : moveTo(g, g.px + dir * 420 * dt));

function pickKind(r: number): Kind {
  if (r < 0.1) return 'onion';
  if (r < 0.17) return 'gold';
  return 'leek';
}

export function step(g0: Game, dt: number, rnd: () => number): Game {
  if (g0.over) return g0;
  const d = Math.min(0.05, Math.max(0, dt));
  let g: Game = { ...g0, t: g0.t + d, events: [], spawnIn: g0.spawnIn - d };
  let items = g.items;
  if (g.spawnIn <= 0) {
    const kind = pickKind(rnd());
    items = [...items, { id: g.nextId, x: 20 + rnd() * (W - 40), y: -16, kind, vy: speedAt(g.t) * (0.9 + rnd() * 0.25) }];
    g = { ...g, nextId: g.nextId + 1, spawnIn: intervalAt(g.t) };
  }
  const keep: Item[] = [];
  let { score, lives, combo, bestCombo, caught } = g;
  const events = [...g.events];
  for (const it of items) {
    const y = it.y + it.vy * d;
    const hit = y >= BASKET_Y - 8 && y <= BASKET_Y + 14 && Math.abs(it.x - g.px) <= BASKET_W / 2 + 8;
    if (hit) {
      if (it.kind === 'onion') {
        lives -= 1;
        combo = 0;
        events.push('onion');
      } else {
        const gain = (it.kind === 'gold' ? 5 : 1) * comboBonus(combo);
        score += gain;
        combo += 1;
        caught += 1;
        bestCombo = Math.max(bestCombo, combo);
        if (it.kind === 'gold') lives = Math.min(MAX_LIVES, lives + (combo % 3 === 0 ? 1 : 0));
        events.push(it.kind === 'gold' ? 'gold' : 'catch');
      }
    } else if (y > H + 10) {
      if (it.kind !== 'onion') {
        lives -= 1;
        combo = 0;
        events.push('miss');
      }
    } else keep.push({ ...it, y });
  }
  const over = lives <= 0;
  if (over) events.push('over');
  return { ...g, items: keep, score, lives: Math.max(0, lives), combo, bestCombo, caught, over, events };
}

export const KEY = 'miku-os:leekcatch:v1';
export function sanitizeBest(raw: unknown): { best: number; plays: number } {
  const r = (raw ?? {}) as Record<string, unknown>;
  const n = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x >= 0 ? Math.min(1e6, Math.floor(x)) : 0);
  return { best: n(r.best), plays: n(r.plays) };
}
