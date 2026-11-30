import { useEffect, useState } from 'react';

/** Real local time (never a decorative fake). Re-renders on the minute boundary, or every second if requested. */
export function useClock(everySecond = false): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const d = new Date();
      setNow(d);
      const delay = everySecond ? 1000 - d.getMilliseconds() : 60000 - d.getSeconds() * 1000 - d.getMilliseconds();
      timer = setTimeout(tick, Math.max(200, delay));
    };
    timer = setTimeout(tick, 50);
    return () => clearTimeout(timer);
  }, [everySecond]);
  return now;
}

export const fmtClock = (d: Date) => d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
export const fmtDate = (d: Date) => d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
