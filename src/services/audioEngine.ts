// Singleton playback engine: <audio> → MediaElementSource → Analyser → master gain.
import { getCtx, getMaster } from './audioContext';

type Listener = () => void;

class AudioEngine {
  readonly el: HTMLAudioElement;
  private analyser: AnalyserNode | null = null;
  private connected = false;
  private listeners = new Set<Listener>();
  private freq: Uint8Array<ArrayBuffer> | null = null;
  private wave: Uint8Array<ArrayBuffer> | null = null;

  constructor() {
    this.el = new Audio();
    this.el.preload = 'auto';
    this.el.crossOrigin = 'anonymous';
    ['ended', 'play', 'pause', 'loadedmetadata', 'durationchange', 'error'].forEach((ev) => this.el.addEventListener(ev, () => this.emit()));
  }

  subscribe(l: Listener) {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }

  private emit() {
    this.listeners.forEach((l) => l());
  }

  /** Must be called from a user gesture the first time. */
  private ensureGraph() {
    if (this.connected) return;
    const ctx = getCtx();
    const master = getMaster();
    if (!ctx || !master) return;
    try {
      const src = ctx.createMediaElementSource(this.el);
      this.analyser = ctx.createAnalyser();
      this.analyser.fftSize = 1024;
      this.analyser.smoothingTimeConstant = 0.78;
      src.connect(this.analyser);
      this.analyser.connect(master);
      this.freq = new Uint8Array(this.analyser.frequencyBinCount);
      this.wave = new Uint8Array(this.analyser.fftSize);
      this.connected = true;
    } catch {
      /* graph unavailable → audio still plays through the element */
    }
  }

  load(url: string) {
    this.el.src = url;
    this.el.load();
  }

  async play(): Promise<boolean> {
    this.ensureGraph();
    getCtx();
    try {
      await this.el.play();
      return true;
    } catch {
      return false;
    }
  }

  pause() {
    this.el.pause();
  }

  seek(t: number) {
    if (isFinite(t)) this.el.currentTime = Math.max(0, t);
  }

  get playing() {
    return !this.el.paused && !this.el.ended;
  }

  frequencyData(): Uint8Array | null {
    if (!this.analyser || !this.freq) return null;
    this.analyser.getByteFrequencyData(this.freq);
    return this.freq;
  }

  waveformData(): Uint8Array | null {
    if (!this.analyser || !this.wave) return null;
    this.analyser.getByteTimeDomainData(this.wave);
    return this.wave;
  }
}

let instance: AudioEngine | null = null;
export const engine = (): AudioEngine => (instance ??= new AudioEngine());
