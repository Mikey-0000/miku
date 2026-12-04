// Custom Arcade charts: recording, quantising, and a compact share code (`MKB1.<payload>.<check>`).
// Notes are stored as (time in 10 ms steps, lane) and delta-encoded with varints, so a 200-note chart is a few hundred characters.
import type { Lane, Note } from './rhythm';

export interface Beatmap {
  id: string;
  name: string; // max 24 chars
  bpm: number;
  /** Length of the song it was made for (whole seconds) — used to warn when it is played on a different track. */
  dur: number;
  notes: Array<{ t: number; l: Lane }>; // seconds, sorted
}

export const MAX_NOTES = 1500;
export const MIN_GAP = 0.045; // two notes in the same lane closer than this are one tap

const round3 = (n: number) => Math.round(n * 1000) / 1000;
export const cleanName = (s: string) => s.replace(/[|.]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 24) || 'My chart';

/** Snap times to a beat grid (`div` = steps per beat: 1 beat, 2 eighth, 4 sixteenth). div 0 leaves them alone. */
export function quantize(notes: Beatmap['notes'], bpm: number, div: number, offset = 0): Beatmap['notes'] {
  if (!div || bpm <= 0) return notes.map((n) => ({ ...n }));
  const grid = 60 / bpm / div;
  return notes.map((n) => ({ l: n.l, t: round3(offset + Math.round((n.t - offset) / grid) * grid) }));
}

/** Sort, drop impossible values, merge same-lane taps that are too close, cap the length. */
export function tidy(notes: Beatmap['notes']): Beatmap['notes'] {
  const sorted = notes.filter((n) => Number.isFinite(n.t) && n.t >= 0 && n.l >= 0 && n.l <= 3).sort((a, b) => a.t - b.t || a.l - b.l);
  const out: Beatmap['notes'] = [];
  const lastByLane: number[] = [-9, -9, -9, -9];
  for (const n of sorted) {
    if (n.t - lastByLane[n.l] < MIN_GAP) continue;
    lastByLane[n.l] = n.t;
    out.push({ t: round3(n.t), l: n.l });
    if (out.length >= MAX_NOTES) break;
  }
  return out;
}

export const toGameNotes = (b: Beatmap): Note[] => tidy(b.notes).map((n, i) => ({ id: i, lane: n.l, time: n.t }));

/** Shift every note so the chart lines up with an audio offset the player calibrated while recording. */
export const shift = (notes: Beatmap['notes'], sec: number): Beatmap['notes'] => notes.map((n) => ({ l: n.l, t: Math.max(0, round3(n.t + sec)) }));

// ── share code ────────────────────────────────────────────────────────────────
const checksum = (s: string) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 46656;
  return h.toString(36).padStart(3, '0');
};
const b64url = (bytes: number[]) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64url = (s: string): number[] => [...atob(s.replace(/-/g, '+').replace(/_/g, '/'))].map((c) => c.charCodeAt(0));

function putVar(out: number[], n: number) {
  let v = n;
  while (v >= 0x80) {
    out.push((v & 0x7f) | 0x80);
    v = Math.floor(v / 128);
  }
  out.push(v);
}
function getVar(b: number[], pos: { i: number }): number {
  let v = 0;
  let mul = 1;
  for (let k = 0; k < 6; k++) {
    if (pos.i >= b.length) throw new Error('truncated');
    const x = b[pos.i++];
    v += (x & 0x7f) * mul;
    if (x < 0x80) return v;
    mul *= 128;
  }
  throw new Error('varint too long');
}

export function encodeBeatmap(m: Pick<Beatmap, 'name' | 'bpm' | 'dur' | 'notes'>): string {
  const notes = tidy(m.notes);
  const bytes: number[] = [];
  const name = [...new TextEncoder().encode(cleanName(m.name))];
  bytes.push(name.length, ...name);
  putVar(bytes, Math.round(Math.min(Math.max(m.bpm, 30), 300) * 10));
  putVar(bytes, Math.min(Math.round(m.dur), 36000));
  putVar(bytes, notes.length);
  let prev = 0;
  for (const n of notes) {
    const cs = Math.round(n.t * 100);
    putVar(bytes, ((cs - prev) << 2) | n.l);
    prev = cs;
  }
  const payload = b64url(bytes);
  return `MKB1.${payload}.${checksum(payload)}`;
}

/** Returns null for anything malformed or tampered with. */
export function decodeBeatmap(code: string): Omit<Beatmap, 'id'> | null {
  const parts = code.trim().split('.');
  if (parts.length !== 3 || parts[0] !== 'MKB1' || checksum(parts[1]) !== parts[2]) return null;
  try {
    const b = fromB64url(parts[1]);
    const pos = { i: 0 };
    const nameLen = b[pos.i++];
    if (nameLen === undefined || pos.i + nameLen > b.length) return null;
    const name = cleanName(new TextDecoder().decode(new Uint8Array(b.slice(pos.i, pos.i + nameLen))));
    pos.i += nameLen;
    const bpm = getVar(b, pos) / 10;
    const dur = getVar(b, pos);
    const count = getVar(b, pos);
    if (count > MAX_NOTES || bpm < 30 || bpm > 300) return null;
    const notes: Beatmap['notes'] = [];
    let cs = 0;
    for (let k = 0; k < count; k++) {
      const v = getVar(b, pos);
      cs += Math.floor(v / 4);
      notes.push({ t: round3(cs / 100), l: (v % 4) as Lane });
    }
    if (pos.i !== b.length) return null;
    return { name, bpm, dur, notes };
  } catch {
    return null;
  }
}

/** Does a chart made for a song of `dur` seconds fit one that is `actual` seconds long? */
export const fitsTrack = (dur: number, actual: number): boolean => !dur || !actual || Math.abs(dur - actual) <= 3;

export const MAPS_KEY = 'miku-os:beatmaps:v1';
export const MAX_MAPS = 40;
export function addMap(list: Beatmap[], m: Beatmap): Beatmap[] {
  return [m, ...list.filter((x) => x.id !== m.id)].slice(0, MAX_MAPS);
}

// ── packs: several charts in one share code ──────────────────────────────────
export const MAX_PACK = 10;

export function encodePack(maps: Array<Pick<Beatmap, 'name' | 'bpm' | 'dur' | 'notes'>>): string | null {
  const list = maps.slice(0, MAX_PACK);
  if (list.length === 0) return null;
  const bytes: number[] = [];
  putVar(bytes, list.length);
  for (const m of list) {
    const inner = fromB64url(encodeBeatmap(m).split('.')[1]);
    putVar(bytes, inner.length);
    bytes.push(...inner);
  }
  const payload = b64url(bytes);
  return `MKP1.${payload}.${checksum(payload)}`;
}

export const isPackCode = (code: string): boolean => code.trim().startsWith('MKP1.');

/** All charts in a pack, or null if any part is malformed or the code was altered. */
export function decodePack(code: string): Array<Omit<Beatmap, 'id'>> | null {
  const parts = code.trim().split('.');
  if (parts.length !== 3 || parts[0] !== 'MKP1' || checksum(parts[1]) !== parts[2]) return null;
  try {
    const b = fromB64url(parts[1]);
    const pos = { i: 0 };
    const n = getVar(b, pos);
    if (n < 1 || n > MAX_PACK) return null;
    const out: Array<Omit<Beatmap, 'id'>> = [];
    for (let k = 0; k < n; k++) {
      const len = getVar(b, pos);
      if (len < 1 || pos.i + len > b.length) return null;
      const payload = b64url(b.slice(pos.i, pos.i + len));
      pos.i += len;
      const m = decodeBeatmap(`MKB1.${payload}.${checksum(payload)}`);
      if (!m) return null;
      out.push(m);
    }
    return pos.i === b.length ? out : null;
  } catch {
    return null;
  }
}
