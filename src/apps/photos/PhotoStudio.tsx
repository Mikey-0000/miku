import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent, type KeyboardEvent as RKeyboardEvent } from 'react';
import type { AppProps } from '../AppView';
import { usePhotoSources, loadImage } from '@/services/photoSources';
import { ASPECTS, FULL, NEUTRAL, NO_TRANSFORM, PRESETS, STICKERS, cropForAspect, filterCss, hitSticker, isNeutral, outputSize, resizeRect, rotateRight, rotatedSize, withPreset, type Filters, type Handle, type Rect, type Sticker, type Transform } from '@/services/photoLogic';
import { canFilter, renderEdit, renderFull, toBlob, transformed } from '@/services/photoRender';
import { addImage } from '@/services/images';
import { setWallpaperHere } from '@/services/desks';
import { useSystem } from '@/store/systemStore';
import { useAch } from '@/store/achStore';
import { playSfx } from '@/services/sfx';
import { cls, uid } from '@/services/util';

type Tab = 'open' | 'crop' | 'adjust' | 'filters' | 'stickers';
const TABS: Array<[Tab, string]> = [['open', 'Open'], ['crop', 'Crop'], ['adjust', 'Adjust'], ['filters', 'Filters'], ['stickers', 'Stickers']];
const SLIDERS: Array<[keyof Filters, string, number, number, number]> = [
  ['brightness', 'Brightness', 50, 150, 1],
  ['contrast', 'Contrast', 50, 150, 1],
  ['saturate', 'Saturation', 0, 200, 1],
  ['hue', 'Hue', -180, 180, 1],
  ['sepia', 'Sepia', 0, 100, 1],
  ['gray', 'Grayscale', 0, 100, 1],
  ['invert', 'Invert', 0, 100, 1],
  ['blur', 'Blur', 0, 10, 0.1],
];
const PREVIEW_MAX = 900;

export function PhotoStudio(_: AppProps) {
  const sources = usePhotoSources();
  const notify = useSystem((s) => s.notify);
  const [tab, setTab] = useState<Tab>('filters');
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [name, setName] = useState('miku-05');
  const [tf, setTf] = useState<Transform>(NO_TRANSFORM);
  const [crop, setCrop] = useState<Rect>(FULL);
  const [aspect, setAspect] = useState('free');
  const [filters, setFilters] = useState<Filters>(NEUTRAL);
  const [preset, setPreset] = useState('original');
  const [stickers, setStickers] = useState<Sticker[]>([]);
  const [selId, setSelId] = useState('');
  const [text, setText] = useState('');
  const [box, setBox] = useState({ w: 520, h: 420 });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const filterOk = useMemo(() => canFilter(), []);

  const canvas = useRef<HTMLCanvasElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const rootEl = useRef<HTMLDivElement>(null);
  const urls = useRef<string[]>([]);

  const tc = useMemo(() => (img ? transformed(img, tf) : null), [img, tf]);
  const aspectVal = ASPECTS.find((a) => a.id === aspect)?.aspect ?? null;
  const out = tc ? outputSize(tc.width, tc.height, crop) : { w: 0, h: 0 };
  const cropping = tab === 'crop';
  // Canvas aspect depends on the tab: whole image while cropping, cropped region otherwise.
  const shownAspect = tc ? (cropping ? tc.width / tc.height : out.w / out.h) : 1;

  const load = useCallback(async (url: string, label: string) => {
    setErr('');
    try {
      const im = await loadImage(url);
      setImg(im);
      setName(label);
      setTf(NO_TRANSFORM);
      setCrop(FULL);
      setAspect('free');
      setFilters(NEUTRAL);
      setPreset('original');
      setStickers([]);
      setSelId('');
    } catch {
      setErr('That file could not be opened as an image.');
    }
  }, []);

  useEffect(() => {
    const first = sources.find((s) => s.id === 'miku-05');
    if (!img && first) void load(first.url, first.title);
  }, [sources, img, load]);
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);

  // Fit the stage to the available area.
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth - 16, h: el.clientHeight - 16 }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const fit = useMemo(() => {
    const w = Math.max(80, Math.min(box.w, box.h * shownAspect));
    return { w: Math.round(w), h: Math.round(w / shownAspect) };
  }, [box, shownAspect]);

  // Render
  useEffect(() => {
    const c = canvas.current;
    if (!c || !tc) return;
    if (cropping) {
      const k = Math.min(1, PREVIEW_MAX / Math.max(tc.width, tc.height));
      renderFull(c, tc, filters, Math.round(tc.width * k), Math.round(tc.height * k), filterOk);
    } else {
      const k = Math.min(1, PREVIEW_MAX / Math.max(out.w, out.h));
      renderEdit(c, tc, crop, filters, stickers, Math.max(1, Math.round(out.w * k)), Math.max(1, Math.round(out.h * k)), selId, filterOk);
    }
  }, [tc, crop, filters, stickers, selId, cropping, out.w, out.h, filterOk]);

  const reset = () => {
    setTf(NO_TRANSFORM);
    setCrop(FULL);
    setAspect('free');
    setFilters(NEUTRAL);
    setPreset('original');
    setStickers([]);
    setSelId('');
  };

  // ── crop interaction
  const drag = useRef<null | { handle: Handle; x: number; y: number; start: Rect }>(null);
  const startCrop = (e: RPointerEvent, handle: Handle) => {
    e.preventDefault();
    e.stopPropagation();
    drag.current = { handle, x: e.clientX, y: e.clientY, start: crop };
    const move = (ev: PointerEvent) => {
      const d = drag.current;
      if (!d || !tc) return;
      setCrop(resizeRect(d.start, d.handle, (ev.clientX - d.x) / fit.w, (ev.clientY - d.y) / fit.h, aspectVal, tc.width, tc.height));
    };
    const up = () => {
      drag.current = null;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };
  const pickAspect = (id: string) => {
    setAspect(id);
    if (tc) setCrop(cropForAspect(tc.width, tc.height, ASPECTS.find((a) => a.id === id)?.aspect ?? null));
  };
  const rotate = () => {
    const rot = rotateRight(tf.rot);
    const next = { ...tf, rot };
    setTf(next);
    setCrop(FULL);
    setAspect('free');
  };

  // ── sticker interaction
  const norm = (e: RPointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  };
  const stickerDown = (e: RPointerEvent) => {
    if (cropping || !tc) return;
    const p = norm(e);
    const hit = hitSticker(stickers, p.x, p.y, out.w, out.h);
    setSelId(hit?.id ?? '');
    if (!hit) return;
    e.preventDefault();
    const off = { x: hit.x - p.x, y: hit.y - p.y };
    const move = (ev: PointerEvent) => {
      const r = canvas.current!.getBoundingClientRect();
      const nx = Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width + off.x));
      const ny = Math.min(1, Math.max(0, (ev.clientY - r.top) / r.height + off.y));
      setStickers((ss) => ss.map((s) => (s.id === hit.id ? { ...s, x: nx, y: ny } : s)));
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };
  const addSticker = (glyph: string) => {
    if (!glyph.trim()) return;
    const s: Sticker = { id: uid('st'), glyph: glyph.trim().slice(0, 12), x: 0.5, y: 0.5, size: glyph.length > 2 ? 0.14 : 0.22, rot: 0 };
    setStickers((ss) => [...ss, s]);
    setSelId(s.id);
    playSfx('click');
  };
  const sel = stickers.find((s) => s.id === selId);
  const patchSel = (p: Partial<Sticker>) => setStickers((ss) => ss.map((s) => (s.id === selId ? { ...s, ...p } : s)));
  const delSel = () => {
    setStickers((ss) => ss.filter((s) => s.id !== selId));
    setSelId('');
  };

  // ── export
  const finalBlob = async (type = 'image/png'): Promise<Blob | null> => {
    if (!tc) return null;
    const c = document.createElement('canvas');
    renderEdit(c, tc, crop, filters, stickers, out.w, out.h, undefined, filterOk);
    return toBlob(c, type);
  };
  const outName = `${name.replace(/\.[^.]+$/, '')}-edit`;
  const saveToGallery = async (andWallpaper: boolean) => {
    setBusy(true);
    try {
      const blob = await finalBlob();
      if (!blob) throw new Error('Could not render the image');
      const rec = await addImage(new File([blob], `${outName}.png`, { type: 'image/png' }));
      if (!rec) throw new Error('Could not save the image');
      useAch.getState().bump('edits');
      if (andWallpaper) {
        setWallpaperHere(`img:${rec.id}`);
        notify('Wallpaper set', `“${outName}” is now your wallpaper.`, 'success');
      } else notify('Saved to Gallery', `“${outName}.png” (${out.w}×${out.h}) is in your Gallery.`, 'success');
      playSfx('unlock');
    } catch (e) {
      notify('Photo Studio', e instanceof Error ? e.message : 'Export failed', 'warn');
    } finally {
      setBusy(false);
    }
  };
  const download = async () => {
    const blob = await finalBlob();
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${outName}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    useAch.getState().bump('edits');
  };

  const openFile = (f: File | undefined | null) => {
    if (!f || !f.type.startsWith('image/')) return;
    const u = URL.createObjectURL(f);
    urls.current.push(u);
    void load(u, f.name);
    setTab('filters');
  };

  const onKey = (e: RKeyboardEvent) => {
    if ((e.target as HTMLElement).tagName === 'INPUT') return;
    if ((e.key === 'Delete' || e.key === 'Backspace') && selId) {
      e.preventDefault();
      delSel();
    }
  };

  const crop4 = [
    ['nw', crop.x, crop.y],
    ['ne', crop.x + crop.w, crop.y],
    ['sw', crop.x, crop.y + crop.h],
    ['se', crop.x + crop.w, crop.y + crop.h],
  ] as const;

  return (
    <div
      className="ps"
      ref={rootEl}
      data-testid="photo-studio"
      onKeyDown={onKey}
      onDragOver={(e) => e.dataTransfer.types.includes('Files') && e.preventDefault()}
      onDrop={(e) => {
        if (e.dataTransfer.files.length) {
          e.preventDefault();
          e.stopPropagation();
          openFile(e.dataTransfer.files[0]);
        }
      }}
    >
      <div className="ps-view">
        <div className="ps-wrap" ref={wrap}>
          <div className="ps-stage" style={{ width: fit.w, height: fit.h }}>
            <canvas
              ref={canvas}
              className="ps-canvas"
              data-testid="ps-canvas"
              data-filter={filterCss(filters)}
              data-stickers={stickers.length}
              onPointerDown={stickerDown}
              role="img"
              aria-label={`Preview of ${name}`}
              style={{ cursor: cropping ? 'default' : 'crosshair' }}
            />
            {cropping && tc && (
              <div className="ps-crop" data-testid="ps-crop">
                <div className="ps-dim" style={{ left: 0, top: 0, width: '100%', height: `${crop.y * 100}%` }} />
                <div className="ps-dim" style={{ left: 0, top: `${(crop.y + crop.h) * 100}%`, width: '100%', bottom: 0 }} />
                <div className="ps-dim" style={{ left: 0, top: `${crop.y * 100}%`, width: `${crop.x * 100}%`, height: `${crop.h * 100}%` }} />
                <div className="ps-dim" style={{ left: `${(crop.x + crop.w) * 100}%`, top: `${crop.y * 100}%`, right: 0, height: `${crop.h * 100}%` }} />
                <div className="ps-box" style={{ left: `${crop.x * 100}%`, top: `${crop.y * 100}%`, width: `${crop.w * 100}%`, height: `${crop.h * 100}%` }} onPointerDown={(e) => startCrop(e, 'move')} data-testid="ps-cropbox" />
                {crop4.map(([h, x, y]) => (
                  <div key={h} className={`ps-h ${h}`} style={{ left: `${x * 100}%`, top: `${y * 100}%` }} onPointerDown={(e) => startCrop(e, h)} data-handle={h} />
                ))}
              </div>
            )}
          </div>
        </div>
        <div className="ps-status" role="status">
          <span data-testid="ps-size">{out.w} × {out.h} px</span>
          <span className="dim">{name}</span>
          {!filterOk && <span className="warn">Filters need a newer browser — they will not be applied to exports here.</span>}
          {err && <span role="alert" className="warn">{err}</span>}
        </div>
      </div>

      <aside className="ps-panel">
        <nav className="ps-tabs" role="tablist" aria-label="Tools">
          {TABS.map(([id, label]) => (
            <button key={id} role="tab" aria-selected={tab === id} className={cls('st-tab', tab === id && 'on')} onClick={() => setTab(id)} data-tab={id}>{label}</button>
          ))}
        </nav>
        <div className="ps-tool" role="tabpanel">
          {tab === 'open' && (
            <>
              <label className="btn small ps-file">Open an image…
                <input type="file" accept="image/*" hidden onChange={(e) => { openFile(e.target.files?.[0]); e.target.value = ''; }} data-testid="ps-file" />
              </label>
              <p className="dim ps-help">…or drop an image file onto the window.</p>
              <div className="pz-pics" role="listbox" aria-label="Pictures">
                {sources.map((s) => (
                  <button key={s.id} role="option" aria-selected={name === s.title} className={cls('pz-pic', name === s.title && 'on')} onClick={() => { void load(s.url, s.title); setTab('filters'); }} title={s.title} data-src={s.id}>
                    <img src={s.thumb} alt={s.title} loading="lazy" decoding="async" draggable={false} />
                  </button>
                ))}
              </div>
            </>
          )}
          {tab === 'crop' && (
            <>
              <div className="st-row" role="group" aria-label="Aspect ratio">
                {ASPECTS.map((a) => (
                  <button key={a.id} className={cls('btn small', aspect === a.id && 'on')} aria-pressed={aspect === a.id} onClick={() => pickAspect(a.id)} data-aspect={a.id}>{a.label}</button>
                ))}
              </div>
              <div className="st-row">
                <button className="btn small" onClick={rotate} data-testid="ps-rotate">Rotate 90°</button>
                <button className={cls('btn small', tf.flipH && 'on')} aria-pressed={tf.flipH} onClick={() => setTf({ ...tf, flipH: !tf.flipH })}>Flip ↔</button>
                <button className={cls('btn small', tf.flipV && 'on')} aria-pressed={tf.flipV} onClick={() => setTf({ ...tf, flipV: !tf.flipV })}>Flip ↕</button>
                <button className="btn small" onClick={() => { setCrop(FULL); setAspect('free'); }}>Reset crop</button>
              </div>
              <p className="dim ps-help">Drag the box to move it and the corners to resize. Output: {out.w} × {out.h} px{tc ? ` (from ${rotatedSize(tc.width, tc.height, 0).w} × ${tc.height})` : ''}.</p>
            </>
          )}
          {tab === 'adjust' && (
            <>
              {SLIDERS.map(([k, label, min, max, step]) => (
                <label key={k} className="st-slider">{label}
                  <input type="range" min={min} max={max} step={step} value={filters[k]} onChange={(e) => { setFilters({ ...filters, [k]: Number(e.target.value) }); setPreset(''); }} aria-label={label} data-adjust={k} />
                  <span>{filters[k]}</span>
                </label>
              ))}
              <button className="btn small" onClick={() => { setFilters(NEUTRAL); setPreset('original'); }}>Reset adjustments</button>
            </>
          )}
          {tab === 'filters' && (
            <div className="ps-presets" role="group" aria-label="Filter presets">
              {PRESETS.map((p) => (
                <button key={p.id} className={cls('ps-preset', preset === p.id && 'on')} aria-pressed={preset === p.id} onClick={() => { setFilters(withPreset(p.id)); setPreset(p.id); }} data-preset={p.id}>
                  {img && <span className="ps-pv" style={{ backgroundImage: `url(${img.src})`, filter: filterCss(withPreset(p.id), 0.1) }} />}
                  {p.label}
                </button>
              ))}
            </div>
          )}
          {tab === 'stickers' && (
            <>
              <div className="ps-stickers" role="group" aria-label="Add a sticker">
                {STICKERS.map((g) => (
                  <button key={g} className="ps-sticker" onClick={() => addSticker(g)} aria-label={`Add sticker ${g}`} data-sticker={g}>{g}</button>
                ))}
              </div>
              <form className="st-row" onSubmit={(e) => { e.preventDefault(); addSticker(text); setText(''); }}>
                <input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Custom text…" maxLength={12} aria-label="Custom sticker text" data-testid="ps-text" />
                <button className="btn small" type="submit" disabled={!text.trim()}>Add</button>
              </form>
              {sel ? (
                <div className="ps-sel" data-testid="ps-sel">
                  <label className="st-slider">Size<input type="range" min={0.04} max={0.7} step={0.01} value={sel.size} onChange={(e) => patchSel({ size: Number(e.target.value) })} aria-label="Sticker size" /></label>
                  <label className="st-slider">Rotate<input type="range" min={-180} max={180} step={1} value={sel.rot} onChange={(e) => patchSel({ rot: Number(e.target.value) })} aria-label="Sticker rotation" /></label>
                  <button className="btn small danger" onClick={delSel} data-testid="ps-del">Delete sticker</button>
                </div>
              ) : (
                <p className="dim ps-help">{stickers.length ? 'Click a sticker on the picture to select it; drag to move.' : 'Pick a sticker to add it, then drag it into place.'}</p>
              )}
            </>
          )}
        </div>
        <div className="ps-actions">
          <button className="btn primary" onClick={() => void saveToGallery(true)} disabled={busy || !img} data-testid="ps-wallpaper">Set as wallpaper</button>
          <button className="btn" onClick={() => void saveToGallery(false)} disabled={busy || !img} data-testid="ps-save">Save to Gallery</button>
          <button className="btn" onClick={() => void download()} disabled={!img} data-testid="ps-download">Download PNG</button>
          <button className="btn small" onClick={reset} disabled={!img || (isNeutral(filters) && !stickers.length && crop === FULL && tf === NO_TRANSFORM)}>Revert all</button>
        </div>
      </aside>
    </div>
  );
}
