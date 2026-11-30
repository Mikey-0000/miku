import { useEffect } from 'react';
import { useWindows } from '@/store/windowStore';
import { useSystem } from '@/store/systemStore';
import { DESK_COUNT } from '@/store/windowLogic';
import { appById } from '@/data/apps';
import { Icon } from '@/components/Icon';
import { cls } from '@/services/util';

/** Task view: every window on the current desktop as a card, plus a desktop strip to switch or move windows. */
export function TaskView() {
  const open = useSystem((s) => s.taskView);
  const windows = useWindows((s) => s.windows);
  const desk = useWindows((s) => s.desk);
  const close = () => useSystem.getState().setTaskView(false);

  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open]);

  if (!open) return null;
  const here = windows.filter((w) => w.desk === desk);
  const st = useWindows.getState();

  return (
    <div className="taskview" role="dialog" aria-label="Task view" data-testid="taskview" onPointerDown={(e) => e.target === e.currentTarget && close()}>
      <div className="tv-desks">
        {Array.from({ length: DESK_COUNT }, (_, d) => (
          <button key={d} className={cls('tv-desk', d === desk && 'on')} onClick={() => st.switchDesk(d)} aria-pressed={d === desk}>
            <b>Desktop {d + 1}</b>
            <small>{windows.filter((w) => w.desk === d).length} windows</small>
          </button>
        ))}
      </div>
      <div className="tv-grid">
        {here.length === 0 && <p className="dim tv-empty">No windows on this desktop. Open an app from Start.</p>}
        {here.map((w) => {
          const app = appById(w.appId);
          return (
            <div key={w.id} className={cls('tv-card', w.minimized && 'min')} data-tv={w.appId}>
              <button className="tv-open" onClick={() => { useWindows.getState().focus(w.id); close(); }} aria-label={`Switch to ${w.title}`}>
                <Icon name={app?.icon ?? 'file'} size={40} />
                <b>{w.title}</b>
                <small className="jp dim">{app?.jp}</small>
                {w.minimized && <em>minimised</em>}
              </button>
              <div className="tv-actions">
                {Array.from({ length: DESK_COUNT }, (_, d) => d !== desk && (
                  <button key={d} className="btn small" title={`Move to Desktop ${d + 1}`} onClick={() => useWindows.getState().moveToDesk(w.id, d)}>→{d + 1}</button>
                ))}
                <button className="btn small danger" aria-label={`Close ${w.title}`} onClick={() => useWindows.getState().close(w.id)}>✕</button>
              </div>
            </div>
          );
        })}
      </div>
      <p className="dim tv-hint">Alt+1–4 switch desktop · Alt+Shift+1–4 move the active window · Esc to close</p>
    </div>
  );
}
