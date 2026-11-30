import { MiniPlayer } from './MiniPlayer';
import { useEffect, useState } from 'react';
import { useWindows } from '@/store/windowStore';
import { useSystem } from '@/store/systemStore';
import { appById } from '@/data/apps';
import { Icon } from '@/components/Icon';
import { fmtClock, fmtDate, useClock } from '@/hooks/useClock';
import { cls } from '@/services/util';
import { openMenu } from './ContextMenu';
import { playSfx } from '@/services/sfx';

function useOnline() {
  const [on, setOn] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  useEffect(() => {
    const u = () => setOn(true);
    const d = () => setOn(false);
    window.addEventListener('online', u);
    window.addEventListener('offline', d);
    return () => {
      window.removeEventListener('online', u);
      window.removeEventListener('offline', d);
    };
  }, []);
  return on;
}

export function Taskbar({ notifOpen, setNotifOpen }: { notifOpen: boolean; setNotifOpen: (b: boolean) => void }) {
  const windows = useWindows((s) => s.windows);
  const activeId = useWindows((s) => s.activeId);
  const { taskbarToggle, close, minimize, minimizeAll } = useWindows.getState();
  const startOpen = useSystem((s) => s.startOpen);
  const history = useSystem((s) => s.history.length);
  const now = useClock();
  const online = useOnline();

  return (
    <nav className="taskbar" aria-label="Taskbar" data-testid="taskbar">
      <button
        className="start-btn"
        aria-expanded={startOpen}
        aria-haspopup="menu"
        aria-label="Start menu"
        onClick={(e) => {
          e.stopPropagation();
          playSfx('click');
          useSystem.getState().setStartOpen(!startOpen);
        }}
      >
        <span className="n01">01</span>
        <span>START</span>
      </button>
      <div className="tasks" role="toolbar" aria-label="Running applications">
        {windows.map((w) => {
          const app = appById(w.appId);
          return (
            <button
              key={w.id}
              className={cls('task-btn', activeId === w.id && !w.minimized && 'active', w.minimized && 'min')}
              aria-pressed={activeId === w.id && !w.minimized}
              title={w.title}
              data-task={w.appId}
              onClick={() => {
                playSfx('click');
                taskbarToggle(w.id);
              }}
              onContextMenu={(e) =>
                openMenu(e, [
                  { label: w.minimized ? 'Restore' : 'Minimize', onSelect: () => (w.minimized ? taskbarToggle(w.id) : minimize(w.id)) },
                  { label: 'Close', onSelect: () => close(w.id) },
                ])
              }
            >
              <Icon name={app?.icon ?? 'file'} size={16} />
              <span>{w.title}</span>
            </button>
          );
        })}
      </div>
      <div className="tray">
        <MiniPlayer />
        <span className={cls('online', !online && 'off')} title="Reflects your browser's network state. MIKU OS itself needs no network.">
          <i /> <span>{online ? 'ONLINE' : 'OFFLINE'}</span>
        </span>
        <button className="bell" aria-label={`Notifications (${history})`} aria-expanded={notifOpen} onClick={() => setNotifOpen(!notifOpen)}>
          <Icon name="bell" size={18} />
          {history > 0 && <b>{history}</b>}
        </button>
        <button className="clock" title={now.toString()} onClick={() => setNotifOpen(!notifOpen)} aria-label={`Clock ${fmtClock(now)}`}>
          {fmtClock(now)}
          <small>{fmtDate(now)}</small>
        </button>
        <button className="show-desktop" aria-label="Show desktop" title="Show desktop" onClick={() => minimizeAll()} />
      </div>
    </nav>
  );
}

export function NotificationCenter({ onClose }: { onClose: () => void }) {
  const history = useSystem((s) => s.history);
  const clear = useSystem((s) => s.clearHistory);
  useEffect(() => {
    const away = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      if (!t.closest('.notif-center') && !t.closest('.tray')) onClose();
    };
    window.addEventListener('pointerdown', away);
    return () => window.removeEventListener('pointerdown', away);
  }, [onClose]);
  return (
    <aside className="notif-center" aria-label="Notification centre">
      <h3>
        NOTIFICATIONS 通知
        <button className="btn small" onClick={clear} disabled={history.length === 0}>CLEAR</button>
      </h3>
      {history.length === 0 && <div className="dim" style={{ padding: 8 }}>Nothing new.</div>}
      {history.map((n) => (
        <div className="item" key={n.id}>
          <b>{n.title}</b> <small>{new Date(n.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</small>
          {n.body && <div className="dim">{n.body}</div>}
        </div>
      ))}
    </aside>
  );
}
