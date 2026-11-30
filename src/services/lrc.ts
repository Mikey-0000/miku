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
