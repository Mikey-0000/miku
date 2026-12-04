import { useEffect, useRef, useState, type MouseEvent as RMouseEvent } from 'react';
import type { AppProps } from '../AppView';
import { announceImagesChanged, loadImage, usePhotoSources } from '@/services/photoSources';
import { FRAMES, RARITIES, STICKERS, newCard, placeSticker, removeSticker, safeFileName, sanitizeCard, type CardSpec, type Rarity } from '@/services/cardLogic';
import { COUNTDOWN, boothName, camError, captureSize } from '@/services/boothLogic';
import { addImage } from '@/services/images';
import { canvasBlob, renderCard } from '@/services/cardRender';
import { useSystem } from '@/store/systemStore';
import { useAch } from '@/store/achStore';
import { cls } from '@/services/util';

export function CardMaker(_: AppProps) {
  const sources = usePhotoSources();
  const [spec, setSpec] = useState<CardSpec>(() => newCard('miku-05'));
  const [glyph, setGlyph] = useState<string | null>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  // ── photo booth ──
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [cam, setCam] = useState<'off' | 'starting' | 'live'>('off');
  const [camMsg, setCamMsg] = useState('');
  const [count, setCount] = useState(0);
  const stopCam = () => { stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null; setCam('off'); setCount(0); };
  useEffect(() => stopCam, []); // eslint-disable-line react-hooks/exhaustive-deps
  const openCam = async () => {
    setCamMsg('');
    if (!navigator.mediaDevices?.getUserMedia) return setCamMsg(camError(undefined, false).text);
    setCam('starting');
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      stream.current = s;
      setCam('live');
      requestAnimationFrame(() => { if (video.current) { video.current.srcObject = s; void video.current.play().catch(() => undefined); } });
    } catch (e) {
      setCam('off');
      setCamMsg(camError((e as { name?: string }).name, true).text);
    }
  };
  const snap = async () => {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    for (let n = COUNTDOWN; n > 0; n--) { setCount(n); await new Promise((r) => setTimeout(r, 800)); }
    setCount(0);
    const { w, h } = captureSize(v.videoWidth, v.videoHeight);
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.translate(w, 0); ctx.scale(-1, 1); // selfie: mirror
    ctx.drawImage(v, 0, 0, w, h);
    const blob = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/jpeg', 0.92));
    if (!blob) return setCamMsg('Could not save the photo.');
    const rec = await addImage(new File([blob], boothName(new Date()), { type: 'image/jpeg' }));
    if (!rec) return setCamMsg('Could not save the photo.');
    announceImagesChanged();
    set({ src: rec.id, zoom: 1, panX: 0, panY: 0 });
    setCamMsg('Saved to your images and used on the card.');
    useSystem.getState().notify('Photo saved', 'Added to your Gallery images — add stickers and export your card.', 'success');
  };

  const set = (p: Partial<CardSpec>) => setSpec((s) => sanitizeCard({ ...s, ...p }));
  const src = sources.find((s) => s.id === spec.src) ?? sources[0];

  useEffect(() => {
    let dead = false;
    if (src) void loadImage(src.url).then((i) => !dead && setImg(i)).catch(() => !dead && setImg(null));
    return () => { dead = true; };
  }, [src?.url]);

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const css = getComputedStyle(document.documentElement);
    const v = (n: string, d: string) => css.getPropertyValue(n).trim() || d;
    renderCard(c, img, spec, { accent: v('--accent', '#39c5bb'), accent2: v('--accent2', '#f58db2'), bg: v('--bg', '#0c1a20'), fg: v('--fg', '#e8f6f6') });
  }, [img, spec]);

  const place = (e: RMouseEvent<HTMLCanvasElement>) => {
    if (!glyph) return;
    const r = e.currentTarget.getBoundingClientRect();
    set({ stickers: placeSticker(spec.stickers, glyph, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height) });
  };
  const exportPng = async () => {
    const c = canvas.current;
    const blob = c && (await canvasBlob(c));
    if (!blob) return useSystem.getState().notify('Could not export', 'The browser refused to make a PNG.', 'warn');
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: safeFileName(spec.title, spec.frame) });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    useAch.getState().bump('cards');
    useSystem.getState().notify('Card exported', `${a.download} · ${(blob.size / 1024).toFixed(0)} KB PNG`, 'success');
  };

  return (
    <div className="cm" data-testid="cardmaker">
      <section className="cm-controls">
        <div className="st-row" role="radiogroup" aria-label="Frame">
          {FRAMES.map((f) => <button key={f.id} role="radio" aria-checked={spec.frame === f.id} className={cls('btn small', spec.frame === f.id && 'on')} onClick={() => set({ frame: f.id })} data-frame={f.id}>{f.name}</button>)}
        </div>
        <label className="st-slider">Title<input value={spec.title} maxLength={28} onChange={(e) => set({ title: e.target.value })} aria-label="Card title" data-testid="cm-title" /></label>
        <label className="st-slider">Subtitle<input value={spec.subtitle} maxLength={40} onChange={(e) => set({ subtitle: e.target.value })} aria-label="Card subtitle" data-testid="cm-sub" /></label>
        <div className="st-row" role="radiogroup" aria-label="Rarity">
          <span className="dim">Rarity</span>
          {RARITIES.map((r: Rarity) => <button key={r} role="radio" aria-checked={spec.rarity === r} className={cls('btn small', spec.rarity === r && 'on')} onClick={() => set({ rarity: r })} data-rarity={r}>{r}</button>)}
        </div>
        <label className="st-slider">Zoom<input type="range" min={1} max={3} step={0.05} value={spec.zoom} onChange={(e) => set({ zoom: Number(e.target.value) })} aria-label="Zoom" data-testid="cm-zoom" /></label>
        <label className="st-slider">Pan ↔<input type="range" min={-1} max={1} step={0.05} value={spec.panX} onChange={(e) => set({ panX: Number(e.target.value) })} aria-label="Pan horizontally" /></label>
        <label className="st-slider">Pan ↕<input type="range" min={-1} max={1} step={0.05} value={spec.panY} onChange={(e) => set({ panY: Number(e.target.value) })} aria-label="Pan vertically" /></label>
        <div className="st-row" role="group" aria-label="Stickers — pick one, then click the card">
          <span className="dim">Stickers</span>
          {STICKERS.map((g) => <button key={g} className={cls('btn small', glyph === g && 'on')} aria-pressed={glyph === g} onClick={() => setGlyph(glyph === g ? null : g)} data-sticker={g}>{g}</button>)}
          <button className="btn small" onClick={() => set({ stickers: removeSticker(spec.stickers, spec.stickers.length - 1) })} disabled={!spec.stickers.length} data-testid="cm-undo">Undo</button>
        </div>
        <div className="st-row" data-testid="booth">
          {cam === 'off' && <button className="btn small" onClick={() => void openCam()} data-testid="booth-open">📷 Photo booth</button>}
          {cam === 'starting' && <span className="dim">Starting camera…</span>}
          {cam === 'live' && (<>
            <button className="btn small on" onClick={() => void snap()} disabled={count > 0} data-testid="booth-snap">{count > 0 ? `Smile… ${count}` : 'Snap (3 s)'}</button>
            <button className="btn small" onClick={stopCam} data-testid="booth-close">Close camera</button>
          </>)}
          {camMsg && <span role="status" className="dim" data-testid="booth-msg">{camMsg}</span>}
        </div>
        {cam === 'live' && <video ref={video} className="cm-video" muted playsInline aria-label="Camera preview (mirrored)" data-testid="booth-video" />}
        <div className="cm-pics" role="listbox" aria-label="Picture">
          {sources.map((s) => (
            <button key={s.id} role="option" aria-selected={s.id === src?.id} className={cls('cm-pic', s.id === src?.id && 'on')} onClick={() => set({ src: s.id })} data-src={s.id} aria-label={s.title}><img src={s.thumb} alt="" loading="lazy" /></button>
          ))}
        </div>
        <button className="btn on" onClick={exportPng} data-testid="cm-export"><span aria-hidden="true">⬇</span> Export PNG</button>
        <p className="dim">Fan art for fun. Cards are made on your device — nothing is uploaded.</p>
      </section>
      <section className="cm-preview">
        <canvas ref={canvas} onClick={place} className={cls(glyph && 'placing')} data-testid="cm-canvas" role="img" aria-label={`Preview of the card “${spec.title}”`} />
        <small className="dim" data-testid="cm-count">{spec.stickers.length} sticker{spec.stickers.length === 1 ? '' : 's'}</small>
      </section>
    </div>
  );
}
