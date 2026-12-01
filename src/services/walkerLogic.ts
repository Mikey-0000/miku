// Pure behaviour model for "Mini Miku": a small companion that strolls along the taskbar, hops onto
// window title bars, dances to music, naps when you are away, and jumps when a dragged window hits her.
export type Pose = 'idle' | 'walk' | 'sit' | 'startle' | 'dance' | 'sleep' | 'fall' | 'eat';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** A title bar she can sit on: the walkable span and the y of its top edge. */
export interface Perch {
  id: string;
  x1: number;
  x2: number;
  y: number;
}
export interface Walker {
  x: number;
  y: number;
  dir: 1 | -1;
  pose: Pose;
  /** Timestamp (ms) at which the current pose ends (where it is timed). */
  until: number;
  /** Timestamp the current pose started, used for waking from sleep. */
  since: number;
  target: number | null;
  perch: string | null;
  /** Short speech-bubble text and when it was set. */
  say: string;
  sayAt: number;
  /** How many leeks she has finished eating (the caller removes the toy when this goes up). */
  ate: number;
}
export interface Env {
  w: number;
  floorY: number;
  perches: Perch[];
  /** The window being dragged right now, if any, and its id. */
  dragging: Rect | null;
  draggingId: string | null;
  playing: boolean;
  now: number;
  /** Timestamp of the last user input. */
  idleSince: number;
  /** x of the nearest leek resting on the floor, if any — she is drawn to it. */
  leekX?: number | null;
  rnd: () => number;
}

export const BODY = { w: 36, h: 58 };
export const WALK_SPEED = 42; // px/s
export const FLEE_SPEED = 240;
export const FALL_SPEED = 700;
export const SLEEP_AFTER_MS = 90_000;
const MARGIN = 32;

export const newWalker = (x: number, floorY: number, now = 0): Walker => ({ x, y: floorY, dir: 1, pose: 'idle', until: now + 1200, since: now, target: null, perch: null, say: '', sayAt: 0, ate: 0 });

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const bodyRect = (s: Pick<Walker, 'x' | 'y'>): Rect => ({ x: s.x - BODY.w / 2, y: s.y - BODY.h, w: BODY.w, h: BODY.h });
export const overlaps = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

const say = (s: Walker, text: string, now: number): Walker => ({ ...s, say: text, sayAt: now });

const SIT_LINES = ['Comfy window!', 'Nice view from up here.', 'Mind if I sit?', 'Bench seat acquired.'];
const STARTLE_LINES = ['Whoa!', 'Hey, watch it!', 'Eep!', 'Coming through?!'];

/** Advance the walker by `dt` seconds. Pure: returns a new state. */
export function tick(prev: Walker, env: Env, dt: number): Walker {
  let s = { ...prev };
  const { now, rnd } = env;
  const hi = Math.max(MARGIN + 1, env.w - MARGIN);

  // Falling back to the floor (perch vanished, or she hopped down).
  if (s.pose === 'fall') {
    s.y = Math.min(env.floorY, s.y + FALL_SPEED * dt);
    if (s.y >= env.floorY) return { ...s, y: env.floorY, pose: 'idle', until: now + 800 + rnd() * 1500, since: now };
    return s;
  }

  // Sitting on a title bar: ride along with the window.
  if (s.perch) {
    const p = env.perches.find((q) => q.id === s.perch);
    if (!p || s.y > env.floorY + 1) return { ...s, perch: null, pose: 'fall' };
    s.x = clamp(s.x, p.x1, p.x2);
    s.y = p.y;
    if (now >= s.until) return say({ ...s, perch: null, pose: 'fall', since: now }, 'Down I go!', now);
    return s;
  }

  // Startle: a dragged window hits her.
  if (env.dragging && s.pose !== 'startle' && overlaps(env.dragging, bodyRect(s))) {
    const away: 1 | -1 = s.x < env.dragging.x + env.dragging.w / 2 ? -1 : 1;
    const target = clamp(s.x + away * 140, MARGIN, hi);
    return say({ ...s, pose: 'startle', dir: away, target, until: now + 900, since: now }, STARTLE_LINES[Math.floor(rnd() * STARTLE_LINES.length)], now);
  }

  switch (s.pose) {
    case 'startle': {
      if (s.target !== null) s.x += Math.sign(s.target - s.x) * Math.min(Math.abs(s.target - s.x), FLEE_SPEED * dt);
      if (now >= s.until) return { ...s, pose: 'idle', target: null, until: now + 600, since: now };
      return s;
    }
    case 'eat':
      return now >= s.until ? { ...s, pose: 'idle', ate: s.ate + 1, until: now + 900, since: now } : s;
    case 'walk': {
      // A leek on the floor beats wandering: head straight for it.
      if (env.leekX != null) s.target = env.leekX;
      const t = s.target ?? s.x;
      const step = Math.min(Math.abs(t - s.x), WALK_SPEED * dt);
      s.x += Math.sign(t - s.x) * step;
      if (Math.abs(t - s.x) < 1) {
        if (env.leekX != null && Math.abs(env.leekX - s.x) < 14) return say({ ...s, pose: 'eat', target: null, until: now + 1300, since: now }, 'Leek!! Nom nom.', now);
        return { ...s, pose: 'idle', target: null, until: now + 1500 + rnd() * 3000, since: now };
      }
      return s;
    }
    case 'dance':
      return now >= s.until ? { ...s, pose: 'idle', until: now + 1500, since: now } : s;
    case 'sleep':
      // Any input after she dozed off wakes her.
      if (env.idleSince > s.since || now >= s.until) return say({ ...s, pose: 'idle', until: now + 1500, since: now }, 'Mm? I am awake!', now);
      return s;
    default: {
      // idle: decide what to do next
      if (now < s.until) return s;
      const r = rnd();
      if (env.leekX != null && now - env.idleSince <= SLEEP_AFTER_MS) return say({ ...s, pose: 'walk', target: env.leekX, dir: env.leekX >= s.x ? 1 : -1, since: now }, 'Is that a leek?!', now);
      if (now - env.idleSince > SLEEP_AFTER_MS) return { ...s, pose: 'sleep', until: now + 25_000, since: now };
      if (env.playing && r < 0.35) return { ...s, pose: 'dance', until: now + 3500, since: now };
      // No perch-hopping while the user is dragging a window.
      if (env.perches.length > 0 && !env.dragging && r < 0.65) return hopOnto(s, env.perches[Math.floor(rnd() * env.perches.length)], env);
      const target = MARGIN + rnd() * (hi - MARGIN);
      return { ...s, pose: 'walk', target, dir: target >= s.x ? 1 : -1, since: now };
    }
  }
}

/** Jump onto a title bar at a random spot along it. */
export function hopOnto(s: Walker, p: Perch, env: Pick<Env, 'now' | 'rnd'>): Walker {
  const x = p.x1 + env.rnd() * Math.max(0, p.x2 - p.x1);
  return say({ ...s, x, y: p.y, perch: p.id, pose: 'sit', target: null, dir: env.rnd() < 0.5 ? 1 : -1, until: env.now + 9000 + env.rnd() * 8000, since: env.now }, SIT_LINES[Math.floor(env.rnd() * SIT_LINES.length)], env.now);
}

/** Title-bar perches for the given window rects (screen coordinates); skips ones too narrow to sit on or off-screen. */
export function perchesFrom(wins: Array<{ id: string; left: number; right: number; top: number }>, viewportH: number): Perch[] {
  return wins
    .filter((w) => w.right - w.left >= 160 && w.top > 40 && w.top < viewportH - 120)
    .map((w) => ({ id: w.id, x1: w.left + 24, x2: w.right - 140, y: w.top }));
}
