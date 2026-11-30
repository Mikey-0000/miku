import { useEffect, useRef } from 'react';
import { engine } from '@/services/audioEngine';
import { prefersReducedMotion } from '@/services/motion';

/** Real-time audio visualisation: frequency bars + oscilloscope trace from the Web Audio AnalyserNode. */
export function Visualizer({ playing, testId = 'visualizer', className = 'viz' }: { playing: boolean; testId?: string; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    let raf = 0;
    const accent = () => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#39C5BB';
    const accent2 = () => getComputedStyle(document.documentElement).getPropertyValue('--accent2').trim() || '#F58DB2';
    const resize = () => {
      const r = c.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      c.width = Math.max(2, Math.round(r.width * dpr));
      c.height = Math.max(2, Math.round(r.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(c);
    const BARS = 48;
    const smooth = new Float32Array(BARS);
    let phase = 0;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      if (document.hidden) return;
      const w = c.clientWidth;
      const h = c.clientHeight;
      ctx.clearRect(0, 0, w, h);
      const a = accent();
      const b = accent2();
      const freq = playing ? engine().frequencyData() : null;
      const wave = playing ? engine().waveformData() : null;
      phase += 0.03;
      const bw = w / BARS;
      for (let i = 0; i < BARS; i++) {
        let v = 0;
        if (freq) {
          // Logarithmic-ish bin mapping so bass doesn't dominate the whole display.
          const idx = Math.min(freq.length - 1, Math.floor(Math.pow(i / BARS, 1.6) * freq.length * 0.7) + 1);
          v = freq[idx] / 255;
        } else if (!prefersReducedMotion()) v = 0.04 + 0.03 * Math.sin(phase + i * 0.4);
        else v = 0.04;
        smooth[i] += (v - smooth[i]) * 0.35;
        const bh = Math.max(2, smooth[i] * h * 0.85);
        const g = ctx.createLinearGradient(0, h, 0, h - bh);
        g.addColorStop(0, a);
        g.addColorStop(1, b);
        ctx.fillStyle = g;
        ctx.globalAlpha = 0.85;
        ctx.fillRect(i * bw + 1, h - bh, Math.max(1, bw - 3), bh);
        ctx.globalAlpha = 0.18;
        ctx.fillRect(i * bw + 1, h, Math.max(1, bw - 3), Math.min(bh * 0.3, h * 0.1));
      }
      ctx.globalAlpha = 1;
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = b;
      ctx.beginPath();
      if (wave) {
        for (let i = 0; i < wave.length; i += 2) {
          const x = (i / wave.length) * w;
          const y = h * 0.4 + ((wave[i] - 128) / 128) * h * 0.28;
          i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
      } else {
        ctx.moveTo(0, h * 0.4);
        ctx.lineTo(w, h * 0.4);
      }
      ctx.stroke();
    };
    draw();
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [playing]);

  return <canvas ref={ref} className={className} aria-label="Audio visualiser" role="img" data-testid={testId} />;
}
