// Full-screen Easter-egg overlays triggered from the Terminal (all virtual, all dismissing themselves).
import { useEffect, useRef } from 'react';
import { useSystem } from '@/store/systemStore';
import { playChord } from '@/services/sfx';
import { spawnBurst } from '@/services/fx';
import { prefersReducedMotion } from '@/services/motion';
import { rng } from '@/services/util';

const midi = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
const DURATIONS = { concert: 11000, resonance: 6500, leek: 3400, glitch: 2600, sanku: 8000 } as const;

function useCanvasLoop(draw: (ctx: CanvasRenderingContext2D, w: number, h: number, t: number) => void) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    c.width = window.innerWidth;
    c.height = window.innerHeight;
    const start = performance.now();
    let raf = 0;
    const loop = (now: number) => {
      ctx.clearRect(0, 0, c.width, c.height);
      draw(ctx, c.width, c.height, (now - start) / 1000);
      if (!prefersReducedMotion()) raf = requestAnimationFrame(loop);
    };
    loop(start);
    return () => cancelAnimationFrame(raf);
  }, [draw]);
  return ref;
}

function Concert() {
  useEffect(() => {
    const chords = [[57, 60, 64], [53, 57, 60], [60, 64, 67], [55, 59, 62]];
    const stops: Array<() => void> = [];
    chords.forEach((c, i) => setTimeout(() => stops.push(playChord(c.map(midi), 3.2, 'triangle')), i * 2400));
    chords.forEach((c, i) => setTimeout(() => stops.push(playChord(c.map((m) => midi(m + 12)), 2.4, 'sine')), 9600 + i * 0));
    return () => stops.forEach((s) => s());
  }, []);
  const ref = useCanvasLoop((ctx, w, h, t) => {
    const fade = Math.min(1, t / 0.8, (11 - t) / 1.2);
    ctx.globalAlpha = Math.max(0, fade);
    ctx.fillStyle = 'rgba(2,8,12,0.72)';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 9; i++) {
      const x = (w / 10) * (i + 1);
      const tx = x + Math.sin(t * 1.2 + i) * w * 0.12;
      ctx.fillStyle = i % 2 ? 'rgba(57,197,187,0.2)' : 'rgba(245,141,178,0.2)';
      ctx.beginPath();
      ctx.moveTo(x - 8, 0);
      ctx.lineTo(x + 8, 0);
      ctx.lineTo(tx + 120, h);
      ctx.lineTo(tx - 120, h);
      ctx.fill();
    }
    const r = rng(9);
    for (let i = 0; i < 140; i++) {
      const x = r() * w;
      const y = h - 10 - r() * h * 0.22;
      const sway = Math.sin(t * 3 + i) * 7;
      ctx.strokeStyle = i % 2 ? '#39C5BB' : '#F58DB2';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + sway, y - 22);
      ctx.stroke();
    }
  });
  return (
    <div className="overlay" data-overlay="concert" aria-hidden="true">
      <canvas ref={ref} />
      <div className="cap jp">♪ ライブ開始 — LIVE ♪</div>
    </div>
  );
}

function Resonance() {
  useEffect(() => playChord([midi(45), midi(52), midi(57), midi(64)], 5.5, 'sine'), []);
  const ref = useCanvasLoop((ctx, w, h, t) => {
    ctx.globalAlpha = Math.max(0, Math.min(1, t / 0.5, (6.5 - t) / 1));
    for (let i = 0; i < 12; i++) {
      const p = (t * 0.3 + i / 12) % 1;
      ctx.strokeStyle = i % 2 ? '#F58DB2' : '#39C5BB';
      ctx.lineWidth = 2 + (1 - p) * 4;
      ctx.globalAlpha *= 1;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, Math.max(0, p) * Math.hypot(w, h) * 0.55, 0, Math.PI * 2);
      ctx.stroke();
    }
  });
  return (
    <div className="overlay" data-overlay="resonance" aria-hidden="true">
      <canvas ref={ref} />
      <div className="cap jp">共鳴 — RESONANCE</div>
    </div>
  );
}

function Leek() {
  return (
    <div className="leek-fly" data-overlay="leek" aria-hidden="true">
      <svg width="72" height="72" viewBox="0 0 48 48">
        <path d="M24 4c8 6 10 16 4 26l-8 0C14 20 16 10 24 4z" fill="#6FD28F" stroke="#0a3d22" strokeWidth="1.5" />
        <path d="M20 30h8l-1 14h-6z" fill="#F4FFF8" stroke="#0a3d22" strokeWidth="1.5" />
      </svg>
    </div>
  );
}

function Sanku() {
  useEffect(() => {
    const stop = playChord([midi(60), midi(64), midi(67), midi(72)], 3.5, 'triangle');
    const id = setInterval(() => spawnBurst(120 + Math.random() * (window.innerWidth - 240), 120 + Math.random() * (window.innerHeight - 260), 10), 450);
    return () => {
      clearInterval(id);
      if (typeof stop === 'function') stop();
    };
  }, []);
  return (
    <div className="overlay sanku-ov" data-overlay="sanku" aria-hidden="true">
      <div className="big">3:39</div>
      <div className="cap jp">サンク！ — Happy Miku Time ♪</div>
    </div>
  );
}

function Glitch() {
  return (
    <div
      className="overlay"
      data-overlay="glitch"
      aria-hidden="true"
      style={{ background: 'repeating-linear-gradient(0deg, rgba(255,51,85,0.12) 0 3px, rgba(57,197,187,0.1) 3px 6px)', animation: 'glitch-shift 0.3s steps(1) infinite' }}
    >
      <div className="cap jp" style={{ color: '#FF3355' }}>ERR_0x39 — VOID STAGE UNSEALED</div>
    </div>
  );
}

export function Overlays() {
  const kind = useSystem((s) => s.overlay);
  const setOverlay = useSystem((s) => s.setOverlay);
  useEffect(() => {
    if (!kind) return;
    const t = setTimeout(() => setOverlay(null), DURATIONS[kind]);
    return () => clearTimeout(t);
  }, [kind, setOverlay]);
  if (!kind) return null;
  return kind === 'concert' ? <Concert /> : kind === 'resonance' ? <Resonance /> : kind === 'leek' ? <Leek /> : kind === 'sanku' ? <Sanku /> : <Glitch />;
}
