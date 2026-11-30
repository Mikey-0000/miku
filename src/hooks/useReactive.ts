// Audio-reactive desktop: while music plays, writes smoothed bass/mid energy to --beat / --mid
// on <html>. CSS uses them to pulse wallpaper, window borders, taskbar and the lock-screen card.
import { useEffect } from 'react';
import { engine } from '@/services/audioEngine';
import { useSystem } from '@/store/systemStore';
import { prefersReducedMotion } from '@/services/motion';

export function bandEnergy(freq: ArrayLike<number>, from: number, to: number): number {
  let sum = 0;
  const end = Math.min(to, freq.length);
  const n = Math.max(1, end - from);
  for (let i = from; i < end; i++) sum += freq[i];
  return sum / n / 255;
}

export function useReactive() {
  const on = useSystem((s) => s.settings.reactive);
  useEffect(() => {
    const root = document.documentElement;
    if (!on || prefersReducedMotion()) {
      root.style.setProperty('--beat', '0');
      root.style.setProperty('--mid', '0');
      return;
    }
    let raf = 0;
    let beat = 0;
    let mid = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const e = engine();
      const f = e.playing && !document.hidden ? e.frequencyData() : null;
      const tb = f ? Math.min(1, Math.max(0, (bandEnergy(f, 1, 8) - 0.35) * 2.2)) : 0;
      const tm = f ? Math.min(1, Math.max(0, (bandEnergy(f, 8, 60) - 0.2) * 2.5)) : 0;
      beat += (tb - beat) * (tb > beat ? 0.5 : 0.12); // fast attack, slow release
      mid += (tm - mid) * 0.2;
      if (beat < 0.002 && mid < 0.002 && root.dataset.beating !== '1') return;
      root.dataset.beating = beat > 0.002 || mid > 0.002 ? '1' : '0';
      root.style.setProperty('--beat', beat.toFixed(3));
      root.style.setProperty('--mid', mid.toFixed(3));
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      root.style.setProperty('--beat', '0');
      root.style.setProperty('--mid', '0');
    };
  }, [on]);
}
