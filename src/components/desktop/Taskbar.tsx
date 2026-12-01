import { MiniPlayer } from './MiniPlayer';
import { useSeason } from '@/hooks/useSeason';
import { SEASONS } from '@/services/seasonLogic';
import { DESK_COUNT } from '@/store/windowLogic';
import { useEffect, useState } from 'react';
import { useWindows } from '@/store/windowStore';
import { useSystem } from '@/store/systemStore';
import { appById } from '@/data/apps';
import { Icon } from '@/components/Icon';
import { fmtClock, fmtDate, useClock } from '@/hooks/useClock';
import { cls } from '@/services/util';
import { openMenu } from './ContextMenu';
import { playSfx } from '@/services/sfx';
import { groupByDay, unreadCount } from '@/services/notifLogic';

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
  const allWindows = useWindows((s) => s.windows);
  const desk = useWindows((s) => s.desk);
  const windows = allWindows.filter((w) => w.desk === desk);
  const activeId = useWindows((s) => s.activeId);
  const { taskbarToggle, close, minimize, minimizeAll } = useWindows.getState();
  const startOpen = useSystem((s) => s.startOpen);
  const unread = useSystem((s) => unreadCount(s.history));
  const dnd = useSystem((s) => s.settings.dnd);
  const now = useClock();
  const online = useOnline();
  const season = useSeason();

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
      <div className="desks" role="toolbar" aria-label="Virtual desktops">
        {Array.from({ length: DESK_COUNT }, (_, d) => {
          const n = allWindows.filter((w) => w.desk === d).length;
          return (
            <button key={d} className={cls('desk-btn', d === desk && 'on', n > 0 && 'has')} aria-pressed={d === desk} aria-label={`Desktop ${d + 1}${n ? `, ${n} windows` : ''}`} title={`Desktop ${d + 1} (Alt+${d + 1})`} data-desk={d} onClick={() => useWindows.getState().switchDesk(d)}>
              {d + 1}
            </button>
          );
        })}
        <button className="desk-btn" aria-label="Task view" title="Task view (Alt+V)" data-testid="taskview-btn" onClick={() => useSystem.getState().setTaskView(!useSystem.getState().taskView)}>▦</button>
      </div>
      <div className="tray">
        <MiniPlayer />
        {season.chip && <span className="season-chip" data-testid="season-chip" title={SEASONS[season.id!].name}>{season.chip}</span>}
        <span className={cls('online', !online && 'off')} title="Reflects your browser's network state. MIKU OS itself needs no network.">
          <i /> <span>{online ? 'ONLINE' : 'OFFLINE'}</span>
        </span>
        <button className={cls('bell', dnd && 'dnd')} aria-label={`Notifications (${unread} unread${dnd ? ', Do Not Disturb on' : ''})`} aria-expanded={notifOpen} onClick={() => setNotifOpen(!notifOpen)} data-testid="bell">
          <Icon name="bell" size={16} />
          {dnd ? <b className="moon" aria-hidden="true">☾</b> : unread > 0 && <b>{unread}</b>}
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
  const dnd = useSystem((s) => s.settings.dnd);
  const clear = useSystem((s) => s.clearHistory);
  const dismiss = useSystem((s) => s.dismissHistory);
  const markRead = useSystem((s) => s.markRead);
  const groups = groupByDay(history);
  useEffect(() => {
    markRead();
  }, [markRead, history.length]);
  useEffect(() => {
    const away = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      if (!t.closest('.notif-center') && !t.closest('.tray')) onClose();
    };
    window.addEventListener('pointerdown', away);
    return () => window.removeEventListener('pointerdown', away);
  }, [onClose]);
  return (
    <aside className="notif-center" aria-label="Notification centre" data-testid="notif-center">
      <h3>
        NOTIFICATIONS 通知
        <span className="nc-actions">
          <button className={cls('btn small', dnd && 'on')} aria-pressed={dnd} onClick={() => useSystem.getState().setSetting('dnd', !dnd)} data-testid="dnd-toggle" title="Do Not Disturb mutes pop-ups and sounds">
            ☾ DND {dnd ? 'ON' : 'OFF'}
          </button>
          <button className="btn small" onClick={clear} disabled={history.length === 0}>CLEAR</button>
        </span>
      </h3>
      {dnd && <div className="dim nc-note">Do Not Disturb is on — new notifications arrive silently.</div>}
      {history.length === 0 && <div className="dim" style={{ padding: 8 }}>Nothing new.</div>}
      {groups.map((g) => (
        <section key={g.label} aria-label={g.label}>
          <h4 className="nc-day">{g.label}</h4>
          {g.items.map((n) => (
            <div className={`item k-${n.kind}`} key={n.id} data-testid="notif-item">
              <button className="nc-x" aria-label={`Dismiss ${n.title}`} onClick={() => dismiss(n.id)}>×</button>
              <b>{n.title}</b> <small>{new Date(n.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</small>
              {n.body && <div className="dim">{n.body}</div>}
            </div>
          ))}
        </section>
      ))}
    </aside>
  );
}
