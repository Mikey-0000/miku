// Custom sounds: short WAVs exported from Synth Studio, kept in IndexedDB and decoded ahead of time.
// "boot" replaces the startup jingle, "ring" replaces the notification sound.
import { getCtx, getMaster } from './audioContext';
import { idbDelete, idbGet, idbSet } from './idb';
import { playSfx } from './sfx';

export type SoundKind = 'boot' | 'ring';
const KEYS: Record<SoundKind, string> = { boot: 'user-boot-sound', ring: 'user-ring-sound' };
const buffers: Partial<Record<SoundKind, AudioBuffer>> = {};
const loading: Partial<Record<SoundKind, boolean>> = {};

export async function saveCustomSound(kind: SoundKind, wav: Blob): Promise<void> {
  await idbSet('kv', KEYS[kind], wav);
  delete buffers[kind];
  void warm(kind);
}
export const hasCustomSound = async (kind: SoundKind): Promise<boolean> => !!(await idbGet<Blob>('kv', KEYS[kind]));
export async function clearCustomSound(kind: SoundKind): Promise<void> {
  await idbDelete('kv', KEYS[kind]);
  delete buffers[kind];
}

/** Decode the stored sound ahead of time so playback is instant. */
export async function warm(kind: SoundKind): Promise<void> {
  if (buffers[kind] || loading[kind]) return;
  const ctx = getCtx();
  const blob = await idbGet<Blob>('kv', KEYS[kind]);
  if (!ctx || !blob) return;
  loading[kind] = true;
  try {
    buffers[kind] = await ctx.decodeAudioData(await blob.arrayBuffer());
  } catch {
    delete buffers[kind];
  } finally {
    loading[kind] = false;
  }
}

/** Plays the custom sound if it is ready. Returns false so the caller can fall back to the pack sound. */
export function playCustomSound(kind: SoundKind): boolean {
  const ctx = getCtx();
  const master = getMaster();
  const buffer = buffers[kind];
  if (!ctx || !master || !buffer) {
    void warm(kind);
    return false;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.connect(master);
  src.start();
  return true;
}

export const playCustomBoot = (): boolean => playCustomSound('boot');
export const hasCustomBoot = (): Promise<boolean> => hasCustomSound('boot');
export const clearCustomBoot = (): Promise<void> => clearCustomSound('boot');

/** Settings "Test startup": respects the custom/pack choice. */
export function previewBoot(): void {
  void warm('boot').then(() => playSfx('startup', true));
}

/** Decode custom sounds on the first user gesture (browsers only allow audio after one). */
export function armBootSound(): void {
  if (typeof window === 'undefined') return;
  const go = () => {
    window.removeEventListener('pointerdown', go, true);
    window.removeEventListener('keydown', go, true);
    void warm('boot');
    void warm('ring');
  };
  window.addEventListener('pointerdown', go, true);
  window.addEventListener('keydown', go, true);
}
