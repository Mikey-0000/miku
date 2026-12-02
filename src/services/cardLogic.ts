// Card / sticker maker: pure layout and validation. Drawing lives in cardRender.ts.
import { hashString } from './util';

export type Frame = 'classic' | 'holo' | 'polaroid' | 'sticker';
export type Rarity = 'N' | 'R' | 'SR' | 'UR';

export const FRAMES: Array<{ id: Frame; name: string; w: number; h: number }> = [
  { id: 'classic', name: 'Trading card', w: 600, h: 840 },
  { id: 'holo', name: 'Holo card', w: 600, h: 840 },
  { id: 'polaroid', name: 'Polaroid', w: 640, h: 760 },
  { id: 'sticker', name: 'Die-cut sticker', w: 640, h: 640 },
];
export const RARITIES: Rarity[] = ['N', 'R', 'SR', 'UR'];
export const RARITY_COLOUR: Record<Rarity, string> = { N: '#8a99a8', R: '#39c5bb', SR: '#f58db2', UR: '#ffd34d' };
export const STICKERS = ['★', '♪', '♥', '✿', '🥬', '✨', '🎤', '🌸'];
export const MAX_STICKERS = 8;

export interface Placed { glyph: string; x: number; y: number; size: number } // x,y,size are fractions of the card (0..1)

export interface CardSpec {
  src: string;
  frame: Frame;
  title: string;
  subtitle: string;
  rarity: Rarity;
  stickers: Placed[];
  /** Pan inside the picture crop, -1..1 on each axis. */
  panX: number;
  panY: number;
  zoom: number; // 1..3
}

export const newCard = (src = ''): CardSpec => ({ src, frame: 'classic', title: 'Hatsune Miku', subtitle: 'Virtual Diva', rarity: 'SR', stickers: [], panX: 0, panY: 0, zoom: 1 });

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number.isFinite(n) ? n : lo));

export function sanitizeCard(c: Partial<CardSpec>): CardSpec {
  const base = newCard(typeof c.src === 'string' ? c.src : '');
  return {
    src: base.src,
    frame: FRAMES.some((f) => f.id === c.frame) ? (c.frame as Frame) : base.frame,
    title: String(c.title ?? base.title).slice(0, 28),
    subtitle: String(c.subtitle ?? base.subtitle).slice(0, 40),
    rarity: RARITIES.includes(c.rarity as Rarity) ? (c.rarity as Rarity) : base.rarity,
    stickers: (Array.isArray(c.stickers) ? c.stickers : []).filter((s) => s && typeof s.glyph === 'string' && s.glyph).slice(0, MAX_STICKERS).map((s) => ({ glyph: s.glyph.slice(0, 4), x: clamp(s.x, 0, 1), y: clamp(s.y, 0, 1), size: clamp(s.size, 0.04, 0.3) })),
    panX: clamp(c.panX ?? 0, -1, 1),
    panY: clamp(c.panY ?? 0, -1, 1),
    zoom: clamp(c.zoom ?? 1, 1, 3),
  };
}

export const frameSize = (f: Frame): { w: number; h: number } => {
  const fr = FRAMES.find((x) => x.id === f) ?? FRAMES[0];
  return { w: fr.w, h: fr.h };
};

/** The picture's area inside the card for each frame (pixels). */
export function artBox(f: Frame): { x: number; y: number; w: number; h: number } {
  const { w, h } = frameSize(f);
  switch (f) {
    case 'polaroid': return { x: 40, y: 40, w: w - 80, h: w - 80 };
    case 'sticker': return { x: 40, y: 40, w: w - 80, h: h - 80 };
    default: return { x: 36, y: 96, w: w - 72, h: 450 };
  }
}

/** Source rectangle that "covers" a box with the image, then zooms and pans inside it. */
export function coverRect(iw: number, ih: number, bw: number, bh: number, zoom = 1, panX = 0, panY = 0): { sx: number; sy: number; sw: number; sh: number } {
  const scale = Math.max(bw / iw, bh / ih) * Math.max(1, zoom);
  const sw = Math.min(iw, bw / scale);
  const sh = Math.min(ih, bh / scale);
  const sx = ((iw - sw) / 2) * (1 + clamp(panX, -1, 1));
  const sy = ((ih - sh) / 2) * (1 + clamp(panY, -1, 1));
  return { sx, sy, sw, sh };
}

/** Stable pseudo-stats from the card's name, so the same name always gets the same numbers. */
export function statsFor(title: string, rarity: Rarity): { vocal: number; dance: number; cute: number } {
  const h = hashString(title.trim().toLowerCase() || 'miku');
  const bonus = { N: 0, R: 8, SR: 16, UR: 24 }[rarity];
  const v = (shift: number) => Math.min(99, 40 + bonus + ((h >>> shift) % (36 + 1)));
  return { vocal: v(0), dance: v(5), cute: v(10) };
}

export const safeFileName = (title: string, frame: Frame): string => `miku-${frame}-${title.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'card'}.png`;

/** Add a sticker at a position, keeping the list within the limit. */
export function placeSticker(list: Placed[], glyph: string, x = 0.5, y = 0.5): Placed[] {
  if (!STICKERS.includes(glyph) || list.length >= MAX_STICKERS) return list;
  return [...list, { glyph, x: clamp(x, 0, 1), y: clamp(y, 0, 1), size: 0.12 }];
}
export const moveSticker = (list: Placed[], i: number, x: number, y: number): Placed[] => list.map((s, k) => (k === i ? { ...s, x: clamp(x, 0, 1), y: clamp(y, 0, 1) } : s));
export const removeSticker = (list: Placed[], i: number): Placed[] => list.filter((_, k) => k !== i);

/** Wrap text to a max width in characters (used for subtitles on the card). */
export function wrapText(text: string, max: number): string[] {
  const rows: string[] = [];
  let cur = '';
  for (const w of text.split(/\s+/).filter(Boolean)) {
    if (!cur) cur = w;
    else if ((cur + ' ' + w).length <= max) cur += ' ' + w;
    else { rows.push(cur); cur = w; }
  }
  if (cur) rows.push(cur);
  return rows;
}
