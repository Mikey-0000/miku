// Desktop companion: eye tracking, contextual reactions, idle chatter.
import { useEffect, useRef, useState } from 'react';
import { Sprite } from '@/components/Sprite';
import { useCompanion } from '@/store/companionStore';
import { useSystem } from '@/store/systemStore';
import { useWindows } from '@/store/windowStore';
import { usePlayer } from '@/store/playerStore';
import { APP_OPEN, IDLE, POKES, THEME_LINES, pick } from '@/data/dialogue';
import { launch } from '@/services/launch';

/** Cursor-follow vector shared by the desktop companion and the Assistant window. */
export function useLook(ref: { current: HTMLElement | null }) {
  const [look, setLook] = useState({ x: 0, y: 0 });
  useEffect(() => {
    let raf = 0;
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = ref.current?.getBoundingClientRect();
        if (!r) return;
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height * 0.4);
        const d = Math.hypot(dx, dy) || 1;
        const k = Math.min(1, d / 260);
        setLook({ x: (dx / d) * k, y: (dy / d) * k });
      });
    };
    window.addEventListener('pointermove', onMove);
    return () => {
      window.removeEventListener('pointermove', onMove);
      cancelAnimationFrame(raf);
    };
  }, [ref]);
  return look;
}

/** Wires companion reactions to the rest of the OS. Mount once on the desktop. */
export function useCompanionReactions() {
  const say = useCompanion.getState().say;
  const enabled = useSystem((s) => s.settings.companion);
  const theme = useSystem((s) => s.settings.theme);
  const lastTheme = useRef(theme);
  const lastActivity = useRef(Date.now());

  useEffect(() => {
    if (!enabled) return;
    const seenApps = new Set<string>();
    let prevIds = new Set(useWindows.getState().windows.map((w) => w.id));
    const unsubWin = useWindows.subscribe(() => {
      lastActivity.current = Date.now();
      const wins = useWindows.getState().windows;
      for (const w of wins) {
        if (!prevIds.has(w.id) && !seenApps.has(w.appId)) {
          seenApps.add(w.appId);
          const lines = APP_OPEN[w.appId];
          if (lines) say(pick(lines));
        }
      }
      prevIds = new Set(wins.map((w) => w.id));
    });
    let playing = usePlayer.getState().playing;
    const unsubPlayer = usePlayer.subscribe(() => {
      const p = usePlayer.getState().playing;
      if (p && !playing) say({ text: `Now playing: ${usePlayer.getState().tracks.find((t) => t.id === usePlayer.getState().currentId)?.title ?? 'a track'} ♪`, mood: 'happy' });
      playing = p;
    });
    const idle = setInterval(() => {
      if (Date.now() - lastActivity.current > 75_000 && !useCompanion.getState().text) {
        say(pick(IDLE), 6000);
        lastActivity.current = Date.now();
      }
    }, 5000);
    const bump = () => (lastActivity.current = Date.now());
    window.addEventListener('pointerdown', bump);
    window.addEventListener('keydown', bump);
    return () => {
      unsubWin();
      unsubPlayer();
      clearInterval(idle);
      window.removeEventListener('pointerdown', bump);
      window.removeEventListener('keydown', bump);
    };
  }, [enabled, say]);

  useEffect(() => {
    if (!enabled || lastTheme.current === theme) {
      lastTheme.current = theme;
      return;
    }
    lastTheme.current = theme;
    say(THEME_LINES[theme]);
  }, [theme, enabled, say]);
}

export function Companion() {
  const enabled = useSystem((s) => s.settings.companion);
  const { text, mood, forced } = useCompanion();
  const ref = useRef<HTMLDivElement>(null);
  const look = useLook(ref);
  useCompanionReactions();
  if (!enabled) return null;
  const shown = forced ?? mood;
  return (
    <div className="companion" ref={ref} data-testid="companion">
      {text && (
        <div className="bubble" role="status">
          {text}
        </div>
      )}
      <div
        role="button"
        tabIndex={0}
        aria-label="Companion — click to talk"
        onClick={() => useCompanion.getState().say(pick(POKES))}
        onDoubleClick={() => launch('assistant')}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            useCompanion.getState().say(pick(POKES));
          }
        }}
      >
        <Sprite mood={shown} look={look} talking={!!text} />
      </div>
    </div>
  );
}
