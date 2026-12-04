import { create } from './createStore';
import { fadeGain, sleepAtTrackEnd, sleepExpired, sleepIn, sleepOff, type SleepMode } from '@/services/sleepLogic';
import { setMasterVolume } from '@/services/audioContext';
import { useSystem } from './systemStore';

interface SleepStore {
  mode: SleepMode;
  set: (minutes: number | 'track' | 'off') => void;
  /** Called once a second: applies the fade. Returns true when the music should stop now. */
  tick: (now?: number) => boolean;
}

export const useSleep = create<SleepStore>()((set, get) => ({
  mode: sleepOff(),
  set: (v) => {
    setMasterVolume(useSystem.getState().settings.volume); // undo any fade in progress
    set({ mode: v === 'off' ? sleepOff() : v === 'track' ? sleepAtTrackEnd() : sleepIn(v, Date.now()) });
  },
  tick: (now = Date.now()) => {
    const m = get().mode;
    if (m.kind !== 'time') return false;
    setMasterVolume(useSystem.getState().settings.volume * fadeGain(m, now));
    if (sleepExpired(m, now)) {
      set({ mode: sleepOff() });
      return true;
    }
    return false;
  },
}));
