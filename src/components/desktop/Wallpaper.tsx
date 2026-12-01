import { useEffect, useRef, useState } from 'react';
import { SCENES } from '@/services/wallpapers';
import { ARTWORKS } from '@/services/art';
import { idbGet } from '@/services/idb';
import { prefersReducedMotion } from '@/services/motion';
import { useSystem } from '@/store/systemStore';
import { SlideshowWall } from './SlideshowWall';
import { DayNightWall } from './DayNightWall';

export interface StoredImage {
  id: string;
  name: string;
  blob: Blob;
  added: number;
}

/** Resolve an `img:` / `art:` wallpaper reference to a URL, or null for procedural scenes. */
export function useWallpaperImage(id: string): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let revoke: string | null = null;
    let alive = true;
    setUrl(null);
    if (id.startsWith('art:')) {
      setUrl(ARTWORKS.find((a) => a.id === id.slice(4))?.url ?? null);
    } else if (id.startsWith('img:')) {
      void idbGet<StoredImage>('images', id.slice(4)).then((rec) => {
        if (!alive || !rec) return;
        revoke = URL.createObjectURL(rec.blob);
        setUrl(revoke);
      });
    }
    return () => {
      alive = false;
      if (revoke) URL.revokeObjectURL(revoke);
    };
  }, [id]);
  return url;
}

export function Wallpaper({ id, className = 'wallpaper' }: { id: string; className?: string }) {
  if (id === 'slideshow') return <SlideshowWall className={className} />;
  if (id === 'daynight') return <DayNightWall className={className} />;
  return <WallpaperInner id={id} className={className} />;
}

function WallpaperInner({ id, className }: { id: string; className: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const image = useWallpaperImage(id);
  const isImage = id.startsWith('img:') || id.startsWith('art:');
  const isUnlocked = useSystem((s) => s.isUnlocked(id));
  const motion = useSystem((s) => s.settings.motion);
  const sceneId = !isImage && SCENES[id] && isUnlocked ? id : 'circuit';

  useEffect(() => {
    if (isImage) return;
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    let raf = 0;
    let last = 0;
    let scene: ReturnType<(typeof SCENES)[string]> | null = null;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let w = 0;
    let h = 0;
    const resize = () => {
      const r = canvas.getBoundingClientRect();
      w = Math.max(2, Math.round(r.width));
      h = Math.max(2, Math.round(r.height));
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      scene = SCENES[sceneId](w, h);
      scene(ctx, performance.now() / 1000);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (document.hidden || now - last < 33 || !scene) return; // ~30 fps, paused when hidden
      last = now;
      scene(ctx, now / 1000);
    };
    if (!prefersReducedMotion()) raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [sceneId, isImage, motion]);

  if (isImage) {
    if (!image) return <div className={className} style={{ background: 'var(--bg)' }} />;
    // Low-resolution illustrations are shown at (at most) their native size over a blurred copy,
    // instead of being stretched to fill the screen.
    return (
      <div className={`${className} photo-wall`} aria-hidden="true">
        <img className="pw-blur" src={image} alt="" decoding="async" draggable={false} />
        <img className="pw-main" src={image} alt="" decoding="async" draggable={false} />
      </div>
    );
  }
  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
