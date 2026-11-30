import { useCallback, useEffect, useRef, useState, type KeyboardEvent as RKeyboardEvent } from 'react';
import type { AppProps } from '../AppView';
import { ARTWORKS } from '@/services/art';
import { addImage, listImages, removeImage } from '@/services/images';
import { useSystem } from '@/store/systemStore';
import { Icon } from '@/components/Icon';
import { cls } from '@/services/util';
import type { StoredImage } from '@/components/desktop/Wallpaper';

interface Item {
  id: string;
  wall: string; // wallpaper reference
  title: string;
  url: string;
  mine: boolean;
}

export function Gallery(_: AppProps) {
  const [mine, setMine] = useState<Array<StoredImage & { url: string }>>([]);
  const [view, setView] = useState(-1);
  const wallpaper = useSystem((s) => s.settings.wallpaper);
  const fileRef = useRef<HTMLInputElement>(null);
  const viewer = useRef<HTMLDivElement>(null);
  const urls = useRef<string[]>([]);

  const refresh = useCallback(async () => {
    urls.current.forEach(URL.revokeObjectURL);
    const list = await listImages();
    const withUrls = list.map((r) => ({ ...r, url: URL.createObjectURL(r.blob) }));
    urls.current = withUrls.map((r) => r.url);
    setMine(withUrls);
  }, []);

  useEffect(() => {
    void refresh();
    return () => urls.current.forEach(URL.revokeObjectURL);
  }, [refresh]);

  const items: Item[] = [
    ...ARTWORKS.map((a) => ({ id: a.id, wall: `art:${a.id}`, title: a.title, url: a.url, mine: false })),
    ...mine.map((m) => ({ id: m.id, wall: `img:${m.id}`, title: m.name, url: m.url, mine: true })),
  ];

  const onFiles = async (files: FileList | null) => {
    if (!files) return;
    let n = 0;
    for (const f of Array.from(files)) if (await addImage(f)) n++;
    if (n) useSystem.getState().notify('Images imported', `${n} image${n > 1 ? 's' : ''} added to the Gallery.`, 'success');
    else useSystem.getState().notify('Nothing imported', 'Choose image files (PNG, JPG, WebP, GIF, SVG).', 'warn');
    await refresh();
  };

  const move = useCallback((d: number) => setView((v) => (v < 0 ? v : (v + d + items.length) % items.length)), [items.length]);

  useEffect(() => {
    if (view < 0) return;
    viewer.current?.focus();
  }, [view]);

  const onKey = (e: RKeyboardEvent) => {
    if (view < 0) return;
    if (e.key === 'Escape') { e.stopPropagation(); setView(-1); }
    else if (e.key === 'ArrowRight') move(1);
    else if (e.key === 'ArrowLeft') move(-1);
    else if (e.key === 'f' || e.key === 'F') void viewer.current?.requestFullscreen?.().catch(() => undefined);
  };

  const cur = view >= 0 ? items[view] : null;

  return (
    <div className="gl" onKeyDown={onKey}>
      <div className="gl-bar">
        <button className="btn small primary" onClick={() => fileRef.current?.click()}><Icon name="upload" size={12} /> Import images</button>
        <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { void onFiles(e.target.files); e.target.value = ''; }} data-testid="image-input" />
        <span className="dim">{items.length} images · generated artwork is original; imports stay on this device</span>
      </div>
      <div className="gl-grid">
        {items.map((it, i) => (
          <button key={it.id} className={cls('gl-thumb', wallpaper === it.wall && 'is-wall')} onClick={() => setView(i)} aria-label={`Open ${it.title}`}>
            <img src={it.url} alt={it.title} loading="lazy" draggable={false} />
            <span>{it.title}</span>
            {wallpaper === it.wall && <em>WALLPAPER</em>}
          </button>
        ))}
      </div>
      {cur && (
        <div className="gl-view" ref={viewer} tabIndex={-1} role="dialog" aria-label={`Preview: ${cur.title}`}>
          <img src={cur.url} alt={cur.title} />
          <div className="gl-hud">
            <button className="btn" onClick={() => move(-1)} aria-label="Previous image"><Icon name="left" size={16} /></button>
            <span>{cur.title} · {view + 1}/{items.length}</span>
            <button className="btn" onClick={() => move(1)} aria-label="Next image"><Icon name="right" size={16} /></button>
            <span className="grow" />
            <button className="btn primary" onClick={() => { useSystem.getState().setSetting('wallpaper', cur.wall); useSystem.getState().notify('Wallpaper set', cur.title, 'success'); }}>Set as wallpaper</button>
            <button className="btn" onClick={() => void viewer.current?.requestFullscreen?.().catch(() => undefined)}>Fullscreen</button>
            {cur.mine && <button className="btn danger" onClick={async () => { await removeImage(cur.id); if (wallpaper === cur.wall) useSystem.getState().setSetting('wallpaper', 'circuit'); setView(-1); await refresh(); }}>Delete</button>}
            <button className="btn" onClick={() => setView(-1)}>Close</button>
          </div>
        </div>
      )}
    </div>
  );
}
