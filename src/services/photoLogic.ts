// Pure logic for Photo Studio: filters, crop geometry, output sizing and sticker hit-testing.
export interface Filters {
  brightness: number; // %
  contrast: number; // %
  saturate: number; // %
  hue: number; // deg
  blur: number; // px (at output resolution 1000px tall; scaled when rendering)
  sepia: number; // %
  gray: number; // %
  invert: number; // %
}
export const NEUTRAL: Filters = { brightness: 100, contrast: 100, saturate: 100, hue: 0, blur: 0, sepia: 0, gray: 0, invert: 0 };
export const isNeutral = (f: Filters): boolean => (Object.keys(NEUTRAL) as Array<keyof Filters>).every((k) => f[k] === NEUTRAL[k]);

/** CSS/canvas `filter` string for the given settings (`none` when untouched). `scale` converts blur to the target resolution. */
export function filterCss(f: Filters, scale = 1): string {
  if (isNeutral(f)) return 'none';
  const parts: string[] = [];
  if (f.brightness !== 100) parts.push(`brightness(${f.brightness}%)`);
  if (f.contrast !== 100) parts.push(`contrast(${f.contrast}%)`);
  if (f.saturate !== 100) parts.push(`saturate(${f.saturate}%)`);
  if (f.hue !== 0) parts.push(`hue-rotate(${f.hue}deg)`);
  if (f.sepia !== 0) parts.push(`sepia(${f.sepia}%)`);
  if (f.gray !== 0) parts.push(`grayscale(${f.gray}%)`);
  if (f.invert !== 0) parts.push(`invert(${f.invert}%)`);
  if (f.blur !== 0) parts.push(`blur(${(f.blur * scale).toFixed(2)}px)`);
  return parts.join(' ');
}

export const PRESETS: Array<{ id: string; label: string; f: Partial<Filters> }> = [
  { id: 'original', label: 'Original', f: {} },
  { id: 'vivid', label: 'Vivid', f: { saturate: 140, contrast: 112 } },
  { id: 'noir', label: 'Noir', f: { gray: 100, contrast: 125, brightness: 95 } },
  { id: 'sakura', label: 'Sakura', f: { hue: -12, saturate: 118, brightness: 105, sepia: 12 } },
  { id: 'teal', label: 'Teal Glow', f: { hue: 14, saturate: 130, brightness: 104, contrast: 108 } },
  { id: 'vintage', label: 'Vintage', f: { sepia: 55, contrast: 90, saturate: 85, brightness: 104 } },
  { id: 'dream', label: 'Dream', f: { blur: 1.2, brightness: 110, saturate: 112 } },
];
export const withPreset = (id: string): Filters => ({ ...NEUTRAL, ...(PRESETS.find((p) => p.id === id)?.f ?? {}) });

/** Normalised rectangle (0..1) in the rotated/flipped image space. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export const FULL: Rect = { x: 0, y: 0, w: 1, h: 1 };
export type Rotation = 0 | 90 | 180 | 270;
export interface Transform {
  rot: Rotation;
  flipH: boolean;
  flipV: boolean;
}
export const NO_TRANSFORM: Transform = { rot: 0, flipH: false, flipV: false };
export const rotatedSize = (w: number, h: number, rot: Rotation): { w: number; h: number } => (rot === 90 || rot === 270 ? { w: h, h: w } : { w, h });
export const rotateRight = (r: Rotation): Rotation => (((r + 90) % 360) as Rotation);

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const MIN_CROP = 0.05;

/** The largest centred crop with the given pixel aspect ratio (w/h); null = the whole image. */
export function cropForAspect(imgW: number, imgH: number, aspect: number | null): Rect {
  if (!aspect) return { ...FULL };
  const imgAspect = imgW / imgH;
  if (imgAspect > aspect) {
    const w = aspect / imgAspect;
    return { x: (1 - w) / 2, y: 0, w, h: 1 };
  }
  const h = imgAspect / aspect;
  return { x: 0, y: (1 - h) / 2, w: 1, h };
}

export type Handle = 'move' | 'nw' | 'ne' | 'sw' | 'se';

/** Apply a drag of (dx, dy) — in normalised units — to a crop rectangle, keeping it inside the image (and its aspect when set). */
export function resizeRect(r: Rect, handle: Handle, dx: number, dy: number, aspect: number | null, imgW: number, imgH: number): Rect {
  if (handle === 'move') return { ...r, x: clamp(r.x + dx, 0, 1 - r.w), y: clamp(r.y + dy, 0, 1 - r.h) };
  const west = handle.includes('w');
  const north = handle.includes('n');
  const fx = west ? r.x + r.w : r.x;
  const fy = north ? r.y + r.h : r.y;
  const mx = clamp((west ? r.x : r.x + r.w) + dx, 0, 1);
  const my = clamp((north ? r.y : r.y + r.h) + dy, 0, 1);
  let w = Math.abs(mx - fx);
  let h = Math.abs(my - fy);
  const hOf = (ww: number) => (ww * imgW) / ((aspect as number) * imgH);
  const wOf = (hh: number) => (hh * (aspect as number) * imgH) / imgW;
  if (aspect) {
    if (hOf(w) <= h) h = hOf(w);
    else w = wOf(h);
  }
  const roomW = west ? fx : 1 - fx;
  const roomH = north ? fy : 1 - fy;
  if (w > roomW) {
    w = roomW;
    if (aspect) h = hOf(w);
  }
  if (h > roomH) {
    h = roomH;
    if (aspect) w = wOf(h);
  }
  if (w < MIN_CROP || h < MIN_CROP) return r;
  return { x: west ? fx - w : fx, y: north ? fy - h : fy, w, h };
}

/** Pixel size of the exported image for a crop, capped so the long side never exceeds `maxDim`. */
export function outputSize(imgW: number, imgH: number, crop: Rect, maxDim = 2048): { w: number; h: number } {
  const w = Math.max(1, Math.round(imgW * crop.w));
  const h = Math.max(1, Math.round(imgH * crop.h));
  const k = Math.min(1, maxDim / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
}

export const ASPECTS: Array<{ id: string; label: string; aspect: number | null }> = [
  { id: 'free', label: 'Free', aspect: null },
  { id: '1:1', label: '1:1', aspect: 1 },
  { id: '16:9', label: '16:9', aspect: 16 / 9 },
  { id: '4:3', label: '4:3', aspect: 4 / 3 },
  { id: '9:16', label: '9:16', aspect: 9 / 16 },
];

export interface Sticker {
  id: string;
  glyph: string;
  /** Centre, normalised to the output image. */
  x: number;
  y: number;
  /** Height as a fraction of the output's shorter side. */
  size: number;
  /** Degrees. */
  rot: number;
}
export const STICKERS = ['🥬', '♪', '♥', '★', '✦', '🌸', '❄', '01', '39', 'ミク'];
export const stickerPx = (s: Sticker, outW: number, outH: number): number => s.size * Math.min(outW, outH);

/** Topmost sticker under the point (normalised coordinates), using a generous glyph-sized hit box. */
export function hitSticker(stickers: Sticker[], px: number, py: number, outW: number, outH: number): Sticker | null {
  for (let i = stickers.length - 1; i >= 0; i--) {
    const s = stickers[i];
    const half = stickerPx(s, outW, outH) * (s.glyph.length > 2 ? 0.9 : 0.6);
    const dx = (px - s.x) * outW;
    const dy = (py - s.y) * outH;
    const c = Math.cos((-s.rot * Math.PI) / 180);
    const sn = Math.sin((-s.rot * Math.PI) / 180);
    const lx = dx * c - dy * sn;
    const ly = dx * sn + dy * c;
    if (Math.abs(lx) <= half && Math.abs(ly) <= half * 0.7 + 4) return s;
  }
  return null;
}
