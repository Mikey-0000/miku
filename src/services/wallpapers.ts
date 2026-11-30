// Procedural animated wallpapers drawn on a 2D canvas. All original, no external assets.
import { rng } from './util';

export type Scene = (ctx: CanvasRenderingContext2D, t: number) => void;
export type SceneFactory = (w: number, h: number) => Scene;

const TAU = Math.PI * 2;

function fillBg(ctx: CanvasRenderingContext2D, w: number, h: number, top: string, bottom: string) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

const circuit: SceneFactory = (w, h) => {
  const r = rng(39);
  const cell = 48;
  type Trace = { pts: Array<[number, number]>; len: number; speed: number; off: number };
  const traces: Trace[] = [];
  for (let i = 0; i < Math.round((w * h) / 52000) + 8; i++) {
    let x = Math.round((r() * w) / cell) * cell;
    let y = Math.round((r() * h) / cell) * cell;
    const pts: Array<[number, number]> = [[x, y]];
    for (let s = 0; s < 3 + Math.floor(r() * 4); s++) {
      if (s % 2 === 0) x += (Math.round(r() * 6) - 3) * cell;
      else y += (Math.round(r() * 6) - 3) * cell;
      pts.push([x, y]);
    }
    let len = 0;
    for (let k = 1; k < pts.length; k++) len += Math.abs(pts[k][0] - pts[k - 1][0]) + Math.abs(pts[k][1] - pts[k - 1][1]);
    if (len > 0) traces.push({ pts, len, speed: 60 + r() * 140, off: r() * 1000 });
  }
  const at = (tr: Trace, d: number): [number, number] => {
    let rem = d % tr.len;
    for (let k = 1; k < tr.pts.length; k++) {
      const [x0, y0] = tr.pts[k - 1];
      const [x1, y1] = tr.pts[k];
      const seg = Math.abs(x1 - x0) + Math.abs(y1 - y0);
      if (rem <= seg) {
        const f = seg ? rem / seg : 0;
        return [x0 + (x1 - x0) * f, y0 + (y1 - y0) * f];
      }
      rem -= seg;
    }
    return tr.pts[tr.pts.length - 1];
  };
  return (ctx, t) => {
    fillBg(ctx, w, h, '#0A2229', '#041014');
    ctx.strokeStyle = 'rgba(57,197,187,0.07)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= w; x += cell) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, h); }
    for (let y = 0; y <= h; y += cell) { ctx.moveTo(0, y + 0.5); ctx.lineTo(w, y + 0.5); }
    ctx.stroke();
    ctx.lineWidth = 1.5;
    for (const tr of traces) {
      ctx.strokeStyle = 'rgba(57,197,187,0.22)';
      ctx.beginPath();
      tr.pts.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
      const [sx, sy] = tr.pts[0];
      const [ex, ey] = tr.pts[tr.pts.length - 1];
      ctx.fillStyle = 'rgba(57,197,187,0.5)';
      ctx.fillRect(sx - 3, sy - 3, 6, 6);
      ctx.fillRect(ex - 3, ey - 3, 6, 6);
      for (let k = 0; k < 4; k++) {
        const [px, py] = at(tr, t * tr.speed + tr.off - k * 9);
        ctx.fillStyle = `rgba(182,255,239,${0.9 - k * 0.22})`;
        ctx.beginPath();
        ctx.arc(px, py, Math.max(0.1, 3 - k * 0.5), 0, TAU);
        ctx.fill();
      }
    }
    const g = ctx.createRadialGradient(w * 0.7, h * 0.45, 0, w * 0.7, h * 0.45, Math.max(w, h) * 0.6);
    g.addColorStop(0, 'rgba(57,197,187,0.14)');
    g.addColorStop(1, 'rgba(57,197,187,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  };
};

function falling(
  w: number,
  h: number,
  count: number,
  seed: number,
  draw: (ctx: CanvasRenderingContext2D, x: number, y: number, s: number, rot: number, a: number) => void,
  speedRange: [number, number],
  sway: number,
) {
  const r = rng(seed);
  const items = Array.from({ length: count }, () => ({
    x: r() * w,
    y: r() * h,
    s: 0.5 + r() * 1.1,
    v: speedRange[0] + r() * (speedRange[1] - speedRange[0]),
    p: r() * TAU,
    a: 0.35 + r() * 0.6,
  }));
  return (ctx: CanvasRenderingContext2D, t: number) => {
    for (const p of items) {
      const y = (p.y + t * p.v) % (h + 40) - 20;
      const x = (p.x + Math.sin(t * 0.6 + p.p) * sway + w) % w;
      draw(ctx, x, y, p.s, t * 0.8 + p.p, p.a);
    }
  };
}

const sakura: SceneFactory = (w, h) => {
  const petals = falling(w, h, Math.round((w * h) / 16000) + 20, 7, (ctx, x, y, s, rot, a) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = `rgba(245,141,178,${a})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, 9 * s, 5 * s, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = `rgba(255,220,232,${a * 0.6})`;
    ctx.beginPath();
    ctx.ellipse(-2 * s, 0, 4 * s, 2 * s, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }, [18, 46], 40);
  return (ctx, t) => {
    fillBg(ctx, w, h, '#2A0F20', '#0F060C');
    const g = ctx.createRadialGradient(w * 0.3, h * 0.3, 0, w * 0.3, h * 0.3, w * 0.7);
    g.addColorStop(0, 'rgba(245,141,178,0.18)');
    g.addColorStop(1, 'rgba(245,141,178,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    petals(ctx, t);
  };
};

const snow: SceneFactory = (w, h) => {
  const far = falling(w, h, Math.round((w * h) / 9000) + 30, 11, (ctx, x, y, s, _r, a) => {
    ctx.fillStyle = `rgba(200,235,255,${a * 0.6})`;
    ctx.fillRect(x, y, 2 * s, 2 * s);
  }, [14, 30], 18);
  const near = falling(w, h, Math.round((w * h) / 30000) + 12, 12, (ctx, x, y, s, _r, a) => {
    ctx.fillStyle = `rgba(235,248,255,${a})`;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0, 2.5 * s), 0, TAU);
    ctx.fill();
  }, [40, 80], 30);
  return (ctx, t) => {
    fillBg(ctx, w, h, '#0C2238', '#050C16');
    for (let i = 0; i < 3; i++) {
      const y = h * (0.25 + i * 0.12) + Math.sin(t * 0.3 + i) * 20;
      const g = ctx.createLinearGradient(0, y - 60, 0, y + 60);
      g.addColorStop(0, 'rgba(143,211,255,0)');
      g.addColorStop(0.5, `rgba(143,211,255,${0.09 - i * 0.02})`);
      g.addColorStop(1, 'rgba(143,211,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, y - 60, w, 120);
    }
    far(ctx, t);
    near(ctx, t);
  };
};

const corrupted: SceneFactory = (w, h) => {
  const r = rng(404);
  return (ctx, t) => {
    fillBg(ctx, w, h, '#14060A', '#050203');
    ctx.strokeStyle = 'rgba(255,51,85,0.12)';
    ctx.beginPath();
    for (let x = 0; x < w; x += 40) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
    for (let y = 0; y < h; y += 40) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
    ctx.stroke();
    const frame = Math.floor(t * 8);
    const fr = rng(frame * 977 + 13);
    for (let i = 0; i < 7; i++) {
      const y = fr() * h;
      const hh = 2 + fr() * 24;
      const dx = (fr() - 0.5) * 90;
      ctx.fillStyle = i % 2 ? 'rgba(255,51,85,0.16)' : 'rgba(57,197,187,0.1)';
      ctx.fillRect(dx, y, w, hh);
    }
    ctx.fillStyle = 'rgba(255,51,85,0.5)';
    for (let i = 0; i < 40; i++) ctx.fillRect(r() * w, (r() * h + t * 30 * (i % 3 + 1)) % h, 2, 2);
  };
};

const concert: SceneFactory = (w, h) => {
  const r = rng(5);
  const crowd = Array.from({ length: Math.round(w / 14) }, () => ({ x: r() * w, y: h - 20 - r() * h * 0.2, p: r() * TAU, hue: r() < 0.5 ? '57,197,187' : '245,141,178' }));
  return (ctx, t) => {
    fillBg(ctx, w, h, '#06141A', '#020608');
    for (let i = 0; i < 7; i++) {
      const x = (w / 8) * (i + 1);
      const ang = Math.sin(t * 0.7 + i * 1.3) * 0.5;
      const tx = x + Math.tan(ang) * h;
      ctx.fillStyle = i % 2 ? 'rgba(57,197,187,0.12)' : 'rgba(245,141,178,0.12)';
      ctx.beginPath();
      ctx.moveTo(x - 6, 0);
      ctx.lineTo(x + 6, 0);
      ctx.lineTo(tx + 90, h);
      ctx.lineTo(tx - 90, h);
      ctx.fill();
    }
    for (const c of crowd) {
      const sw = Math.sin(t * 2 + c.p) * 6;
      ctx.strokeStyle = `rgba(${c.hue},0.9)`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.lineTo(c.x + sw, c.y - 16);
      ctx.stroke();
    }
  };
};

const sanku: SceneFactory = (w, h) => {
  const r = rng(39);
  const nums = Array.from({ length: 26 }, () => ({ x: r() * w, y: r() * h, s: 14 + r() * 60, v: 6 + r() * 20, ch: r() < 0.5 ? '3' : '9' }));
  return (ctx, t) => {
    fillBg(ctx, w, h, '#0B2A30', '#041014');
    ctx.textAlign = 'center';
    for (const n of nums) {
      const y = (n.y - t * n.v + h + 80) % (h + 160) - 40;
      ctx.font = `bold ${n.s}px monospace`;
      ctx.fillStyle = `rgba(57,197,187,${0.08 + n.s / 400})`;
      ctx.fillText(n.ch, n.x, y);
    }
    ctx.font = `bold ${Math.min(w, h) * 0.5}px monospace`;
    ctx.strokeStyle = `rgba(245,141,178,${0.35 + Math.sin(t * 2) * 0.1})`;
    ctx.lineWidth = 2;
    ctx.strokeText('39', w * 0.6, h * 0.65);
  };
};

const leek: SceneFactory = (w, h) => {
  const rows = 9;
  return (ctx, t) => {
    fillBg(ctx, w, h, '#0D3A3A', '#07191F');
    for (let row = 0; row < rows; row++) {
      const y = h * 0.45 + row * (h * 0.06);
      const count = Math.round(w / (28 + row * 3));
      for (let i = 0; i < count; i++) {
        const x = (i + (row % 2) * 0.5) * (w / count);
        const sway = Math.sin(t * 1.2 + i * 0.7 + row) * (4 + row);
        ctx.strokeStyle = i % 5 ? `rgba(111,210,143,${0.5 + row * 0.05})` : `rgba(57,197,187,${0.6})`;
        ctx.lineWidth = 2 + row * 0.4;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + sway * 0.5, y - 26 - row * 3, x + sway, y - 56 - row * 6);
        ctx.stroke();
        ctx.fillStyle = 'rgba(233,255,243,0.75)';
        ctx.fillRect(x - 2, y, 4 + row * 0.4, 8);
      }
    }
  };
};

const resonance: SceneFactory = (w, h) => (ctx, t) => {
  fillBg(ctx, w, h, '#071C24', '#030A0E');
  const cx = w * 0.5;
  const cy = h * 0.5;
  for (let i = 0; i < 10; i++) {
    const p = ((t * 0.25 + i / 10) % 1);
    ctx.strokeStyle = `rgba(${i % 2 ? '245,141,178' : '57,197,187'},${(1 - p) * 0.6})`;
    ctx.lineWidth = 1 + (1 - p) * 3;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(0, p) * Math.max(w, h) * 0.6, 0, TAU);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(182,255,239,0.9)';
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(0, 5 + Math.sin(t * 4) * 2), 0, TAU);
  ctx.fill();
};

const gold: SceneFactory = (w, h) => {
  const r = rng(77);
  const orbs = Array.from({ length: 36 }, () => ({ x: r() * w, y: r() * h, s: 6 + r() * 40, v: 4 + r() * 12, p: r() * TAU }));
  return (ctx, t) => {
    fillBg(ctx, w, h, '#2A1E06', '#0C0802');
    for (const o of orbs) {
      const y = (o.y - t * o.v + h * 2) % h;
      ctx.fillStyle = `rgba(255,214,102,${0.06 + (Math.sin(t + o.p) + 1) * 0.06})`;
      ctx.beginPath();
      ctx.arc(o.x, y, Math.max(0, o.s), 0, TAU);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,214,102,0.25)';
    ctx.strokeRect(20, 20, w - 40, h - 40);
  };
};

const voidScene: SceneFactory = (w, h) => {
  const cols = Math.ceil(w / 18);
  const r = rng(0);
  const speeds = Array.from({ length: cols }, () => 30 + r() * 90);
  const offs = Array.from({ length: cols }, () => r() * h);
  return (ctx, t) => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    ctx.font = '14px monospace';
    for (let c = 0; c < cols; c++) {
      const y = (offs[c] + t * speeds[c]) % (h + 100);
      for (let k = 0; k < 8; k++) {
        ctx.fillStyle = `rgba(57,197,187,${0.55 - k * 0.07})`;
        ctx.fillText(((c + k + Math.floor(t * 3)) % 2).toString(), c * 18, y - k * 16);
      }
    }
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.min(w, h) * 0.3);
    g.addColorStop(0, 'rgba(57,197,187,0.35)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  };
};

export const SCENES: Record<string, SceneFactory> = { circuit, sakura, snow, corrupted, concert, sanku, leek, resonance, gold, void: voidScene };
