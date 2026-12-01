// Things that happen once the desktop is up: count today's visit, greet the season, nudge the daily challenge,
// and turn what you do (open apps, play music) into bond points.
import { useEffect } from 'react';
import { useSystem } from '@/store/systemStore';
import { useBond } from '@/store/bondStore';
import { useDaily } from '@/store/dailyStore';
import { useAch } from '@/store/achStore';
import { useCompanion } from '@/store/companionStore';
import { useWindows } from '@/store/windowStore';
import { usePlayer } from '@/store/playerStore';
import { SEASON_GREETING, dayStamp, resolveSeason, seasonOn } from '@/services/seasonLogic';
import { levelOf } from '@/services/affinityLogic';
import { loadJSON, saveJSON } from '@/services/storage';
import { spawnBurst } from '@/services/fx';

const SEEN_KEY = 'miku-os:season-seen:v1';

export function useDayStart(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const now = new Date();
    const sys = useSystem.getState();
    const day = dayStamp(now);
    const real = seasonOn(now);
    const shown = resolveSeason(sys.settings.season, now);
    const bond = useBond.getState();
    // Seasons count towards outfits and achievements only when they are real (not a preview from Settings).
    const { newDay } = bond.visitToday(sys.settings.season === 'auto' ? real : null);
    if (sys.settings.season === 'auto' && real) {
      const a = useAch.getState();
      if (real === 'winter') a.flag('snow');
      if (real === 'spring') a.flag('sakura');
      if (real === 'birthday') a.flag('birthday');
    }
    const timers: ReturnType<typeof setTimeout>[] = [];
    if (shown) {
      const seen = loadJSON<Record<string, string>>(SEEN_KEY, {});
      if (seen[shown] !== day) {
        saveJSON(SEEN_KEY, { ...seen, [shown]: day });
        timers.push(setTimeout(() => {
          useSystem.getState().notify(shown === 'birthday' ? '🎂 Happy Birthday, Miku!' : 'Seasonal event', SEASON_GREETING[shown], 'secret');
          useCompanion.getState().say({ text: shown === 'birthday' ? 'It is my birthday! Thank you for coming!' : SEASON_GREETING[shown], mood: 'happy' }, 6500);
          if (shown === 'birthday') for (let i = 0; i < 4; i++) timers.push(setTimeout(() => spawnBurst(window.innerWidth * (0.2 + i * 0.2), window.innerHeight * 0.35, 18), i * 350));
        }, 1800));
      }
    } else if (newDay && levelOf(useBond.getState().bond.points) >= 2) {
      timers.push(setTimeout(() => useCompanion.getState().say({ text: `Welcome back! That is ${useBond.getState().bond.visits} days together.`, mood: 'happy' }, 5000), 1800));
    }
    if (newDay && !useDaily.getState().done()) {
      timers.push(setTimeout(() => useSystem.getState().notify('Daily challenge', useDaily.getState().today().text, 'info'), 3200));
    }

    // Bond points for what you do
    const seenApps = new Set<string>();
    let prev = new Set(useWindows.getState().windows.map((w) => w.id));
    const offWin = useWindows.subscribe(() => {
      for (const w of useWindows.getState().windows) {
        if (!prev.has(w.id) && !seenApps.has(w.appId)) {
          seenApps.add(w.appId);
          useBond.getState().award('app');
        }
      }
      prev = new Set(useWindows.getState().windows.map((w) => w.id));
    });
    let playing = usePlayer.getState().playing;
    const offPlayer = usePlayer.subscribe(() => {
      const p = usePlayer.getState().playing;
      if (p && !playing) useBond.getState().award('music');
      playing = p;
    });
    return () => {
      timers.forEach(clearTimeout);
      offWin();
      offPlayer();
    };
  }, [enabled]);
}
