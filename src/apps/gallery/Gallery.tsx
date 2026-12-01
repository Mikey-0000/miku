import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as RKeyboardEvent, type PointerEvent as RPointerEvent } from 'react';
import type { AppProps } from '../AppView';
import { ARTWORKS } from '@/services/art';
import { addImage, listImages, removeImage } from '@/services/images';
import { allTags, clampView, filterItems, zoomAt, MAX_ZOOM, type View } from '@/services/galleryLogic';
import { useSystem } from '@/store/systemStore';
import { useGallery } from '@/store/galleryStore';
import { usePlayer } from '@/store/playerStore';
import { spawnBurst } from '@/services/fx';
import { useAch } from '@/store/achStore';
import { useWindows } from '@/store/windowStore';
import { setWallpaperHere, wallpaperFor } from '@/services/desks';
import { Icon } from '@/components/Icon';
import { cls } from '@/services/util';
import type { StoredImage } from '@/components/desktop/Wallpaper';

interface Item {
  id: string;
  wall: string; // wallpaper reference
  title: string;
  url: string;
  mine: boolean;
  thumb: string;
  base: string[]; // built-in tags
  tags: string[]; // effective tags (built-in unless edited)
}

const HOME: View = { scale: 1, x: 0, y: 0 };
const SLIDE_SECS = [3, 5, 8, 12];

export function Gallery(_: AppProps) {
  const [mine, setMine] = useState<Array<StoredImage & { url: string }>>([]);
  const [viewId, setViewId] = useState('');
  const [favsOnly, setFavsOnly] = useState(false);
  const [tag, setTag] = useState('');
  const [query, setQuery] = useState('');
  const [zoom, setZoom] = useState<View>(HOME);
  const [slide, setSlide] = useState(false);
  const [slideSecs, setSlideSecs] = useState(5);
  const [newTag, setNewTag] = useState('');
  const settings = useSystem((s) => s.settings);
  const deskNow = useWindows((s) => s.desk);
  const wallpaper = wallpaperFor(settings, deskNow);
  const { favs, tags: userTags, toggleFav, addTag, removeTag } = useGallery();
  const player = usePlayer((p) => ({ playing: p.playing, currentId: p.currentId, tracks: p.tracks }));
  const fileRef = useRef<HTMLInputElement>(null);
  const viewer = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; vx: number; vy: number; moved: boolean } | null>(null);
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

  const items: Item[] = useMemo(
    () => [
      ...ARTWORKS.map((a) => ({ id: a.id, wall: `art:${a.id}`, title: a.title, url: a.url, thumb: a.thumb ?? a.url, mine: false, base: a.tags ?? [], tags: userTags[a.id] ?? a.tags ?? [] })),
      ...mine.map((m) => ({ id: m.id, wall: `img:${m.id}`, title: m.name, url: m.url, thumb: m.url, mine: true, base: [] as string[], tags: userTags[m.id] ?? [] })),
    ],
    [mine, userTags],
  );
  const shown = useMemo(() => filterItems(items, favs, { favsOnly, tag, query }), [items, favs, favsOnly, tag, query]);
  const tagList = useMemo(() => allTags(items), [items]);
  const viewIdx = shown.findIndex((i) => i.id === viewId);
  const cur = viewIdx >= 0 ? shown[viewIdx] : null;

  const onFiles = async (files: FileList | null) => {
    if (!files) return;
    let n = 0;
    for (const f of Array.from(files)) if (await addImage(f)) n++;
    if (n) useSystem.getState().notify('Images imported', `${n} image${n > 1 ? 's' : ''} added to the Gallery.`, 'success');
    else useSystem.getState().notify('Nothing imported', 'Choose image files (PNG, JPG, WebP, GIF, SVG).', 'warn');
    await refresh();
  };

  const move = useCallback(
    (d: number) => {
      if (!shown.length) return;
      const i = shown.findIndex((x) => x.id === viewId);
      setViewId(shown[(i + d + shown.length) % shown.length].id);
      setZoom(HOME);
    },
    [shown, viewId],
  );

  const open = (id: string) => {
    setViewId(id);
    setZoom(HOME);
    setSlide(false);
  };
  const close = useCallback(() => {
    setViewId('');
    setSlide(false);
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
  }, []);

  useEffect(() => {
    if (cur) viewer.current?.focus();
  }, [cur?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Slideshow timer.
  useEffect(() => {
    if (!slide || !cur) return;
    const t = setInterval(() => move(1), slideSecs * 1000);
    return () => clearInterval(t);
  }, [slide, slideSecs, cur, move]);

  const startSlideshow = () => {
    setSlide(true);
    useAch.getState().flag('slideshow');
    setZoom(HOME);
    // "with music": start the Player if nothing is playing.
    const st = usePlayer.getState();
    if (!st.playing) {
      const id = st.currentId || st.tracks[0]?.id;
      if (id) void st.playTrack(id);
    }
    void viewer.current?.requestFullscreen?.().catch(() => undefined);
  };

  const size = () => {
    const r = frame.current?.getBoundingClientRect();
    return { w: r?.width ?? 1, h: r?.height ?? 1, cx: (r?.left ?? 0) + (r?.width ?? 0) / 2, cy: (r?.top ?? 0) + (r?.height ?? 0) / 2 };
  };
  const zoomBy = (factor: number, clientX?: number, clientY?: number) => {
    const { w, h, cx, cy } = size();
    setZoom((z) => zoomAt(z, factor, (clientX ?? cx) - cx, (clientY ?? cy) - cy, w, h));
  };
  // React registers wheel listeners as passive, so attach a native non-passive one to allow preventDefault.
  const zoomRef = useRef(zoomBy);
  zoomRef.current = zoomBy;
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const h = (e: WheelEvent) => {
      e.preventDefault();
      zoomRef.current(e.deltaY < 0 ? 1.18 : 1 / 1.18, e.clientX, e.clientY);
    };
    el.addEventListener('wheel', h, { passive: false });
    return () => el.removeEventListener('wheel', h);
  }, [cur?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const onPointerDown = (e: RPointerEvent) => {
    drag.current = { x: e.clientX, y: e.clientY, vx: zoom.x, vy: zoom.y, moved: false };
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e: RPointerEvent) => {
    const d = drag.current;
    if (!d || zoom.scale <= 1) return;
    const { w, h } = size();
    d.moved = true;
    setZoom(clampView({ scale: zoom.scale, x: d.vx + e.clientX - d.x, y: d.vy + e.clientY - d.y }, w, h));
  };
  const onPointerUp = (e: RPointerEvent) => {
    const moved = drag.current?.moved;
    drag.current = null;
    if (!moved && zoom.scale <= 1) { spawnBurst(e.clientX, e.clientY, 8); useAch.getState().bump('sparkles'); }
  };

  const onKey = (e: RKeyboardEvent) => {
    if (!cur) return;
    if ((e.target as HTMLElement).tagName === 'INPUT') {
      if (e.key === 'Escape') (e.target as HTMLElement).blur();
      return;
    }
    if (e.key === 'Escape') { e.stopPropagation(); close(); }
    else if (e.key === 'ArrowRight') move(1);
    else if (e.key === 'ArrowLeft') move(-1);
    else if (e.key === '+' || e.key === '=') zoomBy(1.3);
    else if (e.key === '-') zoomBy(1 / 1.3);
    else if (e.key === '0') setZoom(HOME);
    else if (e.key === ' ') { e.preventDefault(); slide ? setSlide(false) : startSlideshow(); }
    else if (e.key === 'f' || e.key === 'F') void viewer.current?.requestFullscreen?.().catch(() => undefined);
    else if (e.key === 'h' || e.key === 'H') toggleFav(cur.id);
  };

  const track = player.tracks.find((t) => t.id === player.currentId);

  return (
    <div className="gl" onKeyDown={onKey}>
      <div className="gl-bar">
        <button className="btn small primary" onClick={() => fileRef.current?.click()}><Icon name="upload" size={12} /> Import images</button>
        <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { void onFiles(e.target.files); e.target.value = ''; }} data-testid="image-input" />
        <button className={cls('btn small', favsOnly && 'on')} aria-pressed={favsOnly} onClick={() => setFavsOnly(!favsOnly)} data-testid="fav-filter">★ Favourites ({favs.length})</button>
        <input className="input gl-search" placeholder="Search title or tag…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search images" />
        <span className="dim gl-count">{shown.length}/{items.length}</span>
      </div>
      <div className="gl-tags" role="toolbar" aria-label="Filter by tag">
        <button className={cls('tag-chip', !tag && 'on')} onClick={() => setTag('')}>all</button>
        {tagList.map(([t, n]) => (
          <button key={t} className={cls('tag-chip', tag === t && 'on')} onClick={() => setTag(tag === t ? '' : t)} data-tag={t}>#{t} <small>{n}</small></button>
        ))}
      </div>
      <div className="gl-grid">
        {shown.map((it) => (
          <button key={it.id} className={cls('gl-thumb', wallpaper === it.wall && 'is-wall')} onClick={() => open(it.id)} aria-label={`Open ${it.title}`} data-item={it.id}>
            <img src={it.thumb} alt={it.title} loading="lazy" decoding="async" draggable={false} />
            <span>{favs.includes(it.id) ? '★ ' : ''}{it.title}</span>
            {wallpaper === it.wall && <em>WALLPAPER</em>}
          </button>
        ))}
        {shown.length === 0 && <p className="dim" style={{ gridColumn: '1 / -1', padding: 16 }}>No images match. Clear the filter or add tags in the viewer.</p>}
      </div>
      {cur && (
        <div className="gl-view" ref={viewer} tabIndex={-1} role="dialog" aria-label={`Preview: ${cur.title}`} data-testid="gl-view">
          <div
            className={cls('gl-frame', zoom.scale > 1 && 'zoomed')}
            ref={frame}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onDoubleClick={(e) => (zoom.scale > 1 ? setZoom(HOME) : zoomBy(2.5, e.clientX, e.clientY))}
          >
            <img key={cur.id} className={cls(slide && 'fade-in')} src={cur.url} alt={cur.title} draggable={false} style={{ transform: `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.scale})` }} data-testid="gl-img" />
            {slide && track && <div className="gl-now" aria-live="polite">♪ {track.title}{player.playing ? '' : ' (paused)'}</div>}
          </div>
          <div className="gl-hud">
            <button className="btn" onClick={() => move(-1)} aria-label="Previous image"><Icon name="left" size={16} /></button>
            <span>{cur.title} · {viewIdx + 1}/{shown.length}</span>
            <button className="btn" onClick={() => move(1)} aria-label="Next image"><Icon name="right" size={16} /></button>
            <span className="gl-zoom">
              <button className="btn small" onClick={() => zoomBy(1 / 1.3)} aria-label="Zoom out">−</button>
              <span data-testid="gl-zoom">{Math.round(zoom.scale * 100)}%</span>
              <button className="btn small" onClick={() => zoomBy(1.3)} aria-label="Zoom in" disabled={zoom.scale >= MAX_ZOOM}>+</button>
              <button className="btn small" onClick={() => setZoom(HOME)} aria-label="Reset zoom">1:1</button>
            </span>
            <button className={cls('btn small', favs.includes(cur.id) && 'on')} onClick={() => toggleFav(cur.id)} aria-pressed={favs.includes(cur.id)} aria-label="Favourite" data-testid="fav-toggle">{favs.includes(cur.id) ? '★' : '☆'}</button>
            <span className="grow" />
            <button className={cls('btn', slide && 'on')} onClick={() => (slide ? setSlide(false) : startSlideshow())} aria-pressed={slide} data-testid="slideshow-toggle">{slide ? '■ Stop' : '▶ Slideshow + music'}</button>
            <select className="select" value={slideSecs} onChange={(e) => setSlideSecs(Number(e.target.value))} aria-label="Slideshow interval">
              {SLIDE_SECS.map((s) => <option key={s} value={s}>{s}s</option>)}
            </select>
          </div>
          <div className="gl-hud gl-hud2">
            <span className="gl-taglist">
              {cur.tags.map((t) => (
                <span className="tag-chip on" key={t}>#{t}<button aria-label={`Remove tag ${t}`} onClick={() => removeTag(cur.id, t, cur.base)}>×</button></span>
              ))}
              <input className="input gl-newtag" value={newTag} onChange={(e) => setNewTag(e.target.value)} placeholder="+ tag" aria-label="Add tag" data-testid="tag-input" onKeyDown={(e) => { if (e.key === 'Enter') { addTag(cur.id, newTag, cur.base); setNewTag(''); } }} />
            </span>
            <span className="grow" />
            <button className="btn primary" onClick={() => { setWallpaperHere(cur.wall); useSystem.getState().notify('Wallpaper set', cur.title, 'success'); }}>Set as wallpaper</button>
            <button className="btn" onClick={() => void viewer.current?.requestFullscreen?.().catch(() => undefined)}>Fullscreen</button>
            {cur.mine && <button className="btn danger" onClick={async () => { await removeImage(cur.id); if (wallpaper === cur.wall) setWallpaperHere('circuit'); close(); await refresh(); }}>Delete</button>}
            <button className="btn" onClick={close}>Close</button>
          </div>
        </div>
      )}
    </div>
  );
}
