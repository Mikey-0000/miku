// Original synthesised UI sound effects (no samples). Respect the Sound setting.
import { getCtx, getMaster } from './audioContext';
import { useSystem } from '@/store/systemStore';
import { applyPack, JINGLES, isPack } from './soundPacks';
import { playCustomBoot, playCustomSound } from './bootSound';

export type Sfx = 'click' | 'open' | 'close' | 'minimize' | 'notify' | 'error' | 'startup' | 'shutdown' | 'unlock' | 'hit' | 'miss';

interface Tone {
  f: number;
  t: number;
  d: number;
  type?: OscillatorType;
  v?: number;
  slide?: number;
}

const PATTERNS: Record<Sfx, Tone[]> = {
  click: [{ f: 880, t: 0, d: 0.04, type: 'square', v: 0.05 }],
  open: [{ f: 520, t: 0, d: 0.07, type: 'triangle', v: 0.1 }, { f: 780, t: 0.05, d: 0.1, type: 'triangle', v: 0.1 }],
  close: [{ f: 780, t: 0, d: 0.06, type: 'triangle', v: 0.09 }, { f: 460, t: 0.05, d: 0.1, type: 'triangle', v: 0.09 }],
  minimize: [{ f: 600, t: 0, d: 0.09, type: 'sine', v: 0.09, slide: 300 }],
  notify: [{ f: 988, t: 0, d: 0.09, type: 'sine', v: 0.1 }, { f: 1319, t: 0.09, d: 0.16, type: 'sine', v: 0.1 }],
  error: [{ f: 180, t: 0, d: 0.16, type: 'sawtooth', v: 0.08 }, { f: 140, t: 0.12, d: 0.2, type: 'sawtooth', v: 0.08 }],
  startup: [
    { f: 392, t: 0, d: 0.3, type: 'triangle', v: 0.1 },
    { f: 494, t: 0.12, d: 0.3, type: 'triangle', v: 0.1 },
    { f: 587, t: 0.24, d: 0.3, type: 'triangle', v: 0.1 },
    { f: 784, t: 0.36, d: 0.8, type: 'sine', v: 0.12 },
    { f: 1175, t: 0.5, d: 0.9, type: 'sine', v: 0.06 },
  ],
  shutdown: [
    { f: 784, t: 0, d: 0.25, type: 'triangle', v: 0.1 },
    { f: 587, t: 0.14, d: 0.25, type: 'triangle', v: 0.1 },
    { f: 392, t: 0.28, d: 0.6, type: 'sine', v: 0.1 },
  ],
  unlock: [
    { f: 659, t: 0, d: 0.1, type: 'square', v: 0.06 },
    { f: 880, t: 0.08, d: 0.1, type: 'square', v: 0.06 },
    { f: 1319, t: 0.16, d: 0.3, type: 'sine', v: 0.1 },
  ],
  hit: [{ f: 1200, t: 0, d: 0.05, type: 'square', v: 0.06 }],
  miss: [{ f: 150, t: 0, d: 0.09, type: 'sawtooth', v: 0.05 }],
};

export function playSfx(kind: Sfx, force = false): void {
  const s = useSystem.getState().settings;
  if (!s.sound && !force) return;
  if (kind === 'startup' && !s.startupSound && !force) return;
  const ctx = getCtx();
  const master = getMaster();
  if (!ctx || !master) return;
  if (kind === 'startup' && s.bootSound === 'custom' && playCustomBoot()) return;
  if (kind === 'notify' && s.ringSound === 'custom' && playCustomSound('ring')) return;
  const pack = isPack(s.soundPack) ? s.soundPack : 'classic';
  const now = ctx.currentTime;
  for (const tone of applyPack(pack, kind === 'startup' ? JINGLES[pack] : PATTERNS[kind])) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = tone.type ?? 'sine';
    osc.frequency.setValueAtTime(tone.f, now + tone.t);
    if (tone.slide) osc.frequency.linearRampToValueAtTime(tone.slide, now + tone.t + tone.d);
    const v = tone.v ?? 0.08;
    g.gain.setValueAtTime(0.0001, now + tone.t);
    g.gain.exponentialRampToValueAtTime(v, now + tone.t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + tone.t + tone.d);
    osc.connect(g).connect(master);
    osc.start(now + tone.t);
    osc.stop(now + tone.t + tone.d + 0.05);
  }
}

/** Sustained chord used by the `resonance` and `concert` secrets. Returns a stop() function. */
export function playChord(freqs: number[], seconds: number, type: OscillatorType = 'sine'): () => void {
  const ctx = getCtx();
  const master = getMaster();
  if (!ctx || !master || !useSystem.getState().settings.sound) return () => undefined;
  const now = ctx.currentTime;
  const nodes = freqs.map((f, i) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = f;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.07 / (1 + i * 0.3), now + seconds * 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    osc.connect(g).connect(master);
    osc.start(now);
    osc.stop(now + seconds + 0.1);
    return osc;
  });
  return () => nodes.forEach((n) => { try { n.stop(); } catch { /* already stopped */ } });
}
