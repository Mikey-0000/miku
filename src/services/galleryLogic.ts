// Pure helpers for the Gallery: filtering, tag normalisation and zoom/pan maths.
export interface GalleryMeta {
  favs: string[];
  tags: Record<string, string[]>;
}

export interface Filterable {
  id: string;
  title: string;
  tags: string[];
}

export interface Filter {
  favsOnly: boolean;
  tag: string;
  query: string;
}

export const normaliseTag = (t: string): string => t.trim().toLowerCase().replace(/[^\p{L}\p{N}\- ]/gu, '').replace(/\s+/g, '-').slice(0, 24);

export function filterItems<T extends Filterable>(items: T[], favs: string[], f: Filter): T[] {
  const q = f.query.trim().toLowerCase();
  return items.filter((it) => {
    if (f.favsOnly && !favs.includes(it.id)) return false;
    if (f.tag && !it.tags.includes(f.tag)) return false;
    if (q && !(it.title.toLowerCase().includes(q) || it.tags.some((t) => t.includes(q)))) return false;
    return true;
  });
}

export function allTags(items: Filterable[]): Array<[string, number]> {
  const m = new Map<string, number>();
  for (const it of items) for (const t of it.tags) m.set(t, (m.get(t) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 6;

export interface View {
  scale: number;
  x: number;
  y: number;
}

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Keep the zoomed image covering the frame: pan is limited to half the overflow on each axis. */
export function clampView(v: View, w: number, h: number): View {
  const scale = clamp(v.scale, MIN_ZOOM, MAX_ZOOM);
  const mx = ((scale - 1) * w) / 2;
  const my = ((scale - 1) * h) / 2;
  return { scale, x: clamp(v.x, -mx, mx) + 0, y: clamp(v.y, -my, my) + 0 }; // `+ 0` normalises -0
}

/** Zoom by `factor` keeping the point (px, py) — relative to the frame centre — fixed on screen. */
export function zoomAt(v: View, factor: number, px: number, py: number, w: number, h: number): View {
  const scale = clamp(v.scale * factor, MIN_ZOOM, MAX_ZOOM);
  const k = scale / v.scale;
  return clampView({ scale, x: px - (px - v.x) * k, y: py - (py - v.y) * k }, w, h);
}
