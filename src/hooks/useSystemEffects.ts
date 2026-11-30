// Applies persisted settings to <html> (theme, motion, contrast, font scale, cursor).
import { useEffect } from 'react';
import { useSystem } from '@/store/systemStore';

export function useSystemEffects() {
  const s = useSystem((st) => st.settings);
  useEffect(() => {
    const el = document.documentElement;
    el.dataset.theme = s.theme;
    el.dataset.cursor = s.cursor;
    el.dataset.contrast = s.highContrast ? 'high' : 'normal';
    el.style.setProperty('--font-scale', String(s.fontScale));
    if (s.motion === 'system') delete el.dataset.motion;
    else el.dataset.motion = s.motion === 'reduced' ? 'reduced' : 'full';
    if (s.motion === 'system') {
      const mq = matchMedia('(prefers-reduced-motion: reduce)');
      const apply = () => (mq.matches ? (el.dataset.motion = 'reduced') : delete el.dataset.motion);
      apply();
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
  }, [s.theme, s.cursor, s.highContrast, s.fontScale, s.motion]);
}

export function useViewportFit(onFit: () => void) {
  useEffect(() => {
    let raf = 0;
    const h = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(onFit);
    };
    window.addEventListener('resize', h);
    window.addEventListener('orientationchange', h);
    return () => {
      window.removeEventListener('resize', h);
      window.removeEventListener('orientationchange', h);
    };
  }, [onFit]);
}
