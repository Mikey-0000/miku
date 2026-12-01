import { create } from './createStore';
import * as V from '@/services/vfs';
import { createInitialFs } from '@/data/initialFs';
import { idbGet, idbSet, idbDelete } from '@/services/idb';
import { debounce } from '@/services/storage';
import { DISCOVERIES } from '@/data/catalog';
import { useSystem } from './systemStore';

interface FsState {
  root: V.FsDir;
  ready: boolean;
  hydrate: () => Promise<void>;
  /** Run a pure vfs operation, persist, and surface errors as notifications. */
  apply: (fn: (root: V.FsDir) => V.FsDir) => boolean;
  mkdir: (path: string) => boolean;
  write: (path: string, content: string, ref?: V.FsFile['ref']) => boolean;
  /** Delete: first delete moves to /Trash, deleting from /Trash is permanent. */
  remove: (path: string) => boolean;
  rename: (from: string, to: string) => boolean;
  /** Move into another folder (drag and drop). Returns the new path or null on error. */
  move: (from: string, toDir: string) => string | null;
  /** Put a trashed item back where it came from. Returns the restored path or null. */
  restore: (path: string) => string | null;
  emptyTrash: () => void;
  read: (path: string) => string | null;
  reset: () => void;
}

const save = debounce((root: V.FsDir) => {
  void idbSet('kv', 'fs', root);
}, 350);

export const useFs = create<FsState>()((set, get) => ({
  root: createInitialFs(),
  ready: false,

  hydrate: async () => {
    const stored = await idbGet<V.FsDir>('kv', 'fs');
    if (stored && stored.type === 'dir') set({ root: stored, ready: true });
    else {
      const fresh = createInitialFs();
      set({ root: fresh, ready: true });
      void idbSet('kv', 'fs', fresh);
    }
  },

  apply: (fn) => {
    try {
      const next = fn(get().root);
      set({ root: next });
      save(next);
      return true;
    } catch (e) {
      useSystem.getState().notify('File error', e instanceof Error ? e.message : String(e), 'warn');
      return false;
    }
  },

  mkdir: (path) => get().apply((r) => V.mkdir(r, path)),
  write: (path, content, ref) => get().apply((r) => V.writeFile(r, path, content, Date.now(), ref)),

  remove: (path) => {
    if (path.startsWith('/Trash/')) {
      const node = V.getNode(get().root, path);
      if (node?.type === 'file' && node.ref) void idbDelete(node.ref.store, node.ref.key);
      return get().apply((r) => V.removeNode(r, path));
    }
    return get().apply((r) => V.trashNode(r, path));
  },

  move: (from, toDir) => {
    let to: string | null = null;
    get().apply((r) => {
      const m = V.moveNode(r, from, toDir);
      to = m.to;
      return m.root;
    });
    return to;
  },

  restore: (path) => {
    let to: string | null = null;
    get().apply((r) => {
      const m = V.restoreNode(r, path);
      to = m.to;
      return m.root;
    });
    return to;
  },

  rename: (from, to) => get().apply((r) => V.renameNode(r, from, to)),

  emptyTrash: () =>
    get().apply((r) => {
      let out = r;
      for (const e of V.list(out, '/Trash', true)) out = V.removeNode(out, e.path);
      return out;
    }),

  read: (path) => {
    const node = V.getNode(get().root, path);
    if (!node || node.type !== 'file') return null;
    const hit = DISCOVERIES.find((d) => d.path === path);
    if (hit) useSystem.getState().discover(hit.id);
    return node.content;
  },

  reset: () => {
    const fresh = createInitialFs();
    set({ root: fresh });
    save(fresh);
  },
}));
