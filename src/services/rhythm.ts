// Four-key rhythm game logic: chart generation, judgement and scoring. Pure and unit-tested.
import { rng } from './util';

export type Difficulty = 'easy' | 'normal' | 'hard';
export type Judgement = 'perfect' | 'great' | 'good' | 'miss';
export type Lane = 0 | 1 | 2 | 3;

export interface Note {
  id: number;
  lane: Lane;
  time: number; // seconds from track start
  judged?: Judgement;
}

export interface ChartOptions {
  bpm: number;
  duration: number; // seconds of audio
  startBeat: number;
  difficulty: Difficulty;
  seed: number;
}

/** Judgement windows in seconds (half-width). */
export const WINDOWS: Record<Difficulty, { perfect: number; great: number; good: number }> = {
  easy: { perfect: 0.07, great: 0.12, good: 0.18 },
  normal: { perfect: 0.05, great: 0.1, good: 0.15 },
  hard: { perfect: 0.04, great: 0.075, good: 0.11 },
};

export const BASE_POINTS: Record<Judgement, number> = { perfect: 1000, great: 700, good: 400, miss: 0 };
export const ACCURACY_WEIGHT: Record<Judgement, number> = { perfect: 1, great: 0.7, good: 0.4, miss: 0 };

export function generateChart(o: ChartOptions): Note[] {
  const r = rng(o.seed * 31 + (o.difficulty === 'easy' ? 1 : o.difficulty === 'normal' ? 2 : 3));
  const beat = 60 / o.bpm;
  const grid = o.difficulty === 'easy' ? beat : beat / 2;
  const density = o.difficulty === 'easy' ? 0.62 : o.difficulty === 'normal' ? 0.55 : 0.74;
  const notes: Note[] = [];
  let last: Lane = 1;
  let repeats = 0;
  const end = o.duration - 2.5;
  let id = 0;
  for (let t = o.startBeat * beat; t < end; t += grid) {
    const onBeat = Math.abs((t / beat) % 1) < 1e-6;
    if (r() > density + (onBeat ? 0.2 : 0)) continue;
    let lane = Math.floor(r() * 4) as Lane;
    if (lane === last) {
      repeats += 1;
      if (repeats >= 2) lane = ((lane + 1 + Math.floor(r() * 3)) % 4) as Lane;
    } else repeats = 0;
    last = lane;
    notes.push({ id: id++, lane, time: round3(t) });
    if (o.difficulty === 'hard' && r() < 0.09) {
      const other = ((lane + 2) % 4) as Lane;
      notes.push({ id: id++, lane: other, time: round3(t) });
    }
    if (o.difficulty === 'hard' && !onBeat && r() < 0.14) {
      notes.push({ id: id++, lane: ((lane + 1) % 4) as Lane, time: round3(t + grid / 2) });
    }
  }
  return notes.sort((a, b) => a.time - b.time || a.lane - b.lane).map((n, i) => ({ ...n, id: i }));
}

const round3 = (n: number) => Math.round(n * 1000) / 1000;

export function judgeDelta(deltaSec: number, d: Difficulty): Judgement | null {
  const a = Math.abs(deltaSec);
  const w = WINDOWS[d];
  if (a <= w.perfect) return 'perfect';
  if (a <= w.great) return 'great';
  if (a <= w.good) return 'good';
  return null;
}

export interface Stats {
  perfect: number;
  great: number;
  good: number;
  miss: number;
  combo: number;
  maxCombo: number;
  score: number;
}

export const emptyStats = (): Stats => ({ perfect: 0, great: 0, good: 0, miss: 0, combo: 0, maxCombo: 0, score: 0 });

export function applyJudgement(s: Stats, j: Judgement): Stats {
  const next = { ...s, [j]: s[j] + 1 } as Stats;
  if (j === 'miss') next.combo = 0;
  else {
    next.combo = s.combo + 1;
    next.maxCombo = Math.max(s.maxCombo, next.combo);
    next.score = s.score + Math.round(BASE_POINTS[j] * (1 + Math.min(next.combo, 50) / 100));
  }
  return next;
}

export function accuracy(s: Stats): number {
  const total = s.perfect + s.great + s.good + s.miss;
  if (total === 0) return 1;
  return (s.perfect * 1 + s.great * 0.7 + s.good * 0.4) / total;
}

export type Grade = 'S' | 'A' | 'B' | 'C' | 'D';
export function gradeFor(acc: number): Grade {
  if (acc >= 0.93) return 'S';
  if (acc >= 0.85) return 'A';
  if (acc >= 0.7) return 'B';
  if (acc >= 0.5) return 'C';
  return 'D';
}

export class RhythmGame {
  notes: Note[];
  stats: Stats = emptyStats();
  private cursor = 0;

  constructor(notes: Note[], public difficulty: Difficulty) {
    this.notes = notes.map((n) => ({ ...n }));
  }

  get total() {
    return this.notes.length;
  }

  get judgedCount() {
    return this.stats.perfect + this.stats.great + this.stats.good + this.stats.miss;
  }

  get finished() {
    return this.judgedCount >= this.total;
  }

  /** Player pressed `lane` at `time`; returns the judgement or null if nothing was in range. */
  press(lane: Lane, time: number): Judgement | null {
    const w = WINDOWS[this.difficulty].good;
    let best: Note | null = null;
    for (let i = this.cursor; i < this.notes.length; i++) {
      const n = this.notes[i];
      if (n.time - time > w) break;
      if (n.lane !== lane || n.judged) continue;
      if (Math.abs(n.time - time) <= w && (!best || Math.abs(n.time - time) < Math.abs(best.time - time))) best = n;
    }
    if (!best) return null;
    const j = judgeDelta(best.time - time, this.difficulty);
    if (!j) return null;
    best.judged = j;
    this.stats = applyJudgement(this.stats, j);
    this.advance();
    return j;
  }

  /** Mark notes that passed their window as misses. Returns how many were missed. */
  sweep(time: number): number {
    const w = WINDOWS[this.difficulty].good;
    let missed = 0;
    for (let i = this.cursor; i < this.notes.length; i++) {
      const n = this.notes[i];
      if (n.time + w >= time) break;
      if (!n.judged) {
        n.judged = 'miss';
        this.stats = applyJudgement(this.stats, 'miss');
        missed++;
      }
    }
    this.advance();
    return missed;
  }

  private advance() {
    while (this.cursor < this.notes.length && this.notes[this.cursor].judged) this.cursor++;
  }

  result() {
    const acc = accuracy(this.stats);
    return { ...this.stats, accuracy: acc, grade: gradeFor(acc), fullCombo: this.stats.miss === 0 && this.total > 0 };
  }
}

/** Combo thresholds that trigger a celebration effect. */
export const COMBO_MILESTONES = [10, 25, 50, 100, 200, 300];

/** The milestone crossed when going from `prev` to `next` combo, or null. */
export function comboMilestone(prev: number, next: number): number | null {
  if (next <= prev) return null;
  let hit: number | null = null;
  for (const m of COMBO_MILESTONES) if (prev < m && next >= m) hit = m;
  return hit;
}

/** 0..5 intensity tier used to scale visual effects with the current combo. */
export function comboTier(combo: number): number {
  return COMBO_MILESTONES.filter((m) => combo >= m).length;
}
