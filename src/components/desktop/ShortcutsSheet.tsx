import { useEffect, useRef } from 'react';
import { SHORTCUTS } from '@/hooks/useShortcuts';
import { useSystem } from '@/store/systemStore';
import { DEV_CREDIT } from '@/config/credits';

export function ShortcutsSheet() {
  const close = () => useSystem.getState().setShowShortcuts(false);
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <div className="sheet-back" onPointerDown={close} role="presentation">
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Keyboard shortcuts" onPointerDown={(e) => e.stopPropagation()}>
        <h2>KEYBOARD SHORTCUTS ショートカット</h2>
        <dl>
          {SHORTCUTS.map((s) => (
            <div key={s.keys} style={{ display: 'contents' }}>
              <dt><kbd>{s.keys}</kbd></dt>
              <dd>{s.desc}</dd>
            </div>
          ))}
        </dl>
        <p className="dim" style={{ fontSize: '0.8em' }}>Rhythm game: D F J K · Terminal: ↑↓ history, Tab completes · developer credit {DEV_CREDIT}</p>
        <button ref={ref} className="btn primary" onClick={close}>CLOSE</button>
      </div>
    </div>
  );
}
