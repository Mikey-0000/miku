// Web Audio rendering of Synth Studio events. Works on a live AudioContext and on an OfflineAudioContext (for WAV export).
import { midiToFreq, voiceById, type DrumId, type Voice } from './synthLogic';

const noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>();
function noise(ctx: BaseAudioContext): AudioBuffer {
  let b = noiseCache.get(ctx);
  if (!b) {
    b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.5), ctx.sampleRate);
    const d = b.getChannelData(0);
    let seed = 12345;
    for (let i = 0; i < d.length; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0; // fixed LCG: exports are reproducible
      d[i] = (seed / 4294967296) * 2 - 1;
    }
    noiseCache.set(ctx, b);
  }
  return b;
}

export function playNote(ctx: BaseAudioContext, dest: AudioNode, voice: Voice, midi: number, when: number, dur: number): void {
  const f = midiToFreq(midi + 12 * voice.octave);
  const end = when + dur + voice.release;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = voice.cutoff;
  filter.Q.value = 0.8;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(voice.gain, when + voice.attack);
  g.gain.setValueAtTime(voice.gain, Math.max(when + voice.attack, when + dur));
  g.gain.exponentialRampToValueAtTime(0.0001, end);
  filter.connect(g).connect(dest);
  const detunes = voice.detune ? [-voice.detune, voice.detune] : [0];
  for (const c of detunes) {
    const o = ctx.createOscillator();
    o.type = voice.wave;
    o.frequency.value = f;
    o.detune.value = c;
    if (voice.vibrato) {
      const lfo = ctx.createOscillator();
      const depth = ctx.createGain();
      lfo.frequency.value = 5.5;
      depth.gain.value = voice.vibrato;
      lfo.connect(depth).connect(o.detune);
      lfo.start(when + Math.min(0.12, dur * 0.4)); // vibrato blooms after the attack, like a held vocal
      lfo.stop(end + 0.05);
    }
    o.connect(filter);
    o.start(when);
    o.stop(end + 0.05);
  }
}

export function playDrum(ctx: BaseAudioContext, dest: AudioNode, kind: DrumId, when: number): void {
  const g = ctx.createGain();
  g.connect(dest);
  if (kind === 'kick') {
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(160, when);
    o.frequency.exponentialRampToValueAtTime(42, when + 0.14);
    g.gain.setValueAtTime(0.7, when);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.3);
    o.connect(g);
    o.start(when);
    o.stop(when + 0.32);
    return;
  }
  const src = ctx.createBufferSource();
  src.buffer = noise(ctx);
  const f = ctx.createBiquadFilter();
  f.type = kind === 'hat' ? 'highpass' : 'bandpass';
  f.frequency.value = kind === 'hat' ? 7500 : 1800;
  const len = kind === 'hat' ? 0.05 : 0.16;
  g.gain.setValueAtTime(kind === 'hat' ? 0.18 : 0.32, when);
  g.gain.exponentialRampToValueAtTime(0.0001, when + len);
  src.connect(f).connect(g);
  src.start(when);
  src.stop(when + len + 0.02);
  if (kind === 'snare') {
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = 190;
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.2, when);
    og.gain.exponentialRampToValueAtTime(0.0001, when + 0.1);
    o.connect(og).connect(dest);
    o.start(when);
    o.stop(when + 0.12);
  }
}

export { voiceById };
