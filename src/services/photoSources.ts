// Image sources shared by Art Puzzles and Photo Studio: the Miku collection plus the user's imported images.
import { useEffect, useState } from 'react';
import { MIKU_PHOTOS } from './art';
import { listImages } from './images';

export interface PhotoSource {
  id: string;
  title: string;
  url: string;
  thumb: string;
  mine: boolean;
  /** Gallery wallpaper reference for user images (img:<id>). */
  imageId?: string;
}

/** Tell every open picture picker that the image library changed (e.g. a photo-booth shot was saved). */
export const IMAGES_CHANGED = 'miku:images-changed';
export const announceImagesChanged = () => window.dispatchEvent(new Event(IMAGES_CHANGED));

export function usePhotoSources(): PhotoSource[] {
  const [mine, setMine] = useState<PhotoSource[]>([]);
  const [rev, setRev] = useState(0);
  useEffect(() => {
    const on = () => setRev((r) => r + 1);
    window.addEventListener(IMAGES_CHANGED, on);
    return () => window.removeEventListener(IMAGES_CHANGED, on);
  }, []);
  useEffect(() => {
    let dead = false;
    const urls: string[] = [];
    void listImages().then((all) => {
      if (dead) return;
      setMine(all.map((im) => {
        const url = URL.createObjectURL(im.blob);
        urls.push(url);
        return { id: im.id, title: im.name, url, thumb: url, mine: true, imageId: im.id };
      }));
    });
    return () => {
      dead = true;
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [rev]);
  return [...MIKU_PHOTOS.map((p) => ({ id: p.id, title: p.title, url: p.url, thumb: p.thumb ?? p.url, mine: false })), ...mine];
}

/** Load an image element (same-origin or blob URLs only — canvas stays untainted). */
export function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => reject(new Error('Could not load image'));
    im.src = url;
  });
}

/** Centre-crop to a square and return a JPEG data URL (so CSS sprite sheets never distort non-square art). */
export async function squareCrop(url: string, size = 720): Promise<string> {
  const im = await loadImage(url);
  const s = Math.min(im.naturalWidth, im.naturalHeight);
  const c = document.createElement('canvas');
  c.width = c.height = size;
  c.getContext('2d')!.drawImage(im, (im.naturalWidth - s) / 2, (im.naturalHeight - s) / 2, s, s, 0, 0, size, size);
  return c.toDataURL('image/jpeg', 0.92);
}
