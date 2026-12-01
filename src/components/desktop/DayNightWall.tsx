import { useEffect, useRef, useState } from 'react';
import { MIKU_PHOTOS } from '@/services/art';
import { PHASE_INFO, msUntilNextPhase, photosFor, resolvePhase, type PhaseInfo } from '@/services/dayNight';
import { prefersReducedMotion } from '@/services/motion';
import { useSystem } from '@/store/systemStore';
import { SlideshowWall } from './SlideshowWall';

/** Ambient particles for the current phase: snow, sun rays, drifting light motes or fireflies. */
function Ambient({ kind }: { kind: PhaseInfo['fx'] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const reduced = prefersReducedMotion();
    let w = 0;
    let h = 0;
    const N = kind === 'snow' ? 110 : kind === 'rays' ? 5 : 40;
    const ps = Array.from({ length: N }, (_, i) => ({ x: Math.random(), y: Math.random(), r: 0.6 + Math.random() * 2.4, v: 0.02 + Math.random() * 0.06, ph: Math.random() * 6.28, i }));
    const resize = () => {
      const r = c.getBoundingClientRect();
      w = c.width = Math.max(2, Math.round(r.width));
      h = c.height = Math.max(2, Math.round(r.height));
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(c);
    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      if (kind === 'rays') {
        const g = ctx.createRadialGradient(w * 0.78, h * 0.92, 0, w * 0.78, h * 0.92, Math.max(w, h) * 0.8);
        g.addColorStop(0, `rgba(255,214,150,${0.5 + 0.08 * Math.sin(t / 2500)})`);
        g.addColorStop(0.4, 'rgba(255,170,120,0.16)');
        g.addColorStop(1, 'rgba(255,170,120,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        for (const p of ps) {
          ctx.save();
          ctx.translate(w * 0.78, h * 0.92);
          ctx.rotate(-1.9 + p.i * 0.28 + Math.sin(t / 6000 + p.ph) * 0.04);
          ctx.fillStyle = 'rgba(255,225,170,0.07)';
          ctx.fillRect(0, -18 - p.i * 3, Math.max(w, h), 36 + p.i * 6);
          ctx.restore();
        }
        return;
      }
      for (const p of ps) {
        let x = p.x * w;
        let y = p.y * h;
        if (kind === 'snow') {
          y = ((p.y + (t / 1000) * p.v * 2) % 1) * h;
          x = (p.x + Math.sin(t / 1800 + p.ph) * 0.012) * w;
          ctx.fillStyle = `rgba(235,245,255,${0.45 + p.r / 6})`;
        } else if (kind === 'fireflies') {
          x = (p.x + Math.sin(t / 3000 + p.ph) * 0.03) * w;
          y = (p.y + Math.cos(t / 3700 + p.ph) * 0.03) * h;
          ctx.fillStyle = `rgba(255,236,150,${0.25 + 0.65 * Math.abs(Math.sin(t / 900 + p.ph))})`;
        } else {
          y = (((p.y - (t / 1000) * p.v) % 1) + 1) % 1 * h;
          x = (p.x + Math.sin(t / 2600 + p.ph) * 0.02) * w;
          ctx.fillStyle = 'rgba(255,255,255,0.28)';
        }
        ctx.beginPath();
        ctx.arc(x, y, p.r, 0, 6.283);
        ctx.fill();
      }
    };
    let raf = 0;
    let last = 0;
    if (reduced) draw(0);
    else {
      const loop = (t: number) => {
        raf = requestAnimationFrame(loop);
        if (document.hidden || t - last < 33) return;
        last = t;
        draw(t);
      };
      raf = requestAnimationFrame(loop);
    }
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [kind]);
  return <canvas ref={ref} className="dn-fx" aria-hidden="true" />;
}

/** Wallpaper that follows the time of day: sunrise art early, daytime, dusk, and a snowy night late. */
export function DayNightWall({ className = 'wallpaper' }: { className?: string }) {
  const setting = useSystem((s) => s.settings.dayPhase);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    // Re-check on the exact boundary, and every minute in case the tab slept through it.
    const boundary = setTimeout(() => setNow(new Date()), msUntilNextPhase(now) + 500);
    const poll = setInterval(() => setNow(new Date()), 60_000);
    return () => {
      clearTimeout(boundary);
      clearInterval(poll);
    };
  }, [now]);
  const phase = resolvePhase(setting, now);
  const info = PHASE_INFO[phase];
  return (
    <div className={`${className} photo-wall daynight`} data-phase={phase} data-testid="daynight" aria-hidden="true">
      <div className="dn-scene" key={phase}>
        <SlideshowWall className="dn-photos" photos={photosFor(phase, MIKU_PHOTOS)} />
        <div className="dn-tint" style={{ background: info.tint }} />
        <Ambient kind={info.fx} />
      </div>
    </div>
  );
}
