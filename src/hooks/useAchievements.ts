// Feeds the achievement store from the rest of the OS by watching stores (no changes needed in each app).
import { useBond } from '@/store/bondStore';
import { useDaily } from '@/store/dailyStore';
import { levelOf } from '@/services/affinityLogic';
import { useEffect } from 'react';
import { useAch } from '@/store/achStore';
import { useWindows } from '@/store/windowStore';
import { usePlayer } from '@/store/playerStore';
import { useSystem } from '@/store/systemStore';
import { useGallery } from '@/store/galleryStore';
import { useWidgets } from '@/store/widgetStore';

export function useAchievements(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    useAch.setState((s) => ({ stats: { ...s.stats, boots: s.stats.boots + 1 } }));
    useAch.getState().check();

    const snappedSeen = new Set<string>();
    const syncWindows = () => {
      const { windows, desk } = useWindows.getState();
      const a = useAch.getState();
      for (const w of windows) {
        a.addTo('appsOpened', w.appId);
        if (w.snapped && !snappedSeen.has(w.id)) {
          snappedSeen.add(w.id);
          a.bump('snaps');
        }
        if (!w.snapped) snappedSeen.delete(w.id);
      }
      a.addDesk(desk);
    };
    const syncPlayer = () => {
      const p = usePlayer.getState();
      if (p.playing && p.currentId) useAch.getState().addTo('tracksPlayed', p.currentId);
    };
    const syncExternal = () => {
      const sys = useSystem.getState();
      useAch.getState().setExternal({
        discoveries: sys.discoveries.length,
        sRanks: Object.values(sys.highScores).filter((h) => h.grade === 'S').length,
        favs: useGallery.getState().favs.length,
        widgets: useWidgets.getState().widgets.length,
        bondLevel: levelOf(useBond.getState().bond.points),
        dailyStreak: Math.max(useDaily.getState().streak(), useDaily.getState().state.best),
      });
    };
    syncWindows();
    syncExternal();
    const offs = [
      useWindows.subscribe(syncWindows),
      usePlayer.subscribe(syncPlayer),
      useSystem.subscribe(syncExternal),
      useGallery.subscribe(syncExternal),
      useWidgets.subscribe(syncExternal),
      useBond.subscribe(syncExternal),
      useDaily.subscribe(syncExternal),
    ];
    return () => offs.forEach((off) => off());
  }, [enabled]);
}
