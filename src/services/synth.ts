// Original demo music, synthesised in pure JS (no bundled audio, no samples).
// Rendering is deterministic and Node-testable; output is a 16-bit mono PCM WAV.
import { rng } from './util';

export const SAMPLE_RATE = 22050;

export interface DemoTrackSpec {
  id: string;
  title: string;
  artist: string;
  album: string;
  bpm: number;
  bars: number;
  seed: number;
  /** MIDI root note of the progression. */
  root: number;
  style: 'circuit' | 'sakura' | 'resonance';
  /** Beat index (0-based) at which rhythm-game charts may begin. */
  chartStartBeat: number;
}

export const DEMO_TRACKS: DemoTrackSpec[] = [
  { id: 'demo-circuit', title: 'Teal Circuit', artist: 'MIKU OS Demo', album: 'Original Placeholders', bpm: 128, bars: 24, seed: 39, root: 57, style: 'circuit', chartStartBeat: 8 },
  { id: 'demo-sakura', title: 'Sakura Static', artist: 'MIKU OS Demo', album: 'Original Placeholders', bpm: 96, bars: 18, seed: 7, root: 55, style: 'sakura', chartStartBeat: 8 },
  { id: 'demo-resonance', title: 'Resonance 39', artist: 'MIKU OS Demo', album: 'Original Placeholders', bpm: 139, bars: 26, seed: 3939, root: 52, style: 'resonance', chartStartBeat: 8 },
];

export const midiToHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

type Wave = 'sine' | 'square' | 'saw' | 'tri';

function osc(wave: Wave, phase: number): number {
  const p = phase - Math.floor(phase);
  switch (wave) {
    case 'sine':
      return Math.sin(p * Math.PI * 2);
    case 'square':
      return p < 0.5 ? 0.7 : -0.7;
    case 'saw':
      return (p * 2 - 1) * 0.8;
    case 'tri':
      return (Math.abs(p * 4 - 2) - 1) * 0.9;
  }
}

function addNote(buf: Float32Array, t: number, dur: number, freq: number, wave: Wave, vol: number, attack = 0.005, release = 0.08, vibrato = 0) {
  const start = Math.floor(t * SAMPLE_RATE);
  const len = Math.floor((dur + release) * SAMPLE_RATE);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const idx = start + i;
    if (idx < 0 || idx >= buf.length) continue;
    const time = i / SAMPLE_RATE;
    let env = Math.min(1, time / attack);
    if (time > dur) env *= Math.max(0, 1 - (time - dur) / release);
    const f = freq * (1 + (vibrato ? Math.sin(time * 5.5 * Math.PI * 2) * vibrato : 0));
    phase += f / SAMPLE_RATE;
    buf[idx] += osc(wave, phase) * env * vol;
  }
}

function addKick(buf: Float32Array, t: number, vol = 0.9) {
  const start = Math.floor(t * SAMPLE_RATE);
  const len = Math.floor(0.22 * SAMPLE_RATE);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const idx = start + i;
    if (idx >= buf.length) break;
    const time = i / SAMPLE_RATE;
    const f = 48 + 110 * Math.exp(-time * 28);
    phase += f / SAMPLE_RATE;
    buf[idx] += Math.sin(phase * Math.PI * 2) * Math.exp(-time * 14) * vol;
  }
}

function addNoise(buf: Float32Array, t: number, dur: number, vol: number, rand: () => number, decay = 40, hp = true) {
  const start = Math.floor(t * SAMPLE_RATE);
  const len = Math.floor(dur * SAMPLE_RATE);
  let prev = 0;
  for (let i = 0; i < len; i++) {
    const idx = start + i;
    if (idx >= buf.length) break;
    const n = rand() * 2 - 1;
    const v = hp ? n - prev * 0.9 : n;
    prev = n;
    buf[idx] += v * Math.exp(-(i / SAMPLE_RATE) * decay) * vol;
  }
}

const CHORDS: number[][] = [
  [0, 3, 7], // i
  [-4, 0, 3], // VI (relative to root, voiced low)
  [3, 7, 10], // III
  [-2, 2, 5], // VII
];
const CHORD_ROOTS = [0, -4, 3, -2];

export function renderTrack(spec: DemoTrackSpec): Float32Array {
  const beat = 60 / spec.bpm;
  const total = spec.bars * 4 * beat;
  const buf = new Float32Array(Math.floor((total + 1.2) * SAMPLE_RATE));
  const rand = rng(spec.seed);
  const R = spec.root;

  for (let bar = 0; bar < spec.bars; bar++) {
    const chord = CHORDS[bar % 4];
    const chordRoot = CHORD_ROOTS[bar % 4];
    const t0 = bar * 4 * beat;
    const intro = bar < 2;
    const lead = bar >= 4 && bar < spec.bars - 2;
    const outro = bar >= spec.bars - 2;

    // Pads / chords.
    const padWave: Wave = spec.style === 'sakura' ? 'sine' : 'tri';
    for (const n of chord) addNote(buf, t0, 4 * beat * 0.96, midiToHz(R + 12 + n), padWave, spec.style === 'sakura' ? 0.07 : 0.045, 0.08, 0.3);

    // Bass.
    if (!intro || spec.style === 'sakura') {
      const bw: Wave = spec.style === 'resonance' ? 'saw' : 'square';
      for (let b = 0; b < 8; b++) {
        if (spec.style === 'sakura' && b % 2) continue;
        addNote(buf, t0 + b * beat * 0.5, beat * 0.42, midiToHz(R - 12 + chordRoot), bw, 0.07, 0.004, 0.05);
      }
    }

    // Drums.
    if (!intro) {
      for (let b = 0; b < 4; b++) {
        if (spec.style !== 'sakura' || b % 2 === 0) addKick(buf, t0 + b * beat, 0.8);
        addNoise(buf, t0 + b * beat + beat * 0.5, 0.05, 0.16, rand, 90);
        if (b % 2 === 1) {
          addNoise(buf, t0 + b * beat, 0.14, 0.2, rand, 26, false);
          addNote(buf, t0 + b * beat, 0.06, 190, 'tri', 0.12, 0.001, 0.04);
        }
      }
    } else {
      addKick(buf, t0, 0.6);
    }

    // Arpeggio on 16ths.
    const arpWave: Wave = spec.style === 'circuit' ? 'square' : spec.style === 'sakura' ? 'sine' : 'saw';
    const notes = [...chord, chord[0] + 12, chord[1] + 12, chord[2] + 12];
    const step = spec.style === 'sakura' ? beat / 2 : beat / 4;
    const steps = Math.round((4 * beat) / step);
    for (let s = 0; s < steps; s++) {
      if (rand() < 0.12) continue;
      const n = notes[(s * (spec.style === 'resonance' ? 3 : 1)) % notes.length];
      addNote(buf, t0 + s * step, step * 0.8, midiToHz(R + 24 + n), arpWave, spec.style === 'sakura' ? 0.07 : 0.045, 0.002, 0.06);
    }

    // Lead melody (pentatonic, seeded).
    if (lead) {
      const scale = [0, 3, 5, 7, 10, 12, 15];
      let pos = 0;
      let s = 0;
      while (s < 8) {
        const len = rand() < 0.4 ? 2 : 1;
        if (rand() > 0.22) {
          const deg = Math.max(0, Math.min(scale.length - 1, pos + Math.round(rand() * 2 - 1) + (s === 0 ? 0 : 0)));
          pos = deg;
          addNote(buf, t0 + s * beat * 0.5, len * beat * 0.5 * 0.9, midiToHz(R + 36 + scale[deg]), 'square', 0.07, 0.01, 0.12, 0.006);
        }
        s += len;
      }
    }

    if (outro && bar === spec.bars - 1) addNote(buf, t0, 3 * beat, midiToHz(R + 24), 'sine', 0.1, 0.01, 1.0);
  }

  // Soft limiter + fade.
  let peak = 0;
  for (let i = 0; i < buf.length; i++) peak = Math.max(peak, Math.abs(buf[i]));
  const g = peak > 0 ? 0.85 / peak : 1;
  const fade = Math.floor(SAMPLE_RATE * 0.4);
  for (let i = 0; i < buf.length; i++) {
    let v = Math.tanh(buf[i] * g * 1.1);
    if (i > buf.length - fade) v *= (buf.length - i) / fade;
    buf[i] = v;
  }
  return buf;
}

export function encodeWav(samples: Float32Array, sampleRate = SAMPLE_RATE): Uint8Array {
  const bytes = new Uint8Array(44 + samples.length * 2);
  const view = new DataView(bytes.buffer);
  const wr = (o: number, s: string) => [...s].forEach((c, i) => view.setUint8(o + i, c.charCodeAt(0)));
  wr(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  wr(8, 'WAVE');
  wr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  wr(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return bytes;
}

export const trackDuration = (spec: DemoTrackSpec) => spec.bars * 4 * (60 / spec.bpm) + 1.2;

const urlCache = new Map<string, string>();
/** Render (once) and return a blob: URL for a demo track. Browser only. */
export function demoTrackUrl(spec: DemoTrackSpec): string {
  const hit = urlCache.get(spec.id);
  if (hit) return hit;
  const wav = encodeWav(renderTrack(spec));
  const url = URL.createObjectURL(new Blob([wav.buffer as ArrayBuffer], { type: 'audio/wav' }));
  urlCache.set(spec.id, url);
  return url;
}
