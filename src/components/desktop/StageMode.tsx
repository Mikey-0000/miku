import { useEffect, useRef, useState } from 'react';
import { MIKU_PHOTOS } from '@/services/art';
import { engine } from '@/services/audioEngine';
import { bandEnergy } from '@/hooks/useReactive';
import { usePlayer } from '@/store/playerStore';
import { useSystem } from '@/store/systemStore';
import { useAch } from '@/store/achStore';
import { prefersReducedMotion } from '@/services/motion';
import { spawnBurst } from '@/services/fx';
import { rng } from '@/services/util';

/** Concert Mode: the whole screen becomes a stage — your art, penlights and light beams driven by the music. */
export function StageMode() {
  const on = useSystem((s) => s.stage);
  const [i, setI] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const exit = () => {
    useSystem.getState().setStage(false);
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
  };

  useEffect(() => {
    if (!on) return;
    useAch.getState().flag('stage');
    // Start the music if nothing is playing so the stage has a beat.
    const st = usePlayer.getState();
    if (!st.playing) {
      const id = st.currentId || st.tracks[0]?.id;
      if (id) void st.playTrack(id);
    }
    void root.current?.requestFullscreen?.().catch(() => undefined);
    root.current?.focus();
    setI(0);
    const slide = setInterval(() => setI((n) => (n + 1) % MIKU_PHOTOS.length), 6500);
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') exit();
      else if (e.key === 'ArrowRight') setI((n) => (n + 1) % MIKU_PHOTOS.length);
      else if (e.key === 'ArrowLeft') setI((n) => (n - 1 + MIKU_PHOTOS.length) % MIKU_PHOTOS.length);
    };
    window.addEventListener('keydown', key);
    const fs = () => !document.fullscreenElement && false; // leaving browser fullscreen keeps stage open
    document.addEventListener('fullscreenchange', fs);
    return () => {
      clearInterval(slide);
      window.removeEventListener('keydown', key);
      document.removeEventListener('fullscreenchange', fs);
    };
  }, [on]);

  // Render loop: penlights + beams + beat-driven scale of the artwork.
  useEffect(() => {
    if (!on) return;
    const c = canvas.current;
    const ctx = c?.getContext('2d');
    const el = root.current;
    if (!c || !ctx || !el) return;
    const reduced = prefersReducedMotion();
    let raf = 0;
    let beat = 0;
    const r = rng(39);
    const sticks = Array.from({ length: 150 }, (_, k) => ({ x: r(), y: 0.78 + r() * 0.2, ph: r() * 6.28, col: k % 3 === 0 ? '#F58DB2' : '#39C5BB' }));
    const resize = () => {
      c.width = c.clientWidth;
      c.height = c.clientHeight;
    };
    resize();
    window.addEventListener('resize', resize);
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const e = engine();
      const f = e.playing ? e.frequencyData() : null;
      const tb = f ? Math.min(1, Math.max(0, (bandEnergy(f, 1, 8) - 0.35) * 2.2)) : 0.12 + 0.08 * Math.sin(now / 400);
      beat += (tb - beat) * (tb > beat ? 0.5 : 0.1);
      el.style.setProperty('--sb', beat.toFixed(3));
      const w = c.width;
      const h = c.height;
      ctx.clearRect(0, 0, w, h);
      // light beams from the top
      for (let b = 0; b < 6; b++) {
        const sway = reduced ? 0 : Math.sin(now / 1400 + b * 1.7) * 0.22;
        const x = ((b + 0.5) / 6) * w;
        const g = ctx.createLinearGradient(x, 0, x + sway * w, h);
        const col = b % 2 ? '245,141,178' : '57,197,187';
        g.addColorStop(0, `rgba(${col},${0.28 + beat * 0.35})`);
        g.addColorStop(1, `rgba(${col},0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x - 6, 0);
        ctx.lineTo(x + 6, 0);
        ctx.lineTo(x + sway * w + 90 + beat * 60, h);
        ctx.lineTo(x + sway * w - 90 - beat * 60, h);
        ctx.fill();
      }
      // penlights
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      for (const s of sticks) {
        const sway = reduced ? 0 : Math.sin(now / 300 + s.ph) * (8 + beat * 16);
        const x = s.x * w;
        const y = s.y * h;
        ctx.strokeStyle = s.col;
        ctx.globalAlpha = 0.55 + beat * 0.45;
        ctx.shadowColor = s.col;
        ctx.shadowBlur = 8 + beat * 14;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + sway, y - 26 - beat * 10);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [on]);

  if (!on) return null;
  const p = MIKU_PHOTOS[i];
  return (
    <div className="stage" ref={root} tabIndex={-1} role="dialog" aria-label="Concert mode" data-testid="stage" onClick={(e) => { spawnBurst(e.clientX, e.clientY, 10); }} onDoubleClick={exit}>
      <img className="stage-bg" key={`b-${p.id}`} src={p.url} alt="" draggable={false} />
      <img className="stage-art" key={p.id} src={p.url} alt={p.title} draggable={false} data-testid="stage-art" />
      <canvas ref={canvas} className="stage-fx" aria-hidden="true" />
      <div className="stage-cap jp" aria-live="polite">♪ {p.jp} · {p.title}</div>
      <button className="stage-exit btn" onClick={(e) => { e.stopPropagation(); exit(); }} aria-label="Leave concert mode">✕ ESC</button>
    </div>
  );
}
