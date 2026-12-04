// Things that must keep running when their window is closed: the Pomodoro timer and calendar reminders.
import { useEffect } from 'react';
import { useFocus } from '@/store/focusStore';
import { useCal } from '@/store/calStore';
import { useSleep } from '@/store/sleepStore';
import { usePlayer } from '@/store/playerStore';

export function useBackgroundJobs(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    useCal.getState().check();
    useFocus.getState().tick(); // a timer that ended while the page was closed finishes now
    const fast = setInterval(() => {
      useFocus.getState().tick();
      if (useSleep.getState().tick() && usePlayer.getState().playing) void usePlayer.getState().toggle();
    }, 1000);
    const slow = setInterval(() => useCal.getState().check(), 20_000);
    return () => { clearInterval(fast); clearInterval(slow); };
  }, [enabled]);
}
