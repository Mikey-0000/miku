// Shared Web Audio context + master gain, created lazily after a user gesture.
import { useSystem } from '@/store/systemStore';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;

export function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = useSystem.getState().settings.volume;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
  return ctx;
}

export function getMaster(): GainNode | null {
  getCtx();
  return master;
}

export function setMasterVolume(v: number) {
  if (master) master.gain.value = v;
}

useSystem.subscribe(() => {
  setMasterVolume(useSystem.getState().settings.volume);
});
