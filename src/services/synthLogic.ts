// Synth Studio logic: scales, voice presets, a 16-step pattern, and the event list it produces.
// Everything here is pure so it can be unit-tested and reused for live playback and offline (WAV) rendering.
export const STEPS = 16;
export const MELODY_ROWS = 8;
export type DrumId = 'kick' | 'snare' | 'hat';
export const DRUMS: DrumId[] = ['kick', 'snare', 'hat'];

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const SCALES: Record<string, { name: string; steps: number[] }> = {
  pent: { name: 'Minor pentatonic', steps: [0, 3, 5, 7, 10] },
  major: { name: 'Major', steps: [0, 2, 4, 5, 7, 9, 11] },
  dorian: { name: 'Dorian', steps: [0, 2, 3, 5, 7, 9, 10] },
  miku: { name: 'Teal (Lydian)', steps: [0, 2, 4, 6, 7, 9, 11] },
};

export interface Voice {
  id: string;
  name: string;
  jp: string;
  wave: OscillatorType;
  attack: number;
  release: number;
  vibrato: number; // Hz depth in cents
  cutoff: number; // low-pass filter Hz
  detune: number; // cents between the two stacked oscillators
  gain: number;
  octave: number; // -1, 0, +1 relative shift
}

/** "Vocaloid-style" voices: bright, vibrato-laden leads, soft pads, and chip sounds. */
export const VOICES: Voice[] = [
  { id: 'diva', name: 'Virtual Diva', jp: 'ディーバ', wave: 'sawtooth', attack: 0.02, release: 0.25, vibrato: 18, cutoff: 3800, detune: 7, gain: 0.16, octave: 0 },
  { id: 'teal-pad', name: 'Teal Pad', jp: 'パッド', wave: 'triangle', attack: 0.18, release: 0.6, vibrato: 6, cutoff: 2200, detune: 10, gain: 0.2, octave: 0 },
  { id: 'pluck', name: 'Leek Pluck', jp: 'プラック', wave: 'square', attack: 0.004, release: 0.18, vibrato: 0, cutoff: 3000, detune: 0, gain: 0.12, octave: 0 },
  { id: 'bass', name: 'Sub Bass', jp: 'ベース', wave: 'sine', attack: 0.01, release: 0.2, vibrato: 0, cutoff: 900, detune: 0, gain: 0.3, octave: -1 },
  { id: 'chip', name: '8-bit Idol', jp: 'チップ', wave: 'square', attack: 0.002, release: 0.08, vibrato: 0, cutoff: 8000, detune: 0, gain: 0.09, octave: 0 },
  { id: 'bell', name: 'Sakura Bell', jp: 'ベル', wave: 'sine', attack: 0.002, release: 0.9, vibrato: 4, cutoff: 9000, detune: 3, gain: 0.18, octave: 1 },
];
export const voiceById = (id: string): Voice => VOICES.find((v) => v.id === id) ?? VOICES[0];

export interface Pattern {
  bpm: number;
  root: number; // 0..11
  octave: number; // octave of the root, 2..5
  scale: keyof typeof SCALES | string;
  voice: string;
  swing: number; // 0..0.5 delay applied to odd steps (fraction of a step)
  melody: boolean[][]; // [row][step], row 0 = lowest note
  drums: Record<DrumId, boolean[]>;
}

export const emptyRow = (): boolean[] => Array.from({ length: STEPS }, () => false);
export const emptyPattern = (): Pattern => ({
  bpm: 128, root: 0, octave: 4, scale: 'miku', voice: 'diva', swing: 0,
  melody: Array.from({ length: MELODY_ROWS }, emptyRow),
  drums: { kick: emptyRow(), snare: emptyRow(), hat: emptyRow() },
});

/** A pleasant starter pattern so the first Play already sounds like something. */
export function demoPattern(): Pattern {
  const p = emptyPattern();
  const m = (row: number, steps: number[]) => steps.forEach((s) => (p.melody[row][s] = true));
  m(4, [0, 6, 8]); m(5, [2, 10]); m(6, [4, 12, 14]); m(3, [7, 15]);
  [0, 4, 8, 12].forEach((s) => (p.drums.kick[s] = true));
  [4, 12].forEach((s) => (p.drums.snare[s] = true));
  for (let s = 0; s < STEPS; s += 2) p.drums.hat[s] = true;
  return p;
}

export const midiToFreq = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);
export const midiName = (m: number): string => NOTE_NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);

/** MIDI notes for the melody rows, lowest first, walking up the scale across octaves. */
export function rowNotes(p: Pick<Pattern, 'root' | 'octave' | 'scale'>): number[] {
  const steps = (SCALES[p.scale] ?? SCALES.miku).steps;
  const base = 12 * (p.octave + 1) + p.root;
  return Array.from({ length: MELODY_ROWS }, (_, i) => base + steps[i % steps.length] + 12 * Math.floor(i / steps.length));
}

export const stepSeconds = (bpm: number): number => 60 / bpm / 4;
export const loopSeconds = (p: Pick<Pattern, 'bpm'>): number => stepSeconds(p.bpm) * STEPS;

export type SynthEvent =
  | { kind: 'note'; time: number; midi: number; dur: number }
  | { kind: DrumId; time: number };

/** All events of `loops` repetitions, sorted by time. Swing delays odd steps; adjacent notes in a row are tied into one longer note. */
export function buildEvents(p: Pattern, loops = 1): SynthEvent[] {
  const step = stepSeconds(p.bpm);
  const notes = rowNotes(p);
  const out: SynthEvent[] = [];
  const at = (s: number, l: number) => (l * STEPS + s) * step + (s % 2 === 1 ? p.swing * step : 0);
  for (let l = 0; l < loops; l++) {
    for (let r = 0; r < MELODY_ROWS; r++) {
      for (let s = 0; s < STEPS; s++) {
        if (!p.melody[r]?.[s]) continue;
        let len = 1;
        while (s + len < STEPS && p.melody[r][s + len]) len++;
        out.push({ kind: 'note', time: at(s, l), midi: notes[r], dur: len * step * 0.95 });
        s += len - 1;
      }
    }
    for (const d of DRUMS) for (let s = 0; s < STEPS; s++) if (p.drums[d]?.[s]) out.push({ kind: d, time: at(s, l) });
  }
  return out.sort((a, b) => a.time - b.time);
}

/** Keyboard layout: computer key → semitone offset from the octave's C. */
export const KEY_MAP: Record<string, number> = { KeyA: 0, KeyW: 1, KeyS: 2, KeyE: 3, KeyD: 4, KeyF: 5, KeyT: 6, KeyG: 7, KeyY: 8, KeyH: 9, KeyU: 10, KeyJ: 11, KeyK: 12, KeyO: 13, KeyL: 14 };

export function toggleCell(p: Pattern, kind: 'melody' | DrumId, row: number, step: number): Pattern {
  if (kind === 'melody') {
    const melody = p.melody.map((r, i) => (i === row ? r.map((v, s) => (s === step ? !v : v)) : r.slice()));
    return { ...p, melody };
  }
  return { ...p, drums: { ...p.drums, [kind]: p.drums[kind].map((v, s) => (s === step ? !v : v)) } };
}

export const countCells = (p: Pattern): number => p.melody.flat().filter(Boolean).length + DRUMS.reduce((n, d) => n + p.drums[d].filter(Boolean).length, 0);

/** Accepts whatever came out of storage and returns a safe pattern (never throws). */
export function sanitize(raw: unknown): Pattern {
  const base = emptyPattern();
  if (!raw || typeof raw !== 'object') return demoPattern();
  const r = raw as Partial<Pattern>;
  const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
  const row = (x: unknown) => (Array.isArray(x) ? Array.from({ length: STEPS }, (_, i) => x[i] === true) : emptyRow());
  return {
    bpm: Math.min(200, Math.max(60, Math.round(num(r.bpm, base.bpm)))),
    root: Math.min(11, Math.max(0, Math.round(num(r.root, 0)))),
    octave: Math.min(5, Math.max(2, Math.round(num(r.octave, 4)))),
    scale: typeof r.scale === 'string' && r.scale in SCALES ? r.scale : base.scale,
    voice: typeof r.voice === 'string' && VOICES.some((v) => v.id === r.voice) ? r.voice : base.voice,
    swing: Math.min(0.5, Math.max(0, num(r.swing, 0))),
    melody: Array.from({ length: MELODY_ROWS }, (_, i) => row((r.melody as unknown[] | undefined)?.[i])),
    drums: { kick: row(r.drums?.kick), snare: row(r.drums?.snare), hat: row(r.drums?.hat) },
  };
}

export type StepEvent = { kind: 'note'; offset: number; midi: number; dur: number } | { kind: DrumId; offset: number };

/** What should sound at `step` (0..15) — used by the live scheduler. `offset` is the swing delay in seconds. */
export function stepEvents(p: Pattern, step: number): StepEvent[] {
  const st = stepSeconds(p.bpm);
  const offset = step % 2 === 1 ? p.swing * st : 0;
  const notes = rowNotes(p);
  const out: StepEvent[] = [];
  for (let r = 0; r < MELODY_ROWS; r++) {
    if (!p.melody[r]?.[step] || (step > 0 && p.melody[r][step - 1])) continue; // only at the start of a run
    let len = 1;
    while (step + len < STEPS && p.melody[r][step + len]) len++;
    out.push({ kind: 'note', offset, midi: notes[r], dur: len * st * 0.95 });
  }
  for (const d of DRUMS) if (p.drums[d]?.[step]) out.push({ kind: d, offset });
  return out;
}
