// User-imported images (Gallery / wallpapers), stored as Blobs in IndexedDB.
import { idbAll, idbDelete, idbSet } from './idb';
import { uid } from './util';
import type { StoredImage } from '@/components/desktop/Wallpaper';

export async function listImages(): Promise<StoredImage[]> {
  const all = await idbAll<StoredImage>('images');
  return all.map((e) => e.value).sort((a, b) => a.added - b.added);
}

export async function addImage(file: File): Promise<StoredImage | null> {
  if (!file.type.startsWith('image/')) return null;
  const rec: StoredImage = { id: uid('img'), name: file.name, blob: file, added: Date.now() };
  await idbSet('images', rec.id, rec);
  return rec;
}

export async function removeImage(id: string): Promise<void> {
  await idbDelete('images', id);
}
