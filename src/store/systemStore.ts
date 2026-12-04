import { create } from './createStore';
import { loadJSON, saveJSON, removeKey } from '@/services/storage';
import { DISCOVERIES, THEMES, WALLPAPERS, type CursorId, type ThemeId } from '@/data/catalog';
import { uid } from '@/services/util';
import { addNotif, dismissNotif, markAllRead, shouldToast } from '@/services/notifLogic';
import { DEFAULT_CUSTOM, type CustomTheme } from '@/services/themeLogic';

export type Phase = 'poweroff' | 'boot' | 'lock' | 'desktop' | 'shutdown';
export type MotionPref = 'system' | 'reduced' | 'full';

export interface Settings {
  theme: ThemeId;
  wallpaper: string; // wallpaper id or "img:<imageKey>"
  sound: boolean;
  volume: number; // 0..1
  startupSound: boolean;
  soundPack: 'classic' | 'chiptune' | 'sakura' | 'glitch'; // UI sound theme
  demoTracks: 'auto' | 'on' | 'off'; // built-in synthesised demos: auto = hidden once you import your own music
  ringSound: 'pack' | 'custom'; // notification sound
  bootSound: 'pack' | 'custom'; // custom = a loop exported from Synth Studio
  cursor: CursorId;
  motion: MotionPref;
  crt: boolean;
  highContrast: boolean;
  fontScale: number; // 0.9 .. 1.3
  companion: boolean;
  fastBoot: boolean;
  deskWallpapers: Record<string, string>; // per virtual desktop wallpaper (desk 0 uses `wallpaper`)
  slideshowSecs: number; // seconds per image in the Miku slideshow wallpaper
  parallax: boolean;
  sparkles: boolean; // click-to-react particles
  reactive: boolean; // audio-reactive desktop
  season: 'auto' | 'off' | 'winter' | 'spring' | 'birthday'; // seasonal events
  tourDone: boolean; // first-run guided tour has been seen or skipped
  phoneMode: 'auto' | 'on' | 'off'; // phone layout: launcher + full-screen apps
  miniMiku: boolean; // pose-reactive mini companion on the taskbar and window title bars
  dayPhase: 'auto' | 'dawn' | 'day' | 'dusk' | 'night'; // Day/Night wallpaper override
  lockWidgets: boolean; // now-playing / up-next cards on the lock screen
  lockWeather: boolean; // opt-in weather (browser location + open-meteo.com)
  dnd: boolean; // Do Not Disturb: no pop-up toasts or sounds, notifications still collect in the centre
  customTheme: CustomTheme;
  themeLibrary: CustomTheme[];
  username: string;
  passHash: string;
}

export interface Persisted {
  settings: Settings;
  unlocked: string[];
  discoveries: string[];
  highScores: Record<string, { score: number; grade: string; accuracy: number; combo: number }>;
  firstRun: boolean;
}

export interface Toast {
  id: string;
  title: string;
  body?: string;
  kind: 'info' | 'success' | 'warn' | 'secret';
  ts: number;
  read?: boolean;
}

const KEY = 'miku-os:v1';

export const DEFAULT_SETTINGS: Settings = {
  theme: 'classic',
  wallpaper: 'circuit',
  sound: true,
  volume: 0.6,
  startupSound: true,
  soundPack: 'classic',
  demoTracks: 'auto',
  bootSound: 'pack',
  ringSound: 'pack',
  cursor: 'default',
  motion: 'system',
  crt: false,
  highContrast: false,
  fontScale: 1,
  companion: true,
  fastBoot: false,
  deskWallpapers: {},
  slideshowSecs: 12,
  parallax: true,
  sparkles: true,
  reactive: true,
  season: 'auto',
  tourDone: false,
  phoneMode: 'auto',
  miniMiku: true,
  dayPhase: 'auto',
  lockWidgets: true,
  lockWeather: false,
  dnd: false,
  customTheme: DEFAULT_CUSTOM,
  themeLibrary: [],
  username: 'guest',
  passHash: '',
};

const DEFAULTS: Persisted = {
  settings: DEFAULT_SETTINGS,
  unlocked: [],
  discoveries: [],
  highScores: {},
  firstRun: true,
};

function load(): Persisted {
  const p = loadJSON<Persisted>(KEY, DEFAULTS);
  return { ...DEFAULTS, ...p, settings: { ...DEFAULT_SETTINGS, ...(p.settings ?? {}) } };
}

interface SystemState extends Persisted {
  phase: Phase;
  rebooting: boolean;
  toasts: Toast[];
  history: Toast[];
  startOpen: boolean;
  showShortcuts: boolean;
  taskView: boolean;
  palette: boolean;
  tour: boolean;
  setTour: (b: boolean) => void;
  overlay: null | 'concert' | 'resonance' | 'leek' | 'glitch' | 'sanku';
  stage: boolean; // Concert Mode (full-screen art + beat takeover)
  setPhase: (p: Phase) => void;
  setSetting: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
  setTheme: (t: ThemeId) => void;
  notify: (title: string, body?: string, kind?: Toast['kind']) => void;
  dismissToast: (id: string) => void;
  clearHistory: () => void;
  markRead: () => void;
  dismissHistory: (id: string) => void;
  setPalette: (open: boolean) => void;
  unlock: (id: string, silent?: boolean) => boolean;
  isUnlocked: (id: string) => boolean;
  discover: (id: string) => boolean;
  recordScore: (key: string, entry: Persisted['highScores'][string]) => boolean;
  setStartOpen: (open: boolean) => void;
  setShowShortcuts: (open: boolean) => void;
  setTaskView: (open: boolean) => void;
  setOverlay: (o: SystemState['overlay']) => void;
  setStage: (on: boolean) => void;
  powerCycle: (mode: 'shutdown' | 'reboot') => void;
  resetAll: () => void;
}

const persist = (s: SystemState) =>
  saveJSON(KEY, {
    settings: s.settings,
    unlocked: s.unlocked,
    discoveries: s.discoveries,
    highScores: s.highScores,
    firstRun: s.firstRun,
  } satisfies Persisted);

export const useSystem = create<SystemState>()((set, get) => ({
  ...load(),
  phase: 'poweroff',
  rebooting: false,
  toasts: [],
  history: [],
  startOpen: false,
  showShortcuts: false,
  taskView: false,
  overlay: null,
  palette: false,
  tour: false,
  stage: false,

  setPhase: (phase) => set({ phase, startOpen: false }),

  setSetting: (key, value) => {
    set((s) => ({ settings: { ...s.settings, [key]: value } }));
    persist(get());
  },

  setTheme: (theme) => {
    const prev = get().settings;
    const prevDefault = THEMES.find((t) => t.id === prev.theme)?.defaultWallpaper;
    const next = THEMES.find((t) => t.id === theme);
    // Themes change the whole desktop: follow the theme's wallpaper unless the user picked another.
    const follow = prev.wallpaper === prevDefault && next ? next.defaultWallpaper : prev.wallpaper;
    set({ settings: { ...prev, theme, wallpaper: follow } });
    persist(get());
  },

  notify: (title, body, kind = 'info') => {
    const t: Toast = { id: uid('n'), title, body, kind, ts: Date.now() };
    set((s) => ({ history: addNotif(s.history, t) }));
    if (!shouldToast(get().settings.dnd)) return;
    set((s) => ({ toasts: [...s.toasts, t].slice(-4) }));
    setTimeout(() => get().dismissToast(t.id), kind === 'secret' ? 7000 : 4800);
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  clearHistory: () => set({ history: [] }),
  markRead: () => set((s) => ({ history: markAllRead(s.history) })),
  dismissHistory: (id) => set((s) => ({ history: dismissNotif(s.history, id) })),
  setTour: (tour) => set(tour ? { tour, startOpen: false, palette: false } : { tour }),
  setPalette: (palette) => set({ palette, startOpen: false }),

  unlock: (id, silent) => {
    if (get().unlocked.includes(id)) return false;
    set((s) => ({ unlocked: [...s.unlocked, id] }));
    persist(get());
    if (!silent) {
      const wp = WALLPAPERS.find((w) => w.id === id);
      get().notify('Unlocked', wp ? `Wallpaper “${wp.name}” is now available in Settings.` : id, 'secret');
    }
    return true;
  },
  isUnlocked: (id) => {
    const wp = WALLPAPERS.find((w) => w.id === id);
    return !wp?.locked || get().unlocked.includes(id);
  },

  discover: (id) => {
    const d = DISCOVERIES.find((x) => x.id === id);
    if (!d || get().discoveries.includes(id)) return false;
    set((s) => ({ discoveries: [...s.discoveries, id] }));
    persist(get());
    const n = get().discoveries.length;
    get().notify(`Discovery ${n}/${DISCOVERIES.length}`, `You found “${d.title}”.`, 'secret');
    return true;
  },

  recordScore: (key, entry) => {
    const prev = get().highScores[key];
    if (prev && prev.score >= entry.score) return false;
    set((s) => ({ highScores: { ...s.highScores, [key]: entry } }));
    persist(get());
    return true;
  },

  setStartOpen: (startOpen) => set({ startOpen }),
  setShowShortcuts: (showShortcuts) => set({ showShortcuts }),
  setTaskView: (taskView) => set({ taskView, startOpen: false }),
  setOverlay: (overlay) => set({ overlay }),
  setStage: (stage) => set({ stage, startOpen: false, taskView: false }),

  powerCycle: (mode) => set({ phase: 'shutdown', rebooting: mode === 'reboot', startOpen: false }),

  resetAll: () => {
    removeKey(KEY);
    set({ ...DEFAULTS, settings: DEFAULT_SETTINGS });
  },
}));

export const flagFirstRunDone = () => {
  useSystem.setState({ firstRun: false });
  persist(useSystem.getState());
};
