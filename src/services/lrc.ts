// Minimal LRC (synced lyrics) parser. Supports [mm:ss.xx] timestamps, multiple stamps per line
// and the [offset:ms] tag. Metadata tags (ti, ar, al…) are ignored.
export interface LrcLine {
  t: number; // seconds
  text: string;
}

export function parseLrc(src: string): LrcLine[] {
  const out: LrcLine[] = [];
  let offset = 0;
  for (const raw of src.split(/\r?\n/)) {
    const off = /^\[offset:\s*(-?\d+)\s*\]/i.exec(raw);
    if (off) {
      offset = Number(off[1]) / 1000;
      continue;
    }
    const stamps = [...raw.matchAll(/\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g)];
    if (!stamps.length) continue;
    const text = raw.replace(/\[[^\]]*\]/g, '').trim();
    for (const m of stamps) {
      const frac = m[3] ? Number(m[3]) / Math.pow(10, m[3].length) : 0;
      out.push({ t: Math.max(0, Number(m[1]) * 60 + Number(m[2]) + frac + offset), text });
    }
  }
  return out.sort((a, b) => a.t - b.t);
}

/** Index of the line being sung at `time` (-1 before the first line). */
export function activeLine(lines: LrcLine[], time: number): number {
  let lo = 0;
  let hi = lines.length - 1;
  let ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (lines[mid].t <= time) {
      ans = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return ans;
}

// ── writing & tap-to-sync ─────────────────────────────────────────────────────
/** `[mm:ss.xx]` stamp for a time in seconds. */
export function stamp(t: number): string {
  const c = Math.max(0, Math.round(t * 100));
  const m = Math.floor(c / 6000);
  const s = Math.floor((c % 6000) / 100);
  return `[${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(c % 100).padStart(2, '0')}]`;
}

export function toLrc(lines: LrcLine[]): string {
  return [...lines].sort((a, b) => a.t - b.t).map((l) => `${stamp(l.t)}${l.text}`).join('\n') + (lines.length ? '\n' : '');
}

/** Plain text → the lines to sync (blank lines are dropped, whitespace trimmed, timestamps already in the text removed). */
export function plainLines(text: string): string[] {
  return text.split(/\r?\n/).map((l) => l.replace(/\[[^\]]*\]/g, '').trim()).filter(Boolean).slice(0, 300);
}

export interface SyncState {
  texts: string[];
  stamps: Array<number | null>;
  cursor: number; // next line to stamp
}

export function startSync(texts: string[], existing: LrcLine[] = []): SyncState {
  // Re-use stamps for lines whose text is unchanged, so editing a typo does not lose the timing work.
  const stamps = texts.map((tx, i) => (existing[i]?.text === tx ? existing[i].t : null));
  const cursor = stamps.findIndex((s) => s === null);
  return { texts, stamps, cursor: cursor < 0 ? texts.length : cursor };
}

/** Stamp the current line at time `t`. Times never go backwards past the previous stamp. */
export function tapStamp(s: SyncState, t: number): SyncState {
  if (s.cursor >= s.texts.length) return s;
  const prev = s.cursor > 0 ? s.stamps[s.cursor - 1] ?? 0 : 0;
  const stamps = s.stamps.slice();
  stamps[s.cursor] = Math.max(prev, Math.round(t * 100) / 100);
  return { ...s, stamps, cursor: s.cursor + 1 };
}

export function undoStamp(s: SyncState): SyncState {
  if (s.cursor <= 0) return s;
  const stamps = s.stamps.slice();
  stamps[s.cursor - 1] = null;
  return { ...s, stamps, cursor: s.cursor - 1 };
}

/** Move one stamped line by `dt` seconds, keeping the order of the lines. */
export function nudgeStamp(s: SyncState, i: number, dt: number): SyncState {
  const cur = s.stamps[i];
  if (cur === null || cur === undefined) return s;
  const lo = i > 0 ? s.stamps[i - 1] ?? 0 : 0;
  const hi = i < s.stamps.length - 1 ? s.stamps[i + 1] ?? Infinity : Infinity;
  const stamps = s.stamps.slice();
  stamps[i] = Math.round(Math.min(hi, Math.max(lo, cur + dt)) * 100) / 100;
  return { ...s, stamps };
}

export const syncedLines = (s: SyncState): LrcLine[] => s.texts.flatMap((text, i) => (s.stamps[i] === null ? [] : [{ t: s.stamps[i] as number, text }]));
export const syncComplete = (s: SyncState): boolean => s.texts.length > 0 && s.cursor >= s.texts.length;
