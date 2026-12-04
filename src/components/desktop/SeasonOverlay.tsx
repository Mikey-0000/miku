// Falling snow, sakura petals or birthday confetti drawn on a transparent canvas above the wallpaper
// and below the windows. Skipped entirely for reduced motion, and paused while the tab is hidden.
import { useEffect, useRef } from 'react';
import { useWindows } from '@/store/windowStore';
import { useSeason } from '@/hooks/useSeason';
import { prefersReducedMotion } from '@/services/motion';
import { SEASONS, particleCount, stepParticle } from '@/services/seasonLogic';

interface P { x: number; y: number; vx: number; vy: number; rot: number; s: number; c: number }

export function SeasonOverlay() {
  const { id } = useSeason();
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = canvas.current;
    if (!c || !id) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const kind = SEASONS[id].particles;
    let w = 0;
    let h = 0;
    let ps: P[] = [];
    let raf = 0;
    const seed = (n: number) => { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); };
    const build = () => {
      const dpr = 1; // soft particles need no extra sharpness; saves a lot of fill work on high-density screens
      w = window.innerWidth;
      h = window.innerHeight;
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = particleCount(w, h, prefersReducedMotion());
      ps = Array.from({ length: n }, (_, i) => ({
        x: seed(i + 1) * w,
        y: seed(i + 101) * h,
        vx: kind === 'snow' ? (seed(i + 7) - 0.5) * 24 : kind === 'petals' ? 18 + seed(i + 7) * 30 : (seed(i + 7) - 0.5) * 40,
        vy: kind === 'snow' ? 24 + seed(i + 13) * 40 : kind === 'petals' ? 26 + seed(i + 13) * 30 : 50 + seed(i + 13) * 70,
        rot: seed(i + 17) * 360,
        s: 2 + seed(i + 23) * (kind === 'snow' ? 3 : 4),
        c: Math.floor(seed(i + 29) * 4),
      }));
    };
    build();
    const css = getComputedStyle(document.documentElement);
    const palette = [css.getPropertyValue('--accent').trim() || '#39c5bb', css.getPropertyValue('--accent2').trim() || '#f58db2', '#ffe27a', '#ffffff'];
    let last = performance.now();
    let acc = 0;
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (document.hidden) return;
      acc += dt;
      if (acc < 1 / 20) return; // 20 fps is plenty for drifting particles
      const step = acc;
      acc = 0;
      // A maximised window hides the whole wallpaper layer, so drawing would be wasted work.
      const ws = useWindows.getState();
      if (ws.windows.some((x) => x.desk === ws.desk && x.maximized && !x.minimized)) { ctx.clearRect(0, 0, w, h); return; }
      ctx.clearRect(0, 0, w, h);
      ps = ps.map((p) => {
        // gentle sway so flakes/petals do not fall in straight lines
        const q = stepParticle({ ...p, vx: p.vx + Math.sin(now / 900 + p.rot) * 0.6 }, step, w, h);
        return { ...p, ...q, vx: p.vx };
      });
      for (const p of ps) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rot * Math.PI) / 180);
        if (kind === 'snow') {
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.beginPath();
          ctx.arc(0, 0, p.s * 0.7, 0, Math.PI * 2);
          ctx.fill();
        } else if (kind === 'petals') {
          ctx.fillStyle = 'rgba(245,141,178,0.8)';
          ctx.beginPath();
          ctx.ellipse(0, 0, p.s * 1.1, p.s * 0.6, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = palette[p.c];
          ctx.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * 0.66);
        }
        ctx.restore();
      }
    };
    raf = requestAnimationFrame(draw);
    window.addEventListener('resize', build);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', build);
    };
  }, [id]);

  if (!id) return null;
  return <canvas ref={canvas} className="season-canvas" data-testid="season-canvas" data-season={id} aria-hidden="true" />;
}
