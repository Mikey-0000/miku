import { create } from './createStore';
import { loadJSON, saveJSON } from '@/services/storage';
import { ACHIEVEMENTS, EMPTY_EXTERNAL, EMPTY_STATS, evaluate, type AchExternal, type AchStats } from '@/data/achievements';
import { useSystem } from './systemStore';

const KEY = 'miku-os:ach:v1';
interface Saved {
  stats: AchStats;
  unlocked: string[];
}

const saved = loadJSON<Saved>(KEY, { stats: EMPTY_STATS, unlocked: [] });

type NumKey = 'boots' | 'snaps' | 'sparkles' | 'commands' | 'drops' | 'puzzles' | 'edits' | 'leeks' | 'cards' | 'pomos' | 'pkgs' | 'games';
type FlagKey = 'karaoke' | 'slideshow' | 'stage' | 'sanku' | 'bigPuzzle' | 'birthday' | 'snow' | 'sakura' | 'composer' | 'charter' | 'lyricist' | 'catcher';

interface AchState extends Saved {
  external: AchExternal;
  bump: (key: NumKey, n?: number) => void;
  flag: (key: FlagKey) => void;
  addTo: (key: 'appsOpened' | 'tracksPlayed', value: string) => void;
  addDesk: (desk: number) => void;
  setExternal: (e: Partial<AchExternal>) => void;
  check: () => void;
}

const persist = (s: Saved) => saveJSON(KEY, { stats: s.stats, unlocked: s.unlocked } satisfies Saved);

export const useAch = create<AchState>()((set, get) => ({
  stats: { ...EMPTY_STATS, ...saved.stats },
  unlocked: saved.unlocked,
  external: EMPTY_EXTERNAL,

  bump: (key, n = 1) => {
    set((s) => ({ stats: { ...s.stats, [key]: s.stats[key] + n } }));
    get().check();
  },
  flag: (key) => {
    if (get().stats[key]) return;
    set((s) => ({ stats: { ...s.stats, [key]: true } }));
    get().check();
  },
  addTo: (key, value) => {
    if (get().stats[key].includes(value)) return;
    set((s) => ({ stats: { ...s.stats, [key]: [...s.stats[key], value] } }));
    get().check();
  },
  addDesk: (desk) => {
    if (get().stats.desks.includes(desk)) return;
    set((s) => ({ stats: { ...s.stats, desks: [...s.stats.desks, desk] } }));
    get().check();
  },
  setExternal: (e) => {
    const cur = get().external;
    if (Object.entries(e).every(([k, v]) => cur[k as keyof AchExternal] === v)) return;
    set((s) => ({ external: { ...s.external, ...e } }));
    get().check();
  },
  check: () => {
    const { stats, external, unlocked } = get();
    const earned = evaluate({ stats, ...external }).filter((id) => !unlocked.includes(id));
    if (!earned.length) {
      persist(get());
      return;
    }
    set({ unlocked: [...unlocked, ...earned] });
    persist(get());
    const sys = useSystem.getState();
    for (const id of earned) {
      const a = ACHIEVEMENTS.find((x) => x.id === id);
      if (!a) continue;
      sys.notify(`Achievement: ${a.title}`, a.reward ? `${a.desc} Reward: new wallpaper unlocked.` : a.desc, 'secret');
      if (a.reward) sys.unlock(a.reward, true);
    }
  },
}));
