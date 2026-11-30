// Lyrics source for the karaoke view: user-imported .lrc files (IndexedDB) or original
// text written for the built-in demo tracks (synced to their bar grid).
import { DEMO_TRACKS } from './synth';
import { idbDelete, idbGet, idbSet } from './idb';
import { parseLrc, type LrcLine } from './lrc';

const DEMO_TEXT: Record<string, string[]> = {
  'demo-circuit': ['(intro — warming up the circuits)', 'Teal lines run through the dark', 'Every pulse a tiny spark', 'Switches click, the signal climbs', 'Counting beats in neon time', 'Hold the note, the grid lights up', 'Zero, one, and then we rise', 'Carry the current, carry the tune', 'Turn it up — the night is ours'],
  'demo-sakura': ['(petals falling, slow and soft)', 'Pink snow on a quiet street', 'Soft static where the blossoms meet', 'Drift along the evening air', 'Every breath a little prayer', 'Spring is humming, spring is near', 'Let the melody appear', 'Fall like petals, fade like light'],
  'demo-resonance': ['(a low hum fills the room)', 'Thirty-nine hertz in the walls', 'The whole stage answers when she calls', 'Hold it longer, hold it true', 'Let the echo carry you', 'Resonance, resonance', 'Everything is shaking with sound', 'Louder, brighter, ring it out', 'Resonance — and now we stay'],
};

/** Evenly spaced demo cues: one line every two bars after a one-bar intro. */
export function demoLyrics(id: string): LrcLine[] | null {
  const spec = DEMO_TRACKS.find((d) => d.id === id);
  const text = DEMO_TEXT[id];
  if (!spec || !text) return null;
  const bar = (60 / spec.bpm) * 4;
  return text.map((line, i) => ({ t: i === 0 ? 0 : bar * (1 + (i - 1) * 2), text: line }));
}

export async function loadLyrics(trackId: string): Promise<{ lines: LrcLine[]; source: 'imported' | 'demo' } | null> {
  const stored = await idbGet<string>('kv', `lrc:${trackId}`);
  if (stored) {
    const lines = parseLrc(stored);
    if (lines.length) return { lines, source: 'imported' };
  }
  const demo = demoLyrics(trackId);
  return demo ? { lines: demo, source: 'demo' } : null;
}

export async function saveLrc(trackId: string, text: string): Promise<number> {
  const n = parseLrc(text).length;
  if (n) await idbSet('kv', `lrc:${trackId}`, text);
  return n;
}

export const clearLrc = (trackId: string) => idbDelete('kv', `lrc:${trackId}`);
