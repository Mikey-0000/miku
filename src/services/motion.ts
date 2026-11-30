// Motion helpers built on the Web Animations API (GSAP stand-in — GSAP could not be installed
// in the build sandbox). All helpers respect the OS "reduced motion" setting.
export function prefersReducedMotion(): boolean {
  if (typeof document !== 'undefined' && document.documentElement.dataset.motion) {
    return document.documentElement.dataset.motion === 'reduced';
  }
  return typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export const ease = {
  out: 'cubic-bezier(0.16, 1, 0.3, 1)',
  inOut: 'cubic-bezier(0.65, 0, 0.35, 1)',
  snap: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
};

export function animate(el: Element | null, keyframes: Keyframe[], options: KeyframeAnimationOptions = {}): Animation | null {
  if (!el || typeof (el as HTMLElement).animate !== 'function') return null;
  if (prefersReducedMotion()) {
    // Jump straight to the final frame.
    const last = keyframes[keyframes.length - 1];
    Object.assign((el as HTMLElement).style, last as unknown as CSSStyleDeclaration);
    return null;
  }
  return (el as HTMLElement).animate(keyframes, { duration: 260, easing: ease.out, fill: 'both', ...options });
}

/** Number tween used for count-ups and score reveals. */
export function tweenNumber(from: number, to: number, ms: number, onUpdate: (v: number) => void): () => void {
  if (prefersReducedMotion() || ms <= 0) {
    onUpdate(to);
    return () => undefined;
  }
  let raf = 0;
  const start = performance.now();
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / ms);
    const e = 1 - Math.pow(1 - t, 3);
    onUpdate(from + (to - from) * e);
    if (t < 1) raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
  return () => cancelAnimationFrame(raf);
}

export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
