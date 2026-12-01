// Daily challenge state: today's goal (derived from the date) and your streak.
import { create } from './createStore';
import { loadJSON, saveJSON } from '@/services/storage';
import { complete, dailyFor, dayKey, doneToday, liveStreak, sanitizeDaily, type Daily, type DailyState } from '@/services/dailyLogic';
import { useSystem } from './systemStore';
import { useBond } from './bondStore';
import { useCompanion } from './companionStore';

const KEY = 'miku-os:daily:v1';

interface DailyStore {
  state: DailyState;
  /** Today's challenge, recomputed from the current date each time. */
  today: () => Daily;
  done: () => boolean;
  streak: () => number;
  /** Mark today's challenge complete (no-op if already done). Returns true when it counted. */
  completeToday: () => boolean;
}

export const useDaily = create<DailyStore>()((set, get) => ({
  state: sanitizeDaily(loadJSON<unknown>(KEY, null)),
  today: () => dailyFor(dayKey(new Date())),
  done: () => doneToday(get().state, dayKey(new Date())),
  streak: () => liveStreak(get().state, dayKey(new Date())),
  completeToday: () => {
    const r = complete(get().state, dayKey(new Date()));
    if (!r.fresh) return false;
    set({ state: r.state });
    saveJSON(KEY, r.state);
    useSystem.getState().notify('Daily challenge complete!', `Streak: ${r.state.streak} day${r.state.streak === 1 ? '' : 's'} 🔥 (best ${r.state.best})`, 'success');
    useCompanion.getState().say({ text: r.state.streak > 1 ? `${r.state.streak} days in a row! Amazing!` : 'Daily challenge done! Same time tomorrow?', mood: 'happy' }, 5500);
    useBond.getState().award('daily');
    return true;
  },
}));
