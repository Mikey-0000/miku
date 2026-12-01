import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent as RKeyboardEvent } from 'react';
import { useSystem } from '@/store/systemStore';
import { usePlayer } from '@/store/playerStore';
import { rankEntries, type PaletteEntry } from '@/services/palette';
import { assistantEntry, buildEntries } from '@/services/paletteEntries';
import { parseIntent } from '@/services/intent';
import { playSfx } from '@/services/sfx';
import { cls } from '@/services/util';

/** Ctrl/⌘+K: search apps, windows, files, settings and Assistant commands in one box. */
export function CommandPalette() {
  const open = useSystem((s) => s.palette);
  const close = () => useSystem.getState().setPalette(false);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const prevFocus = useRef<HTMLElement | null>(null);
  const all = useMemo(() => (open ? buildEntries() : []), [open]);

  const results: PaletteEntry[] = useMemo(() => {
    const ranked = rankEntries(q, all, q ? 9 : 7);
    const tracks = usePlayer.getState().tracks.map((t) => ({ id: t.id, title: t.title, bpm: t.bpm }));
    const a = q.trim() && parseIntent(q, tracks) ? assistantEntry(q) : null;
    return a ? [a, ...ranked].slice(0, 9) : ranked;
  }, [q, all]);

  useLayoutEffect(() => {
    if (!open) return;
    setQ('');
    setSel(0);
    prevFocus.current = document.activeElement as HTMLElement | null;
    input.current?.focus(); // immediately, so fast typing is not lost…
    requestAnimationFrame(() => input.current?.focus()); // …and again once layout settles
    return () => prevFocus.current?.focus?.();
  }, [open]);
  useEffect(() => setSel(0), [q]);

  if (!open) return null;
  const choose = (e: PaletteEntry | undefined) => {
    if (!e) return;
    close();
    playSfx('click');
    // Let the palette unmount first so focus changes from the action win.
    setTimeout(e.run, 0);
  };
  const onKey = (e: RKeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setSel((n) => Math.min(results.length - 1, n + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((n) => Math.max(0, n - 1)); }
    else if (e.key === 'Enter') { e.preventDefault(); choose(results[sel]); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
  };
  return (
    <div className="palette-scrim" onPointerDown={(e) => e.target === e.currentTarget && close()} data-testid="palette">
      <div className="palette" role="dialog" aria-modal="true" aria-label="Command palette">
        <input
          ref={input}
          className="input"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={onKey}
          placeholder="Search apps, files, settings — or tell the Assistant what to do…"
          role="combobox"
          aria-expanded="true"
          aria-controls="palette-list"
          aria-activedescendant={results[sel] ? `pal-${sel}` : undefined}
          aria-label="Command palette search"
          spellCheck={false}
        />
        <ul id="palette-list" role="listbox" aria-label="Results">
          {results.length === 0 && <li className="dim pal-empty">No matches.</li>}
          {results.map((r, i) => (
            <li key={r.id} id={`pal-${i}`} role="option" aria-selected={i === sel} className={cls(i === sel && 'on')} onPointerMove={() => setSel(i)} onClick={() => choose(r)}>
              <span className={`pal-g g-${r.group}`}>{r.group}</span>
              <span className="pal-l">{r.label}</span>
              {r.hint && <small className="dim">{r.hint}</small>}
            </li>
          ))}
        </ul>
        <footer className="dim">↑↓ select · Enter run · Esc close</footer>
      </div>
    </div>
  );
}
