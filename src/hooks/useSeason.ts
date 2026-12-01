import { useEffect, useState } from 'react';
import { useSystem } from '@/store/systemStore';
import { chipText, resolveSeason, seasonOn, type SeasonId } from '@/services/seasonLogic';

/** The season that is on right now (re-checked every minute) and its tray/lock-screen text. */
export function useSeason(): { id: SeasonId | null; chip: string; real: SeasonId | null } {
  const setting = useSystem((s) => s.settings.season);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);
  const id = resolveSeason(setting, now);
  return { id, chip: chipText(id, now), real: seasonOn(now) };
}
