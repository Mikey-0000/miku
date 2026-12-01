// UI sound themes. A pack rewrites the base tone patterns (waveforms, pitch, envelope) so every
// event sound — and the boot jingle — changes character without needing any audio files.
export type PackId = 'classic' | 'chiptune' | 'sakura' | 'glitch';

export interface Tone {
  f: number;
  t: number;
  d: number;
  type?: OscillatorType;
  v?: number;
  slide?: number;
}

export const PACKS: Array<{ id: PackId; name: string; jp: string; blurb: string }> = [
  { id: 'classic', name: 'Classic', jp: 'クラシック', blurb: 'The original soft synth blips.' },
  { id: 'chiptune', name: 'Chiptune', jp: 'チップチューン', blurb: '8-bit square waves with quick arpeggios.' },
  { id: 'sakura', name: 'Sakura chimes', jp: '桜', blurb: 'Glassy bells and gentle overtones.' },
  { id: 'glitch', name: 'Glitch', jp: 'グリッチ', blurb: 'Stuttering digital bursts.' },
];
export const isPack = (v: unknown): v is PackId => PACKS.some((p) => p.id === v);

/** Deterministic pseudo-random in [0,1) from an integer — packs must sound the same every time. */
const hash01 = (n: number): number => {
  let x = (n + 0x9e3779b9) | 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
};

export function applyPack(pack: PackId, tones: Tone[]): Tone[] {
  if (pack === 'classic') return tones.map((t) => ({ ...t }));
  const out: Tone[] = [];
  tones.forEach((t, i) => {
    const v = t.v ?? 0.08;
    if (pack === 'chiptune') {
      // square leads, shorter notes, plus a fast arpeggio ghost an octave up on long tones
      out.push({ ...t, type: 'square', v: v * 0.75, d: Math.max(0.03, t.d * 0.8) });
      if (t.d >= 0.2) out.push({ f: t.f * 2, t: t.t + 0.05, d: 0.06, type: 'square', v: v * 0.4 });
    } else if (pack === 'sakura') {
      // sine bell with a soft fifth overtone and a longer tail
      out.push({ ...t, type: 'sine', f: t.f * 1.5, d: t.d * 1.6, v: v * 0.9, slide: t.slide ? t.slide * 1.5 : undefined });
      out.push({ f: t.f * 1.5 * 2.76, t: t.t, d: t.d * 0.7, type: 'sine', v: v * 0.25 });
    } else {
      // glitch: each tone is chopped into two detuned stutters with a noisy third
      const j = hash01(Math.round(t.f) * 31 + i);
      out.push({ ...t, type: 'sawtooth', d: t.d * 0.4, v: v * 0.8 });
      out.push({ f: t.f * (j > 0.5 ? 1.12 : 0.89), t: t.t + t.d * 0.5, d: t.d * 0.3, type: 'square', v: v * 0.7 });
      if (t.d >= 0.15) out.push({ f: 60 + j * 90, t: t.t + t.d * 0.15, d: 0.05, type: 'sawtooth', v: v * 0.6 });
    }
  });
  return out;
}

/** Total length of a pattern in seconds. */
export const patternLength = (tones: Tone[]): number => tones.reduce((m, t) => Math.max(m, t.t + t.d), 0);

/** A longer boot jingle for each pack (the Classic one is the original rising arpeggio). */
export const JINGLES: Record<PackId, Tone[]> = {
  classic: [
    { f: 392, t: 0, d: 0.3, type: 'triangle', v: 0.1 },
    { f: 494, t: 0.12, d: 0.3, type: 'triangle', v: 0.1 },
    { f: 587, t: 0.24, d: 0.3, type: 'triangle', v: 0.1 },
    { f: 784, t: 0.36, d: 0.8, type: 'sine', v: 0.12 },
    { f: 1175, t: 0.5, d: 0.9, type: 'sine', v: 0.06 },
  ],
  chiptune: [262, 330, 392, 523, 659, 784, 1047].map((f, i) => ({ f, t: i * 0.09, d: i === 6 ? 0.5 : 0.1, type: 'square' as const, v: 0.06 })),
  sakura: [
    { f: 784, t: 0, d: 0.6, type: 'sine', v: 0.09 },
    { f: 988, t: 0.18, d: 0.6, type: 'sine', v: 0.09 },
    { f: 1175, t: 0.36, d: 0.7, type: 'sine', v: 0.09 },
    { f: 1568, t: 0.58, d: 1.2, type: 'sine', v: 0.1 },
    { f: 2093, t: 0.58, d: 1.0, type: 'sine', v: 0.03 },
  ],
  glitch: [
    { f: 220, t: 0, d: 0.05, type: 'sawtooth', v: 0.08 },
    { f: 440, t: 0.08, d: 0.04, type: 'square', v: 0.07 },
    { f: 330, t: 0.16, d: 0.05, type: 'sawtooth', v: 0.08 },
    { f: 880, t: 0.26, d: 0.04, type: 'square', v: 0.07 },
    { f: 660, t: 0.34, d: 0.3, type: 'sawtooth', v: 0.09, slide: 1320 },
  ],
};
