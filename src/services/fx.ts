// Small DOM particle effects (click-to-react art). Uses WAAPI so it needs no canvas or timers.
import { prefersReducedMotion } from './motion';
import { rng } from './util';

const GLYPHS = ['♪', '♫', '♬', '✦', '✧', '❖', '🥬'];
const COLORS = ['#39C5BB', '#B6FFEF', '#F58DB2', '#ffffff'];
let seed = 39;

export function spawnBurst(x: number, y: number, count = 9): void {
  if (prefersReducedMotion() || typeof document === 'undefined') return;
  const r = rng(seed++);
  for (let i = 0; i < count; i++) {
    const el = document.createElement('span');
    el.className = 'fx-particle';
    el.setAttribute('aria-hidden', 'true');
    el.textContent = GLYPHS[Math.floor(r() * GLYPHS.length)];
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.color = COLORS[Math.floor(r() * COLORS.length)];
    el.style.fontSize = `${14 + Math.floor(r() * 18)}px`;
    document.body.appendChild(el);
    const ang = r() * Math.PI * 2;
    const dist = 50 + r() * 110;
    const dx = Math.cos(ang) * dist;
    const dy = Math.sin(ang) * dist - 50;
    const rot = (r() - 0.5) * 120;
    const anim = el.animate(
      [
        { transform: 'translate(-50%,-50%) scale(0.4)', opacity: 1 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(${rot}deg) scale(1)`, opacity: 1, offset: 0.55 },
        { transform: `translate(calc(-50% + ${dx * 1.1}px), calc(-50% + ${dy + 60}px)) rotate(${rot * 1.5}deg) scale(0.8)`, opacity: 0 },
      ],
      { duration: 900 + r() * 500, easing: 'cubic-bezier(.2,.7,.3,1)' },
    );
    anim.onfinish = () => el.remove();
  }
}
