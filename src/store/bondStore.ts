// The companion's bond with you (see services/affinityLogic.ts). Persisted on this device.
import { create } from './createStore';
import { loadJSON, saveJSON } from '@/services/storage';
import { dayStamp } from '@/services/seasonLogic';
import { LEVELS, LEVEL_UP_TEXT, OUTFITS, gain, isUnlocked, levelOf, sanitizeBond, visit, type Bond, type Source } from '@/services/affinityLogic';
import { useSystem } from './systemStore';
import { useCompanion } from './companionStore';

const KEY = 'miku-os:bond:v1';

interface BondState {
  bond: Bond;
  /** Award points for something you did; announces level-ups and new outfits. */
  award: (src: Source, times?: number) => void;
  /** First desktop of the day: counts the visit and records the season. */
  visitToday: (season: string | null) => { newDay: boolean };
  equip: (id: string) => void;
  eatLeek: () => void;
}

const persist = (b: Bond) => saveJSON(KEY, b);

function announce(res: { leveledUp: boolean; unlocked: Array<{ name: string }>; bond: Bond }) {
  const sys = useSystem.getState();
  if (res.leveledUp) {
    const lv = levelOf(res.bond.points);
    sys.notify(LEVEL_UP_TEXT(lv), `${LEVELS[lv].jp} — new lines and outfits may be waiting in the Assistant.`, 'success');
    useCompanion.getState().say({ text: 'We are getting closer! ♪', mood: 'happy' }, 5000);
  }
  for (const o of res.unlocked) sys.notify('New outfit unlocked', `${o.name} — wear it from the Assistant app.`, 'success');
}

export const useBond = create<BondState>()((set, get) => ({
  bond: sanitizeBond(loadJSON<unknown>(KEY, null)),
  award: (src, times = 1) => {
    const r = gain(get().bond, src, dayStamp(new Date()), times);
    if (r.bond === get().bond) return;
    set({ bond: r.bond });
    persist(r.bond);
    announce(r);
  },
  visitToday: (season) => {
    const r = visit(get().bond, dayStamp(new Date()), season);
    if (r.bond !== get().bond) {
      set({ bond: r.bond });
      persist(r.bond);
      announce(r);
    }
    return { newDay: r.newDay };
  },
  equip: (id) => {
    const o = OUTFITS.find((x) => x.id === id);
    if (!o || !isUnlocked(get().bond, o)) return;
    const bond = { ...get().bond, outfit: id };
    set({ bond });
    persist(bond);
  },
  eatLeek: () => {
    const bond = { ...get().bond, leeks: get().bond.leeks + 1 };
    set({ bond });
    persist(bond);
    get().award('leek');
  },
}));
