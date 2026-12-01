import { useEffect, useState } from 'react';
import { MIKU_PHOTOS } from '@/services/art';
import { useSystem } from '@/store/systemStore';

/** Crossfading slideshow of the Miku collection. Two stacked layers swap opacity on a timer. */
export function SlideshowWall({ className = 'wallpaper' }: { className?: string }) {
  const secs = useSystem((s) => s.settings.slideshowSecs);
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % MIKU_PHOTOS.length), Math.max(3, secs) * 1000);
    return () => clearInterval(t);
  }, [secs]);
  return (
    <div className={`${className} photo-wall slideshow`} aria-hidden="true">
      {MIKU_PHOTOS.map((p, n) => (
        <div key={p.id} className={`slide${n === i ? ' on' : ''}`}>
          {Math.abs(n - i) <= 1 || (i === 0 && n === MIKU_PHOTOS.length - 1) || (n === 0 && i === MIKU_PHOTOS.length - 1) ? (
            <>
              <img className="pw-blur" src={p.url} alt="" decoding="async" draggable={false} />
              <img className="pw-main" src={p.url} alt="" decoding="async" draggable={false} />
            </>
          ) : null}
        </div>
      ))}
    </div>
  );
}
