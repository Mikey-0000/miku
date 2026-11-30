import { useEffect, useRef } from 'react';
import { useSystem } from '@/store/systemStore';
import { playSfx } from '@/services/sfx';

export function Toasts() {
  const toasts = useSystem((s) => s.toasts);
  const dismiss = useSystem((s) => s.dismissToast);
  const seen = useRef(new Set<string>());
  useEffect(() => {
    for (const t of toasts) {
      if (!seen.current.has(t.id)) {
        seen.current.add(t.id);
        playSfx(t.kind === 'secret' ? 'unlock' : t.kind === 'warn' ? 'error' : 'notify');
      }
    }
  }, [toasts]);
  return (
    <div className="toasts" aria-live="polite" aria-atomic="false">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.kind}`} role="status" onClick={() => dismiss(t.id)}>
          <b>{t.title}</b>
          {t.body && <span>{t.body}</span>}
        </div>
      ))}
    </div>
  );
}
