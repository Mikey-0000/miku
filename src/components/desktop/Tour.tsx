// Guided tour: dims the screen, spotlights one element at a time and explains it.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useSystem } from '@/store/systemStore';
import { useIsPhone } from '@/hooks/usePhone';
import { padBox, placeCard, step, stepsFor, type Box } from '@/services/tourLogic';

export function Tour() {
  const open = useSystem((s) => s.tour);
  const phone = useIsPhone();
  const steps = stepsFor(phone);
  const [i, setI] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const [pos, setPos] = useState({ x: 8, y: 8 });
  const card = useRef<HTMLDivElement>(null);
  const prev = useRef<HTMLElement | null>(null);
  const cur = steps[Math.min(i, steps.length - 1)];

  const finish = () => {
    useSystem.getState().setTour(false);
    useSystem.getState().setSetting('tourDone', true);
  };

  useEffect(() => {
    if (!open) return;
    setI(0);
    prev.current = document.activeElement as HTMLElement | null;
    return () => prev.current?.focus?.();
  }, [open]);

  // Measure the target (and keep it right on resize); then place the card beside it.
  useLayoutEffect(() => {
    if (!open) return;
    const measure = () => {
      const el = cur.target ? document.querySelector(cur.target) : null;
      const r = el?.getBoundingClientRect();
      const b = r && r.width > 0 ? padBox({ x: r.left, y: r.top, w: r.width, h: r.height }, 6) : null;
      setBox(b);
      const c = card.current?.getBoundingClientRect();
      setPos(placeCard(b, { w: c?.width ?? 320, h: c?.height ?? 160 }, { w: window.innerWidth, h: window.innerHeight }));
    };
    measure();
    card.current?.querySelector<HTMLElement>('button.primary')?.focus();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [open, i, cur.target]);

  useEffect(() => {
    if (!open) return;
    const go = (d: 1 | -1) => {
      const n = step(i, d, steps.length);
      if (n < 0) finish();
      else setI(n);
    };
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
      else if (e.key === 'Tab') {
        // keep focus inside the tour card
        const f = [...(card.current?.querySelectorAll<HTMLElement>('button') ?? [])];
        if (!f.length) return;
        const idx = f.indexOf(document.activeElement as HTMLElement);
        e.preventDefault();
        f[(idx + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
      }
    };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  });

  if (!open) return null;
  const last = i === steps.length - 1;
  return (
    <div className="tour" data-testid="tour" role="dialog" aria-modal="true" aria-labelledby="tour-title" aria-describedby="tour-body">
      {box ? <div className="tour-spot" style={{ left: box.x, top: box.y, width: box.w, height: box.h }} aria-hidden="true" /> : <div className="tour-dim" aria-hidden="true" />}
      <div className="tour-card" ref={card} style={{ left: pos.x, top: pos.y }} data-step={cur.id}>
        <div className="tour-count dim" aria-label={`Step ${i + 1} of ${steps.length}`}>{i + 1} / {steps.length}</div>
        <h3 id="tour-title">{cur.title}</h3>
        <p id="tour-body">{cur.body}</p>
        <div className="tour-actions">
          <button className="btn" onClick={finish} data-testid="tour-skip">Skip</button>
          <span style={{ flex: 1 }} />
          <button className="btn" onClick={() => setI(step(i, -1, steps.length))} disabled={i === 0}>Back</button>
          <button className="btn primary" onClick={() => (last ? finish() : setI(i + 1))} data-testid="tour-next">{last ? 'Done' : 'Next'}</button>
        </div>
      </div>
    </div>
  );
}

/** Starts the tour once, on the first visit, a moment after the desktop appears. */
export function useAutoTour(ready: boolean) {
  useEffect(() => {
    if (!ready) return;
    const sys = useSystem.getState();
    // Automated browsers (tests) never get an uninvited overlay.
    if (sys.settings.tourDone || (typeof navigator !== 'undefined' && navigator.webdriver)) return;
    const id = window.setTimeout(() => useSystem.getState().setTour(true), 1500);
    return () => window.clearTimeout(id);
  }, [ready]);
}
