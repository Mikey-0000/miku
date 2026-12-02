import { create } from './createStore';
import { loadJSON, saveJSON } from '@/services/storage';
import { addTask, clearDone, finish, pause, removeTask, reset, sanitizeFocus, setActive, setCfg, setPhase, skip, start, tick, toggleTask, type FocusCfg, type FocusState, type Phase } from '@/services/focusLogic';
import { dayKey } from '@/services/dailyLogic';
import { uid } from '@/services/util';
import { useSystem } from './systemStore';
import { useCompanion } from './companionStore';
import { useBond } from './bondStore';
import { useAch } from './achStore';
import { CHEERS, START_LINES } from '@/services/focusLogic';

const KEY = 'miku-os:focus:v1';
const pickOf = <T,>(xs: T[]): T => xs[Math.floor(Math.random() * xs.length)];

interface FocusStore {
  s: FocusState;
  start: () => void;
  pause: () => void;
  reset: () => void;
  skip: () => void;
  setPhase: (p: Phase) => void;
  setCfg: (patch: Partial<FocusCfg>) => void;
  add: (text: string) => void;
  toggle: (id: string) => void;
  remove: (id: string) => void;
  activate: (id: string | null) => void;
  clearDone: () => void;
  /** Called every second by the background hook. */
  tick: () => void;
}

export const useFocus = create<FocusStore>()((set, get) => {
  const put = (s: FocusState) => { set({ s }); saveJSON(KEY, s); };
  const announce = (finished: Phase, credited: boolean) => {
    const sys = useSystem.getState();
    const text = pickOf(CHEERS[finished]);
    if (finished === 'focus' && credited) {
      sys.notify('Focus session complete', text, 'success');
      useBond.getState().award('focus');
      useAch.getState().bump('pomos');
    } else if (finished !== 'focus') sys.notify(finished === 'long' ? 'Long break is over' : 'Break is over', text, 'info');
    useCompanion.getState().say({ text, mood: 'happy' }, 6000);
  };
  return {
    s: sanitizeFocus(loadJSON<unknown>(KEY, null)),
    start: () => {
      const was = get().s;
      put(start(was, Date.now()));
      if (was.endsAt === null && was.phase === 'focus') useCompanion.getState().say({ text: pickOf(START_LINES), mood: 'wink' }, 3500);
    },
    pause: () => put(pause(get().s, Date.now())),
    reset: () => put(reset(get().s)),
    skip: () => put(skip(get().s, dayKey(new Date()))),
    setPhase: (p) => put(setPhase(get().s, p)),
    setCfg: (patch) => put(setCfg(get().s, patch)),
    add: (text) => put(addTask(get().s, text, uid('t'))),
    toggle: (id) => put(toggleTask(get().s, id)),
    remove: (id) => put(removeTask(get().s, id)),
    activate: (id) => put(setActive(get().s, id)),
    clearDone: () => put(clearDone(get().s)),
    tick: () => {
      const r = tick(get().s, Date.now(), dayKey(new Date()));
      if (r.finished) {
        put(r.state);
        announce(r.finished, r.credited);
      }
    },
  };
});
void finish;
