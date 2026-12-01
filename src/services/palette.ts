// Pure command-palette ranking. Entries are built elsewhere; this only scores and orders them.
export type PaletteGroup = 'App' | 'Window' | 'File' | 'Setting' | 'Assistant';
export interface PaletteEntry {
  id: string;
  label: string;
  group: PaletteGroup;
  hint?: string;
  keywords?: string;
  run: () => void;
}

const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');

function subsequence(q: string, s: string): boolean {
  let i = 0;
  for (const ch of s) if (ch === q[i] && ++i === q.length) return true;
  return q.length === 0;
}

/** 0 = no match; higher is better. */
export function scoreEntry(query: string, e: Pick<PaletteEntry, 'label' | 'keywords'>): number {
  const q = norm(query.trim());
  if (!q) return 1;
  const label = norm(e.label);
  const kw = norm(e.keywords ?? '');
  if (label === q) return 100;
  if (label.startsWith(q)) return 85;
  if (label.split(/[\s/._-]+/).some((w) => w.startsWith(q))) return 65;
  if (label.includes(q)) return 50;
  if (kw.split(/\s+/).some((w) => w.startsWith(q))) return 40;
  if (kw.includes(q)) return 30;
  if (q.length >= 2 && subsequence(q.replace(/\s+/g, ''), label)) return 15;
  return 0;
}

export function rankEntries<T extends Pick<PaletteEntry, 'label' | 'keywords'>>(query: string, entries: T[], limit = 9): T[] {
  return entries
    .map((e, i) => ({ e, s: scoreEntry(query, e), i }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.e.label.length - b.e.label.length || a.i - b.i)
    .slice(0, limit)
    .map((x) => x.e);
}
