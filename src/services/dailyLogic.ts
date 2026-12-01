// Daily challenge: one deterministic goal per calendar day (alternating Arcade and Puzzle), plus a streak.
import { hashString } from './util';

export type DailyKind = 'arcade' | 'puzzle';
export type Diff = 'easy' | 'normal' | 'hard';

export interface ArcadeDaily {
  kind: 'arcade';
  day: string;
  trackId: string;
  trackTitle: string;
  diff: Diff;
  goal: { type: 'accuracy'; min: number } | { type: 'combo'; min: number };
  text: string;
}
export interface PuzzleDaily {
  kind: 'puzzle';
  day: string;
  photoId: string;
  n: 3 | 4;
  maxSecs: number;
  text: string;
}
export type Daily = ArcadeDaily | PuzzleDaily;

const TRACKS: Array<{ id: string; title: string }> = [
  { id: 'demo-circuit', title: 'Teal Circuit' },
  { id: 'demo-sakura', title: 'Sakura Static' },
  { id: 'demo-resonance', title: 'Resonance 39' },
];
const PHOTO_IDS = Array.from({ length: 10 }, (_, i) => `miku-${String(i + 1).padStart(2, '0')}`);
const DIFFS: Diff[] = ['easy', 'normal', 'hard'];
const MIN_ACC: Record<Diff, number> = { easy: 0.9, normal: 0.85, hard: 0.75 };

/** Days since 1970-01-01 for a `YYYY-MM-DD` key (calendar arithmetic, no time zones involved). */
export function dayNumber(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return Math.floor(Date.UTC(y, (m || 1) - 1, d || 1) / 86400000);
}
export const daysBetween = (a: string, b: string): number => dayNumber(b) - dayNumber(a);
export const dayKey = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function dailyFor(day: string): Daily {
  const h = hashString('miku-daily:' + day);
  const kind: DailyKind = dayNumber(day) % 2 === 0 ? 'arcade' : 'puzzle';
  if (kind === 'arcade') {
    const track = TRACKS[h % TRACKS.length];
    const diff = DIFFS[(h >>> 3) % DIFFS.length];
    const comboGoal = (h >>> 6) % 2 === 1;
    const goal = comboGoal ? ({ type: 'combo', min: diff === 'hard' ? 40 : diff === 'normal' ? 60 : 80 } as const) : ({ type: 'accuracy', min: MIN_ACC[diff] } as const);
    const text = `Play “${track.title}” on ${diff.toUpperCase()} and ${goal.type === 'combo' ? `reach a ${goal.min}-note combo` : `finish with ${Math.round(goal.min * 100)}% accuracy or better`}.`;
    return { kind, day, trackId: track.id, trackTitle: track.title, diff, goal, text };
  }
  const n = (h >>> 4) % 2 === 0 ? 3 : 4;
  const maxSecs = n === 3 ? 120 : 300;
  const photoId = PHOTO_IDS[(h >>> 7) % PHOTO_IDS.length];
  return { kind, day, photoId, n, maxSecs, text: `Solve the ${n}×${n} sliding puzzle (${photoId}) in under ${Math.floor(maxSecs / 60)} minutes.` };
}

export interface ArcadeRun { trackId: string; diff: Diff; custom: boolean; accuracy: number; maxCombo: number }
export interface PuzzleRun { photoId: string; n: number; mode: string; secs: number }

export function arcadeMet(d: ArcadeDaily, r: ArcadeRun): boolean {
  if (r.custom || r.trackId !== d.trackId || r.diff !== d.diff) return false;
  return d.goal.type === 'combo' ? r.maxCombo >= d.goal.min : r.accuracy >= d.goal.min;
}
export function puzzleMet(d: PuzzleDaily, r: PuzzleRun): boolean {
  return r.mode === 'slide' && r.photoId === d.photoId && r.n === d.n && r.secs <= d.maxSecs;
}

export interface DailyState {
  lastDone: string; // day key of the last completed challenge
  streak: number;
  best: number;
  total: number;
}
export const newDailyState = (): DailyState => ({ lastDone: '', streak: 0, best: 0, total: 0 });

/** Mark `day` complete. Completing the same day twice does nothing; a gap of more than a day restarts the streak. */
export function complete(s: DailyState, day: string): { state: DailyState; fresh: boolean } {
  if (s.lastDone === day) return { state: s, fresh: false };
  const streak = s.lastDone && daysBetween(s.lastDone, day) === 1 ? s.streak + 1 : 1;
  return { state: { lastDone: day, streak, best: Math.max(s.best, streak), total: s.total + 1 }, fresh: true };
}

/** The streak as it should be displayed on `today`: it survives until the end of the next day, then lapses. */
export function liveStreak(s: DailyState, today: string): number {
  if (!s.lastDone) return 0;
  return daysBetween(s.lastDone, today) <= 1 ? s.streak : 0;
}
export const doneToday = (s: DailyState, today: string): boolean => s.lastDone === today;

export function sanitizeDaily(raw: unknown): DailyState {
  const r = (raw ?? {}) as Partial<DailyState>;
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
  return { lastDone: typeof r.lastDone === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.lastDone) ? r.lastDone : '', streak: n(r.streak), best: n(r.best), total: n(r.total) };
}
