// Pomodoro + to-do list. Pure: the clock is passed in, so the timer is exact and testable. A running timer stores
// the moment it ends (not a countdown), so it keeps its time while the window is closed or the tab is asleep.
export type Phase = 'focus' | 'short' | 'long';

export interface Task { id: string; text: string; done: boolean; pomos: number }
export interface FocusCfg { focus: number; short: number; long: number; every: number } // minutes; long break every N focus sessions
export interface FocusState {
  tasks: Task[];
  activeId: string | null;
  phase: Phase;
  /** When a running phase ends (ms since epoch); null = not running. */
  endsAt: number | null;
  /** Milliseconds left while paused; null = untouched (full length). */
  left: number | null;
  /** Focus sessions finished in the current set of `every`. */
  cycle: number;
  total: number;
  today: { day: string; count: number };
  cfg: FocusCfg;
}

export const DEFAULT_CFG: FocusCfg = { focus: 25, short: 5, long: 15, every: 4 };
export const LIMITS = { focus: [1, 120], short: [1, 60], long: [1, 90], every: [2, 8] } as const;
export const MAX_TASKS = 50;

export const newFocus = (): FocusState => ({ tasks: [], activeId: null, phase: 'focus', endsAt: null, left: null, cycle: 0, total: 0, today: { day: '', count: 0 }, cfg: { ...DEFAULT_CFG } });

export const phaseMs = (cfg: FocusCfg, phase: Phase): number => cfg[phase] * 60_000;
export const running = (s: FocusState): boolean => s.endsAt !== null;

export function remaining(s: FocusState, now: number): number {
  if (s.endsAt !== null) return Math.max(0, s.endsAt - now);
  return s.left ?? phaseMs(s.cfg, s.phase);
}

export const fmt = (ms: number): string => {
  const t = Math.ceil(ms / 1000);
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};

export function start(s: FocusState, now: number): FocusState {
  if (running(s)) return s;
  return { ...s, endsAt: now + remaining(s, now), left: null };
}
export function pause(s: FocusState, now: number): FocusState {
  if (!running(s)) return s;
  return { ...s, left: remaining(s, now), endsAt: null };
}
export const reset = (s: FocusState): FocusState => ({ ...s, endsAt: null, left: null });

/** Complete the current phase right now (timer ran out, or the person skipped). */
export function finish(s: FocusState, day: string, credit: boolean): { state: FocusState; finished: Phase; credited: boolean } {
  const finished = s.phase;
  const base: FocusState = { ...s, endsAt: null, left: null };
  if (finished !== 'focus') return { state: { ...base, phase: 'focus' }, finished, credited: false };
  if (!credit) return { state: { ...base, phase: 'short' }, finished, credited: false };
  const done = s.cycle + 1;
  const long = done >= s.cfg.every;
  const state: FocusState = {
    ...base,
    cycle: long ? 0 : done,
    phase: long ? 'long' : 'short',
    total: s.total + 1,
    today: { day, count: (s.today.day === day ? s.today.count : 0) + 1 },
    tasks: s.activeId ? s.tasks.map((t) => (t.id === s.activeId ? { ...t, pomos: t.pomos + 1 } : t)) : s.tasks,
  };
  return { state, finished, credited: true };
}

/** Advance the clock: when a running phase has ended, finish it. */
export function tick(s: FocusState, now: number, day: string): { state: FocusState; finished: Phase | null; credited: boolean } {
  if (s.endsAt === null || now < s.endsAt) return { state: s, finished: null, credited: false };
  const r = finish(s, day, true);
  return { state: r.state, finished: r.finished, credited: r.credited };
}

/** Skip the current phase without credit. */
export const skip = (s: FocusState, day: string): FocusState => finish(s, day, false).state;

export const setPhase = (s: FocusState, phase: Phase): FocusState => ({ ...s, phase, endsAt: null, left: null });

export function setCfg(s: FocusState, patch: Partial<FocusCfg>): FocusState {
  const cfg = { ...s.cfg };
  for (const k of Object.keys(patch) as Array<keyof FocusCfg>) {
    const v = Math.round(Number(patch[k]));
    if (Number.isFinite(v)) cfg[k] = Math.min(LIMITS[k][1], Math.max(LIMITS[k][0], v));
  }
  return { ...s, cfg, left: s.endsAt === null ? null : s.left };
}

// ── Tasks ───────────────────────────────────────────────────────────────────
export function addTask(s: FocusState, text: string, id: string): FocusState {
  const t = text.trim().slice(0, 120);
  if (!t || s.tasks.length >= MAX_TASKS) return s;
  return { ...s, tasks: [...s.tasks, { id, text: t, done: false, pomos: 0 }], activeId: s.activeId ?? id };
}
export function toggleTask(s: FocusState, id: string): FocusState {
  const tasks = s.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t));
  const active = s.activeId === id && tasks.find((t) => t.id === id)?.done ? (tasks.find((t) => !t.done)?.id ?? null) : s.activeId;
  return { ...s, tasks, activeId: active };
}
export function removeTask(s: FocusState, id: string): FocusState {
  const tasks = s.tasks.filter((t) => t.id !== id);
  return { ...s, tasks, activeId: s.activeId === id ? (tasks.find((t) => !t.done)?.id ?? null) : s.activeId };
}
export const setActive = (s: FocusState, id: string | null): FocusState => (id === null || s.tasks.some((t) => t.id === id && !t.done) ? { ...s, activeId: id } : s);
export const clearDone = (s: FocusState): FocusState => ({ ...s, tasks: s.tasks.filter((t) => !t.done) });
export const doneCount = (s: FocusState): number => s.tasks.filter((t) => t.done).length;
export const pomosToday = (s: FocusState, day: string): number => (s.today.day === day ? s.today.count : 0);

export function sanitizeFocus(raw: unknown): FocusState {
  const base = newFocus();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Record<string, unknown>;
  const num = (x: unknown, d: number, lo = 0) => (typeof x === 'number' && Number.isFinite(x) ? Math.max(lo, Math.floor(x)) : d);
  const tasks = Array.isArray(r.tasks)
    ? r.tasks.filter((t): t is Task => !!t && typeof t === 'object' && typeof (t as Task).id === 'string' && typeof (t as Task).text === 'string').slice(0, MAX_TASKS).map((t) => ({ id: t.id.slice(0, 40), text: t.text.slice(0, 120), done: !!t.done, pomos: num(t.pomos, 0) }))
    : [];
  const phase: Phase = r.phase === 'short' || r.phase === 'long' ? r.phase : 'focus';
  const c = (r.cfg ?? {}) as Partial<FocusCfg>;
  const s: FocusState = {
    ...base,
    tasks,
    activeId: typeof r.activeId === 'string' && tasks.some((t) => t.id === r.activeId) ? (r.activeId as string) : null,
    phase,
    endsAt: typeof r.endsAt === 'number' && Number.isFinite(r.endsAt) ? r.endsAt : null,
    left: typeof r.left === 'number' && Number.isFinite(r.left) && r.left >= 0 ? r.left : null,
    cycle: num(r.cycle, 0),
    total: num(r.total, 0),
    today: { day: typeof (r.today as { day?: unknown } | undefined)?.day === 'string' ? (r.today as { day: string }).day : '', count: num((r.today as { count?: unknown } | undefined)?.count, 0) },
  };
  return setCfg(s, c);
}

export const CHEERS: Record<'focus' | 'short' | 'long', string[]> = {
  focus: ['Focus session done! You were amazing.', 'Another one down — I am so proud of you!', 'That was a good one. Stretch a little!', 'Nicely done! A break is well earned.'],
  short: ['Break is over — ready when you are!', 'Back to it? You have got this.'],
  long: ['That was a long, hard set. Welcome back, champion!', 'Fully recharged? Let us go again!'],
};
export const START_LINES = ['Let us focus together. I will be quiet!', 'Timer is on. You can do this!', 'Deep breath… go!'];
