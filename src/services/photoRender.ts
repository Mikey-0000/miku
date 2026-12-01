// Canvas rendering for Photo Studio (DOM only; the geometry and filter maths live in photoLogic.ts).
import { filterCss, rotatedSize, stickerPx, type Filters, type Rect, type Sticker, type Transform } from './photoLogic';

export const canFilter = (): boolean => {
  const c = document.createElement('canvas').getContext('2d');
  return !!c && typeof (c as CanvasRenderingContext2D & { filter?: string }).filter === 'string';
};

/** The source image rotated/flipped into its own canvas (full size). */
export function transformed(img: HTMLImageElement, tf: Transform): HTMLCanvasElement {
  const nw = img.naturalWidth;
  const nh = img.naturalHeight;
  const { w, h } = rotatedSize(nw, nh, tf.rot);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.translate(w / 2, h / 2);
  ctx.rotate((tf.rot * Math.PI) / 180);
  ctx.scale(tf.flipH ? -1 : 1, tf.flipV ? -1 : 1);
  ctx.drawImage(img, -nw / 2, -nh / 2);
  return c;
}

export function drawStickers(ctx: CanvasRenderingContext2D, stickers: Sticker[], w: number, h: number, selectedId?: string): void {
  for (const s of stickers) {
    const px = stickerPx(s, w, h);
    ctx.save();
    ctx.translate(s.x * w, s.y * h);
    ctx.rotate((s.rot * Math.PI) / 180);
    ctx.font = `${Math.round(px)}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (s.glyph.length <= 2 && /[♠-⯿♪♥★✦❄]/.test(s.glyph)) ctx.fillStyle = '#ffffff';
    else {
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = 'rgba(0,0,0,0.55)';
      ctx.shadowBlur = px * 0.12;
    }
    ctx.fillText(s.glyph, 0, 0);
    if (s.id === selectedId) {
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#f58db2';
      ctx.lineWidth = Math.max(1.5, px * 0.03);
      ctx.setLineDash([px * 0.12, px * 0.08]);
      const half = px * (s.glyph.length > 2 ? 0.9 : 0.6);
      ctx.strokeRect(-half, -half * 0.7 - 4, half * 2, half * 1.4 + 8);
    }
    ctx.restore();
  }
}

/** Draw the cropped, filtered image plus stickers into `out` at the given pixel size. */
export function renderEdit(out: HTMLCanvasElement, tc: HTMLCanvasElement, crop: Rect, filters: Filters, stickers: Sticker[], w: number, h: number, selectedId?: string, useFilter = true): void {
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);
  ctx.imageSmoothingQuality = 'high';
  if (useFilter) ctx.filter = filterCss(filters, h / 1000);
  ctx.drawImage(tc, crop.x * tc.width, crop.y * tc.height, crop.w * tc.width, crop.h * tc.height, 0, 0, w, h);
  ctx.filter = 'none';
  drawStickers(ctx, stickers, w, h, selectedId);
}

/** The whole (uncropped) transformed image with filters, for the crop view. */
export function renderFull(out: HTMLCanvasElement, tc: HTMLCanvasElement, filters: Filters, w: number, h: number, useFilter = true): void {
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  if (useFilter) ctx.filter = filterCss(filters, h / 1000);
  ctx.drawImage(tc, 0, 0, w, h);
  ctx.filter = 'none';
}

export const toBlob = (c: HTMLCanvasElement, type = 'image/png', q = 0.92): Promise<Blob | null> => new Promise((r) => c.toBlob(r, type, q));
