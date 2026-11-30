import { create } from './createStore';
import { loadJSON, saveJSON } from '@/services/storage';
import { normaliseTag, type GalleryMeta } from '@/services/galleryLogic';

const KEY = 'miku-os:gallery:v1';

interface GalleryState extends GalleryMeta {
  toggleFav: (id: string) => void;
  addTag: (id: string, tag: string, base: string[]) => void;
  removeTag: (id: string, tag: string, base: string[]) => void;
}

const saved = loadJSON<GalleryMeta>(KEY, { favs: [], tags: {} });
const persist = (s: GalleryMeta) => saveJSON(KEY, { favs: s.favs, tags: s.tags } satisfies GalleryMeta);

export const useGallery = create<GalleryState>()((set, get) => ({
  favs: saved.favs,
  tags: saved.tags,
  toggleFav: (id) => {
    set((s) => ({ favs: s.favs.includes(id) ? s.favs.filter((x) => x !== id) : [...s.favs, id] }));
    persist(get());
  },
  // `base` = the item's built-in tags; user edits are stored as the full effective list.
  addTag: (id, raw, base) => {
    const tag = normaliseTag(raw);
    if (!tag) return;
    set((s) => {
      const cur = s.tags[id] ?? base;
      return cur.includes(tag) ? s : { tags: { ...s.tags, [id]: [...cur, tag] } };
    });
    persist(get());
  },
  removeTag: (id, tag, base) => {
    set((s) => ({ tags: { ...s.tags, [id]: (s.tags[id] ?? base).filter((t) => t !== tag) } }));
    persist(get());
  },
}));
