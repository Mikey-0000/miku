// Draws a card/sticker onto a canvas. Everything is original vector drawing around the chosen picture.
import { RARITY_COLOUR, artBox, coverRect, frameSize, statsFor, wrapText, type CardSpec } from './cardLogic';

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export interface Palette { accent: string; accent2: string; bg: string; fg: string }

export function renderCard(canvas: HTMLCanvasElement, img: HTMLImageElement | null, spec: CardSpec, pal: Palette): void {
  const { w, h } = frameSize(spec.frame);
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, w, h);
  const box = artBox(spec.frame);
  const rc = RARITY_COLOUR[spec.rarity];

  const picture = (r: number) => {
    ctx.save();
    rr(ctx, box.x, box.y, box.w, box.h, r);
    ctx.clip();
    if (img && img.naturalWidth) {
      const c = coverRect(img.naturalWidth, img.naturalHeight, box.w, box.h, spec.zoom, spec.panX, spec.panY);
      ctx.drawImage(img, c.sx, c.sy, c.sw, c.sh, box.x, box.y, box.w, box.h);
    } else {
      ctx.fillStyle = pal.bg;
      ctx.fillRect(box.x, box.y, box.w, box.h);
    }
    ctx.restore();
  };

  if (spec.frame === 'sticker') {
    // die-cut: white outline hugging a rounded picture, soft shadow
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = '#fff';
    rr(ctx, box.x - 20, box.y - 20, box.w + 40, box.h + 40, 64);
    ctx.fill();
    ctx.restore();
    picture(46);
  } else if (spec.frame === 'polaroid') {
    ctx.fillStyle = '#fbfaf6';
    rr(ctx, 0, 0, w, h, 18);
    ctx.fill();
    picture(4);
    ctx.fillStyle = '#2a2a2a';
    ctx.font = '600 44px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(spec.title, w / 2, box.y + box.h + 76, w - 80);
    ctx.fillStyle = '#6a6a6a';
    ctx.font = '28px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(spec.subtitle, w / 2, box.y + box.h + 120, w - 80);
  } else {
    // trading card (classic / holo)
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, pal.bg);
    g.addColorStop(1, rc);
    ctx.fillStyle = g;
    rr(ctx, 0, 0, w, h, 34);
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = rc;
    rr(ctx, 5, 5, w - 10, h - 10, 30);
    ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    rr(ctx, 24, 24, w - 48, 58, 16);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '700 36px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(spec.title, 40, 64, w - 200);
    ctx.textAlign = 'right';
    ctx.fillStyle = rc;
    ctx.font = '800 36px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(spec.rarity, w - 40, 64);
    picture(14);
    if (spec.frame === 'holo') {
      ctx.save();
      rr(ctx, box.x, box.y, box.w, box.h, 14);
      ctx.clip();
      const hg = ctx.createLinearGradient(box.x, box.y, box.x + box.w, box.y + box.h);
      ['rgba(255,80,160,0.30)', 'rgba(255,230,90,0.22)', 'rgba(60,220,200,0.30)', 'rgba(120,120,255,0.26)', 'rgba(255,80,160,0.30)'].forEach((c, i, a) => hg.addColorStop(i / (a.length - 1), c));
      ctx.globalCompositeOperation = 'overlay';
      ctx.fillStyle = hg;
      ctx.fillRect(box.x, box.y, box.w, box.h);
      ctx.restore();
    }
    // description + stats
    const st = statsFor(spec.title, spec.rarity);
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    rr(ctx, 24, box.y + box.h + 20, w - 48, h - (box.y + box.h) - 44, 16);
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fff';
    ctx.font = '26px "Segoe UI", system-ui, sans-serif';
    wrapText(spec.subtitle, 30).slice(0, 2).forEach((line, i) => ctx.fillText(line, 44, box.y + box.h + 62 + i * 32));
    const bars: Array<[string, number]> = [['VOCAL', st.vocal], ['DANCE', st.dance], ['CUTE', st.cute]];
    bars.forEach(([name, v], i) => {
      const y = box.y + box.h + 130 + i * 38;
      ctx.font = '700 20px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = '#fff';
      ctx.fillText(name, 44, y);
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      rr(ctx, 140, y - 16, w - 260, 16, 8);
      ctx.fill();
      ctx.fillStyle = pal.accent;
      rr(ctx, 140, y - 16, ((w - 260) * v) / 100, 16, 8);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'right';
      ctx.fillText(String(v), w - 44, y);
      ctx.textAlign = 'left';
    });
  }

  // stickers on top
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const s of spec.stickers) {
    const px = s.size * Math.min(w, h);
    ctx.font = `${px}px "Segoe UI Emoji","Noto Color Emoji","Segoe UI",sans-serif`;
    ctx.fillStyle = pal.accent2;
    ctx.fillText(s.glyph, s.x * w, s.y * h);
  }
  ctx.textBaseline = 'alphabetic';
}

export function canvasBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((res) => canvas.toBlob((b) => res(b), 'image/png'));
}
