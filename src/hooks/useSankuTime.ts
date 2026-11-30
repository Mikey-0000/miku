// The 3:39 event: once per minute-window, at 03:39 or 15:39 local time while on the desktop.
import { useEffect } from 'react';
import { isSankuTime } from '@/data/achievements';
import { useSystem } from '@/store/systemStore';
import { useAch } from '@/store/achStore';
import { useCompanion } from '@/store/companionStore';

export function useSankuTime(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    let last = '';
    const tick = () => {
      const d = new Date();
      if (!isSankuTime(d)) return;
      const key = `${d.toDateString()}-${d.getHours()}`;
      if (key === last) return;
      last = key;
      const sys = useSystem.getState();
      sys.setOverlay('sanku');
      sys.unlock('sanku');
      sys.notify('3:39 — Sanku Time', 'It is exactly 3:39. Happy Miku time!', 'secret');
      useAch.getState().flag('sanku');
      useCompanion.getState().say({ text: 'It is 3:39! サンク！ Did you plan this?', mood: 'surprised' }, 7000);
    };
    tick();
    const id = setInterval(tick, 4000);
    return () => clearInterval(id);
  }, [enabled]);
}
