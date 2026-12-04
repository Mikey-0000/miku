import { cleanPlaylistName, moveItem } from '@/services/sleepLogic';
import { useSleep } from './sleepStore';
import { create } from './createStore';
import { composeLibrary, demoTracks, deleteImported, importAudioFile, loadImported, resolveTrackUrl, type TrackMeta } from '@/services/library';
import { engine } from '@/services/audioEngine';
import { loadJSON, saveJSON } from '@/services/storage';
import { uid } from '@/services/util';
import { useSystem } from './systemStore';

export type Repeat = 'off' | 'all' | 'one';
export interface Playlist {
  id: string;
  name: string;
  trackIds: string[];
}

interface Saved {
  playlists: Playlist[];
  shuffle: boolean;
  repeat: Repeat;
  lastTrack: string;
}

const KEY = 'miku-os:player:v1';
const saved = loadJSON<Saved>(KEY, { playlists: [], shuffle: false, repeat: 'off', lastTrack: '' });

interface PlayerState extends Saved {
  tracks: TrackMeta[];
  loaded: boolean;
  currentId: string;
  /** Playlist id currently being played, or '' for the whole library. */
  context: string;
  playing: boolean;
  time: number;
  duration: number;
  init: () => Promise<void>;
  importFiles: (files: FileList | File[]) => Promise<number>;
  removeTrack: (id: string) => Promise<void>;
  playTrack: (id: string, context?: string) => Promise<void>;
  toggle: () => Promise<void>;
  next: (auto?: boolean) => Promise<void>;
  prev: () => Promise<void>;
  seek: (t: number) => void;
  setShuffle: (b: boolean) => void;
  cycleRepeat: () => void;
  createPlaylist: (name: string) => string;
  deletePlaylist: (id: string) => void;
  addToPlaylist: (pid: string, tid: string) => void;
  removeFromPlaylist: (pid: string, tid: string) => void;
  renamePlaylist: (pid: string, name: string) => void;
  moveInPlaylist: (pid: string, tid: string, by: -1 | 1) => void;
  queueIds: () => string[];
  /** Rebuild the visible library from the imported list and the Demo tracks setting. */
  refreshLibrary: () => void;
}

let importedCache: TrackMeta[] = [];

const persist = (s: PlayerState) => saveJSON(KEY, { playlists: s.playlists, shuffle: s.shuffle, repeat: s.repeat, lastTrack: s.currentId });

export const usePlayer = create<PlayerState>()((set, get) => ({
  ...saved,
  tracks: demoTracks(),
  loaded: false,
  currentId: saved.lastTrack || '',
  context: '',
  playing: false,
  time: 0,
  duration: 0,

  init: async () => {
    if (get().loaded) return;
    const imported = await loadImported();
    importedCache = imported;
    set({ tracks: composeLibrary(demoTracks(), imported, useSystem.getState().settings.demoTracks), loaded: true });
    useSystem.subscribe(() => get().refreshLibrary());
    const e = engine();
    e.el.addEventListener('timeupdate', () => set({ time: e.el.currentTime, duration: isFinite(e.el.duration) ? e.el.duration : get().duration }));
    e.subscribe(() => set({ playing: e.playing, duration: isFinite(e.el.duration) && e.el.duration > 0 ? e.el.duration : get().duration }));
    e.el.addEventListener('ended', () => void get().next(true));
    if (!get().tracks.some((t) => t.id === get().currentId)) set({ currentId: get().tracks[0]?.id ?? '' });
  },

  importFiles: async (files) => {
    let n = 0;
    for (const f of Array.from(files)) {
      const meta = await importAudioFile(f);
      if (meta) {
        importedCache = [...importedCache, meta];
        n++;
      }
    }
    get().refreshLibrary();
    const sys = useSystem.getState();
    if (n) sys.notify('Import complete', `${n} track${n > 1 ? 's' : ''} added to your library.`, 'success');
    else sys.notify('Nothing imported', 'Choose audio files such as MP3, WAV, OGG or M4A.', 'warn');
    return n;
  },

  removeTrack: async (id) => {
    const t = get().tracks.find((x) => x.id === id);
    if (!t || t.source === 'demo') return;
    if (get().currentId === id) {
      engine().pause();
      set({ playing: false, currentId: get().tracks[0]?.id ?? '' });
    }
    await deleteImported(id);
    importedCache = importedCache.filter((x) => x.id !== id);
    get().refreshLibrary();
    set((s) => ({
      playlists: s.playlists.map((p) => ({ ...p, trackIds: p.trackIds.filter((x) => x !== id) })),
    }));
    persist(get());
  },

  playTrack: async (id, context) => {
    const track = get().tracks.find((t) => t.id === id);
    if (!track) return;
    const url = await resolveTrackUrl(track);
    if (!url) {
      useSystem.getState().notify('Playback error', `“${track.title}” could not be loaded.`, 'warn');
      return;
    }
    set({ currentId: id, context: context ?? get().context, time: 0, duration: track.duration });
    const e = engine();
    e.load(url);
    const ok = await e.play();
    if (!ok) useSystem.getState().notify('Playback blocked', 'Press play to start audio.', 'warn');
    persist(get());
  },

  toggle: async () => {
    const e = engine();
    if (!get().currentId) return;
    if (!e.el.src) return get().playTrack(get().currentId);
    if (e.playing) e.pause();
    else await e.play();
  },

  refreshLibrary: () => {
    if (!get().loaded) return;
    const tracks = composeLibrary(demoTracks(), importedCache, useSystem.getState().settings.demoTracks);
    const same = tracks.length === get().tracks.length && tracks.every((t, i) => t.id === get().tracks[i].id);
    if (same) return;
    const cur = tracks.some((t) => t.id === get().currentId) ? get().currentId : tracks[0]?.id ?? '';
    set({ tracks, currentId: cur });
  },

  queueIds: () => {
    const { context, playlists, tracks } = get();
    const pl = playlists.find((p) => p.id === context);
    const ids = pl ? pl.trackIds : tracks.map((t) => t.id);
    return ids.filter((id) => tracks.some((t) => t.id === id));
  },

  next: async (auto) => {
    const { currentId, repeat, shuffle } = get();
    const q = get().queueIds();
    if (q.length === 0) return;
    if (auto && useSleep.getState().mode.kind === 'track') {
      useSleep.getState().set('off');
      engine().pause();
      engine().seek(0);
      set({ playing: false, time: 0 });
      return;
    }
    if (auto && repeat === 'one') return get().playTrack(currentId);
    let idx = q.indexOf(currentId);
    if (shuffle && q.length > 1) {
      let n = idx;
      while (n === idx) n = Math.floor(Math.random() * q.length);
      idx = n;
    } else {
      idx += 1;
      if (idx >= q.length) {
        if (auto && repeat === 'off') {
          engine().pause();
          engine().seek(0);
          set({ playing: false, time: 0 });
          return;
        }
        idx = 0;
      }
    }
    return get().playTrack(q[idx]);
  },

  prev: async () => {
    const e = engine();
    const q = get().queueIds();
    if (e.el.currentTime > 3 || q.length === 0) return e.seek(0);
    const idx = q.indexOf(get().currentId);
    return get().playTrack(q[(idx - 1 + q.length) % q.length]);
  },

  seek: (t) => {
    engine().seek(t);
    set({ time: t });
  },

  setShuffle: (shuffle) => {
    set({ shuffle });
    persist(get());
  },
  cycleRepeat: () => {
    const order: Repeat[] = ['off', 'all', 'one'];
    set({ repeat: order[(order.indexOf(get().repeat) + 1) % 3] });
    persist(get());
  },

  createPlaylist: (name) => {
    const id = uid('pl');
    set((s) => ({ playlists: [...s.playlists, { id, name: name.trim() || 'Playlist', trackIds: [] }] }));
    persist(get());
    return id;
  },
  deletePlaylist: (id) => {
    set((s) => ({ playlists: s.playlists.filter((p) => p.id !== id), context: s.context === id ? '' : s.context }));
    persist(get());
  },
  addToPlaylist: (pid, tid) => {
    set((s) => ({ playlists: s.playlists.map((p) => (p.id === pid && !p.trackIds.includes(tid) ? { ...p, trackIds: [...p.trackIds, tid] } : p)) }));
    persist(get());
  },
  renamePlaylist: (pid, name) => {
    set((s) => ({ playlists: s.playlists.map((p) => (p.id === pid ? { ...p, name: cleanPlaylistName(name) } : p)) }));
    persist(get());
  },
  moveInPlaylist: (pid, tid, by) => {
    set((s) => ({ playlists: s.playlists.map((p) => { if (p.id !== pid) return p; const i = p.trackIds.indexOf(tid); return { ...p, trackIds: moveItem(p.trackIds, i, i + by) }; }) }));
    persist(get());
  },
  removeFromPlaylist: (pid, tid) => {
    set((s) => ({ playlists: s.playlists.map((p) => (p.id === pid ? { ...p, trackIds: p.trackIds.filter((x) => x !== tid) } : p)) }));
    persist(get());
  },
}));
