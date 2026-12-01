// "Mini Miku": a small pose-reactive companion that walks the taskbar, sits on window title bars,
// dances to music, naps when idle and jumps when a dragged window runs into her. Behaviour: services/walkerLogic.ts
import { useEffect, useRef, useState } from 'react';
import { Sprite } from '@/components/Sprite';
import { useSystem } from '@/store/systemStore';
import { usePlayer } from '@/store/playerStore';
import { newWalker, perchesFrom, tick, hopOnto, type Perch, type Pose, type Walker } from '@/services/walkerLogic';
import type { Expression } from '@/data/dialogue';
import { useToys } from '@/store/toyStore';
import { useBond } from '@/store/bondStore';
import { useAch } from '@/store/achStore';
import { nearestResting } from '@/services/toysLogic';

const MOOD: Record<Pose, Expression> = { idle: 'neutral', walk: 'neutral', sit: 'happy', startle: 'surprised', dance: 'happy', sleep: 'sleepy', fall: 'surprised', eat: 'happy' };
const SIZE = 64;

declare global {
  interface Window {
    __mikuMini?: { state: () => Walker; perches: () => Perch[]; hop: () => boolean; stay: (ms: number) => void };
  }
}

export function MiniMiku() {
  const enabled = useSystem((s) => s.settings.miniMiku);
  const hidden = useSystem((s) => s.stage || s.taskView);
  const root = useRef<HTMLDivElement>(null);
  const [pose, setPose] = useState<Pose>('idle');
  const [bubble, setBubble] = useState('');
  const [dir, setDir] = useState<1 | -1>(1);
  const outfit = useBond((s) => s.bond.outfit);

  useEffect(() => {
    if (!enabled) return;
    const floor = () => document.querySelector('.taskbar')?.getBoundingClientRect().top ?? window.innerHeight - 44;
    let walker = newWalker(Math.min(260, window.innerWidth / 3), floor(), performance.now());
    let perches: Perch[] = [];
    let dragging: { rect: { x: number; y: number; w: number; h: number }; id: string } | null = null;
    let idleSince = Date.now();
    let lastSay = 0;
    let lastPose: Pose = walker.pose;
    let lastAte = 0;
    let lastDir: 1 | -1 = walker.dir;
    let bubbleTimer: ReturnType<typeof setTimeout> | undefined;
    const bump = () => (idleSince = Date.now());
    window.addEventListener('pointerdown', bump);
    window.addEventListener('keydown', bump);
    window.addEventListener('pointermove', bump, { passive: true });

    const measure = () => {
      const wins = [...document.querySelectorAll<HTMLElement>('.win:not(.min):not(.offdesk):not(.max):not(.closing)')].map((el) => {
        const r = el.querySelector('.titlebar')?.getBoundingClientRect();
        return r ? { id: el.dataset.win ?? '', left: r.left, right: r.right, top: r.top } : null;
      }).filter((w): w is NonNullable<typeof w> => !!w && !!w.id);
      perches = perchesFrom(wins, window.innerHeight);
      const d = document.querySelector<HTMLElement>('.win.dragging');
      if (d) {
        const r = d.getBoundingClientRect();
        dragging = { rect: { x: r.left, y: r.top, w: r.width, h: r.height }, id: d.dataset.win ?? '' };
      } else dragging = null;
    };

    window.__mikuMini = {
      state: () => walker,
      perches: () => perches,
      /** Test hook: put her on the floor and keep her idle for `ms`. */
      stay: (ms) => {
        walker = { ...walker, perch: null, pose: 'idle', y: floor(), until: performance.now() + ms, target: null };
      },
      hop: () => {
        measure();
        if (!perches.length) return false;
        walker = hopOnto(walker, perches[0], { now: performance.now(), rnd: Math.random });
        return true;
      },
    };

    let raf = 0;
    let last = performance.now();
    let lastMeasure = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (document.hidden) return;
      if (now - lastMeasure > (dragging ? 40 : 200)) {
        measure();
        lastMeasure = now;
      }
      const fl = floor();
      const leek = nearestResting(useToys.getState().toys, walker.x, fl);
      walker = tick(walker, { w: window.innerWidth, floorY: fl, leekX: leek ? leek.x : null, perches, dragging: dragging?.rect ?? null, draggingId: dragging?.id ?? null, playing: usePlayer.getState().playing, now, idleSince: idleSince > 0 ? performance.now() - (Date.now() - idleSince) : 0, rnd: Math.random }, dt);
      if (walker.ate > lastAte) {
        lastAte = walker.ate;
        const eaten = nearestResting(useToys.getState().toys, walker.x, fl);
        if (eaten && Math.abs(eaten.x - walker.x) < 40) {
          useToys.getState().remove(eaten.id);
          useBond.getState().eatLeek();
          useAch.getState().bump('leeks');
        }
      }
      const el = root.current;
      if (el) el.style.transform = `translate(${Math.round(walker.x - SIZE / 2)}px, ${Math.round(walker.y - SIZE * 0.92)}px)`;
      if (walker.pose !== lastPose) {
        lastPose = walker.pose;
        setPose(walker.pose);
      }
      if (walker.dir !== lastDir) {
        lastDir = walker.dir;
        setDir(walker.dir);
      }
      if (walker.sayAt !== lastSay && walker.say) {
        lastSay = walker.sayAt;
        setBubble(walker.say);
        clearTimeout(bubbleTimer);
        bubbleTimer = setTimeout(() => setBubble(''), 2200);
      }
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(bubbleTimer);
      window.removeEventListener('pointerdown', bump);
      window.removeEventListener('keydown', bump);
      window.removeEventListener('pointermove', bump);
      delete window.__mikuMini;
    };
  }, [enabled]);

  if (!enabled) return null;
  return (
    <div className="mini-miku" ref={root} data-testid="mini-miku" data-pose={pose} data-hidden={hidden || undefined} aria-hidden="true">
      {bubble && <div className="mm-bubble">{bubble}</div>}
      <div className="mm-body" style={{ transform: `scaleX(${dir})` }}>
        <Sprite mood={MOOD[pose]} look={{ x: 0, y: 0 }} outfit={outfit} />
      </div>
      {pose === 'sleep' && <span className="mm-z">z</span>}
    </div>
  );
}
