// Things that must keep running when their window is closed: the Pomodoro timer and calendar reminders.
import { useEffect } from 'react';
import { useFocus } from '@/store/focusStore';
import { useCal } from '@/store/calStore';

export function useBackgroundJobs(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    useCal.getState().check();
    useFocus.getState().tick(); // a timer that ended while the page was closed finishes now
    const fast = setInterval(() => useFocus.getState().tick(), 1000);
    const slow = setInterval(() => useCal.getState().check(), 20_000);
    return () => { clearInterval(fast); clearInterval(slow); };
  }, [enabled]);
}
