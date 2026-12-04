import { useCallback, useEffect, useRef, useState, type KeyboardEvent as RKeyboardEvent, type PointerEvent as RPointerEvent } from 'react';
import type { AppProps } from '../AppView';
import { BASKET_W, BASKET_Y, H, KEY, MAX_LIVES, W, WIN_FLAG_SCORE, moveTo, newGame, nudge, sanitizeBest, step, type Game } from '@/services/leekGameLogic';
import { loadJSON, saveJSON } from '@/services/storage';
import { prefersReducedMotion } from '@/services/motion';
import { useAch } from '@/store/achStore';
import { useBond } from '@/store/bondStore';
import { useCompanion } from '@/store/companionStore';
import { playSfx } from '@/services/sfx';

const COLOUR = { leek: '#3fd17a', gold: '#ffd34d', onion: '#c9a2e8' } as const;

export function LeekCatch(_: AppProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const game = useRef<Game>(newGame());
  const keys = useRef({ l: false, r: false });
  const [running, setRunning] = useState(false);
  const [hud, setHud] = useState({ score: 0, lives: 3, combo: 0, over: false });
  const [stats, setStats] = useState(() => sanitizeBest(loadJSON<unknown>(KEY, null)));
  const [fresh, setFresh] = useState(false);

  const start = useCallback(() => {
    game.current = newGame();
    setHud({ score: 0, lives: 3, combo: 0, over: false });
    setFresh(false);
    setRunning(true);
    canvas.current?.focus();
  }, []);

  const finish = useCallback((g: Game) => {
    setRunning(false);
    setStats((prev) => {
      const next = { best: Math.max(prev.best, g.score), plays: prev.plays + 1 };
      saveJSON(KEY, next);
      setFresh(g.score > prev.best && g.score > 0);
      return next;
    });
    if (g.score >= WIN_FLAG_SCORE) useAch.getState().flag('catcher');
    if (g.caught > 0) useBond.getState().award('leek');
    useCompanion.getState().say({ text: g.score >= WIN_FLAG_SCORE ? 'So many leeks! You are amazing!' : g.score > 0 ? 'Nice catching! Again?' : 'Oh no, the onions got you…', mood: g.score > 0 ? 'happy' : 'surprised' }, 4500);
  }, []);

  // game loop
  useEffect(() => {
    if (!running) return;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = (now - last) / 1000;
      last = now;
      let g = nudge(game.current, keys.current.l ? -1 : keys.current.r ? 1 : 0, Math.min(0.05, dt));
      g = step(g, dt, Math.random);
      game.current = g;
      if (g.events.includes('catch') || g.events.includes('gold')) playSfx('hit');
      if (g.events.includes('onion') || g.events.includes('miss')) playSfx('miss');
      setHud((h) => (h.score === g.score && h.lives === g.lives && h.combo === g.combo && h.over === g.over ? h : { score: g.score, lives: g.lives, combo: g.combo, over: g.over }));
      if (g.over) finish(g);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [running, finish]);

  // drawing — separate from the sim so the paused/over screens still render
  useEffect(() => {
    const c = canvas.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    let raf = 0;
    const css = getComputedStyle(document.documentElement);
    const accent = css.getPropertyValue('--accent').trim() || '#39c5bb';
    const bg = css.getPropertyValue('--bg').trim() || '#0c1a20';
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const g = game.current;
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
      for (const it of g.items) {
        ctx.save();
        ctx.translate(it.x, it.y);
        ctx.rotate(prefersReducedMotion() ? 0 : Math.sin(it.y / 40) * 0.25);
        if (it.kind === 'onion') {
          ctx.fillStyle = COLOUR.onion;
          ctx.beginPath(); ctx.ellipse(0, 4, 11, 12, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#6b4a8a'; ctx.fillRect(-1.5, -14, 3, 8);
        } else {
          ctx.fillStyle = it.kind === 'gold' ? COLOUR.gold : COLOUR.leek;
          ctx.fillRect(-4, -16, 8, 22);
          ctx.fillStyle = '#f4fff4'; ctx.fillRect(-5, 6, 10, 10);
        }
        ctx.restore();
      }
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.roundRect?.(g.px - BASKET_W / 2, BASKET_Y, BASKET_W, 22, 8);
      if (!ctx.roundRect) ctx.rect(g.px - BASKET_W / 2, BASKET_Y, BASKET_W, 22);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(g.px - BASKET_W / 2 + 6, BASKET_Y + 5, BASKET_W - 12, 3);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  const pointer = (e: RPointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    game.current = moveTo(game.current, ((e.clientX - r.left) / r.width) * W);
  };
  const onKey = (down: boolean) => (e: RKeyboardEvent) => {
    const k = e.key.toLowerCase();
    if (k === 'arrowleft' || k === 'a') { keys.current.l = down; e.preventDefault(); }
    else if (k === 'arrowright' || k === 'd') { keys.current.r = down; e.preventDefault(); }
    else if (down && (k === ' ' || k === 'enter') && !running) { e.preventDefault(); start(); }
  };

  return (
    <div className="lc" data-testid="leekcatch">
      <header className="lc-hud" aria-live="off">
        <span data-testid="lc-score">Score <b>{hud.score}</b></span>
        <span data-testid="lc-lives" aria-label={`${hud.lives} lives`}>{'♥'.repeat(Math.min(MAX_LIVES, hud.lives))}{'♡'.repeat(Math.max(0, 3 - hud.lives))}</span>
        <span className="dim">{hud.combo > 1 ? `Combo ×${hud.combo}` : ''}</span>
        <span className="dim" data-testid="lc-best">Best {stats.best}</span>
      </header>
      <div className="lc-stage">
        <canvas ref={canvas} width={W} height={H} tabIndex={0} onPointerMove={pointer} onPointerDown={pointer} onKeyDown={onKey(true)} onKeyUp={onKey(false)} data-testid="lc-canvas" role="application" aria-label="Leek Catch. Move the basket with the arrow keys, A and D, or your pointer. Catch leeks and avoid onions." />
        {!running && (
          <div className="lc-over" data-testid="lc-menu">
            <h2>{hud.over ? 'Game over' : 'Leek Catch'}</h2>
            {hud.over && <p>Score <b>{hud.score}</b>{fresh ? ' — a new best! 🎉' : ''}</p>}
            <p className="dim">Catch the leeks 🥬, grab the golden ones for 5, dodge the onions.<br />Arrow keys / A D, or move your pointer or finger.</p>
            <button className="btn primary big" onClick={start} data-testid="lc-start" autoFocus>{hud.over ? 'Play again' : 'Start'}</button>
          </div>
        )}
      </div>
    </div>
  );
}
