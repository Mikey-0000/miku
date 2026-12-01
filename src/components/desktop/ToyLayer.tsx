// Renders the draggable leeks and runs their gravity. Mounted on the desktop only (not in phone mode).
import { useEffect, useRef, type PointerEvent as RPointerEvent } from 'react';
import { useToys } from '@/store/toyStore';
import { useSystem } from '@/store/systemStore';

export const Leek = ({ size = 40 }: { size?: number }) => (
  <svg viewBox="0 0 40 60" width={size} height={size * 1.5} aria-hidden="true">
    <path d="M20 4 C10 14 8 26 12 40 L28 40 C32 26 30 14 20 4 Z" fill="#3fd17a" stroke="#1d7a45" strokeWidth="1.5" />
    <path d="M20 8 C18 20 18 30 20 40" stroke="#1d7a45" strokeWidth="1.2" fill="none" />
    <path d="M12 40 L28 40 L25 56 L15 56 Z" fill="#f4fff4" stroke="#9bc9ad" strokeWidth="1.5" />
    <path d="M17 56 l-2 3 M20 56 v4 M23 56 l2 3" stroke="#c9d9cf" strokeWidth="1.2" />
  </svg>
);

const floorY = () => document.querySelector('.taskbar')?.getBoundingClientRect().top ?? window.innerHeight - 44;

export function ToyLayer() {
  const toys = useToys((s) => s.toys);
  const hold = useRef<{ id: string; dx: number; dy: number } | null>(null);
  const hidden = useSystem((s) => s.stage || s.taskView);

  // gravity loop — only runs while something is moving
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      useToys.getState().step(floorY(), dt);
    };
    raf = requestAnimationFrame(loop);
    const onResize = () => useToys.getState().fit(window.innerWidth, floorY());
    window.addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  const down = (e: RPointerEvent, id: string, x: number, y: number) => {
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    hold.current = { id, dx: e.clientX - x, dy: e.clientY - y };
    useToys.getState().hold(id, x, y, window.innerWidth, floorY());
  };
  const move = (e: RPointerEvent) => {
    const h = hold.current;
    if (!h) return;
    useToys.getState().hold(h.id, e.clientX - h.dx, e.clientY - h.dy, window.innerWidth, floorY());
  };
  const up = () => {
    const h = hold.current;
    hold.current = null;
    if (h) useToys.getState().release(h.id);
  };

  if (hidden) return null;
  return (
    <div className="toy-layer" aria-label="Toys on your desktop" role="group">
      {toys.map((t) => (
        <button
          key={t.id}
          className="toy"
          data-toy={t.kind}
          data-state={t.held ? 'held' : t.y >= floorY() - 0.5 && t.vy === 0 ? 'rest' : 'fall'}
          aria-label="Leek — drag it, Mini Miku loves them"
          style={{ transform: `translate(${Math.round(t.x - 20)}px, ${Math.round(t.y - 60)}px) rotate(${t.held ? -12 : 0}deg)` }}
          onPointerDown={(e) => down(e, t.id, t.x, t.y)}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onKeyDown={(e) => e.key === 'Delete' && useToys.getState().remove(t.id)}
        >
          <Leek />
        </button>
      ))}
    </div>
  );
}
