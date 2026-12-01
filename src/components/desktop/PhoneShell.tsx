// Phone layout: a launcher home screen, one full-screen app at a time, and Back / Home / Recents buttons.
// Apps are the same windows as on the desktop — CSS (phone.css) makes the active one fill the screen.
import { useEffect, useMemo, useState } from 'react';
import { Wallpaper } from './Wallpaper';
import { NotificationCenter } from './Taskbar';
import { WindowLayer } from '@/components/windows/Window';
import { Icon } from '@/components/Icon';
import { APPS, appById } from '@/data/apps';
import { launch } from '@/services/launch';
import { backAction, foregroundId, recents } from '@/services/phoneLogic';
import { unreadCount } from '@/services/notifLogic';
import { wallpaperFor } from '@/services/desks';
import { fmtClock, useClock } from '@/hooks/useClock';
import { useSystem } from '@/store/systemStore';
import { useWindows } from '@/store/windowStore';
import { cls } from '@/services/util';

const DOCK = ['explorer', 'player', 'gallery', 'settings'];

export function PhoneShell() {
  const settings = useSystem((s) => s.settings);
  const unread = useSystem((s) => unreadCount(s.history));
  const wins = useWindows((s) => s.windows);
  const activeId = useWindows((s) => s.activeId);
  const desk = useWindows((s) => s.desk);
  const [shade, setShade] = useState(false);
  const [showRecents, setShowRecents] = useState(false);
  const now = useClock();
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const u = () => setOnline(true);
    const d = () => setOnline(false);
    window.addEventListener('online', u);
    window.addEventListener('offline', d);
    return () => {
      window.removeEventListener('online', u);
      window.removeEventListener('offline', d);
    };
  }, []);

  const fg = foregroundId(wins, activeId, desk);
  const list = useMemo(() => recents(wins, desk), [wins, desk]);
  const overlay = shade || showRecents;
  const home = () => {
    setShade(false);
    setShowRecents(false);
    useWindows.getState().minimizeAll();
  };
  const back = () => {
    const a = backAction({ overlay, foreground: !!fg });
    if (a === 'close-overlay') {
      setShade(false);
      setShowRecents(false);
    } else if (a === 'go-home') useWindows.getState().minimizeAll();
  };
  // Hardware/gesture Back (Esc on keyboards) mirrors the on-screen button.
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && !useSystem.getState().palette && !useSystem.getState().startOpen && back();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });
  const open = (id: string) => {
    launch(id);
    setShowRecents(false);
  };

  return (
    <main className="phone" data-testid="phone-shell" data-view={fg ? 'app' : 'home'}>
      <Wallpaper id={wallpaperFor(settings, desk)} />
      <header className="ph-status" aria-label="Status bar">
        <span className="ph-time">{fmtClock(now)}</span>
        <button className="ph-shade-btn" onClick={() => { setShowRecents(false); setShade((v) => !v); }} aria-expanded={shade} aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`} data-testid="ph-notif">
          <Icon name="bell" size={16} />
          {unread > 0 && <b className="ph-badge">{unread > 9 ? '9+' : unread}</b>}
          {settings.dnd && <span aria-hidden="true">☾</span>}
        </button>
        <span className="ph-net" role="status">{online ? 'ONLINE' : 'OFFLINE'}</span>
      </header>

      {!fg && (
        <section className="ph-home" aria-label="Home screen">
          <div className="ph-clock" aria-hidden="true">
            <div className="ph-big">{fmtClock(now)}</div>
            <div className="ph-sub jp">初音ミク · MIKU OS</div>
          </div>
          <button className="ph-search" onClick={() => useSystem.getState().setPalette(true)} data-testid="ph-search">
            <Icon name="search" size={16} /> Search apps, files, settings…
          </button>
          <div className="ph-grid" role="list" aria-label="Apps">
            {APPS.map((a) => (
              <button key={a.id} role="listitem" className="ph-app" data-icon={a.id} onClick={() => open(a.id)}>
                <span className="ph-ico"><Icon name={a.icon} size={30} /></span>
                <span className="ph-name">{a.title}</span>
              </button>
            ))}
          </div>
          <nav className="ph-dock" aria-label="Dock">
            {DOCK.map((id) => (
              <button key={id} className="ph-app" aria-label={appById(id)?.title} onClick={() => open(id)}>
                <span className="ph-ico"><Icon name={appById(id)?.icon ?? 'file'} size={28} /></span>
              </button>
            ))}
          </nav>
        </section>
      )}

      <WindowLayer />

      {shade && (
        <div className="ph-overlay" data-testid="ph-shade">
          <NotificationCenter onClose={() => setShade(false)} />
        </div>
      )}
      {showRecents && (
        <section className="ph-recents" aria-label="Recent apps" data-testid="ph-recents">
          {list.length === 0 && <p className="dim">No recent apps.</p>}
          <div className="ph-cards">
            {list.map((w) => {
              const app = appById(w.appId);
              return (
                <div key={w.id} className={cls('ph-card', w.id === fg && 'cur')} data-card={w.appId}>
                  <button className="ph-card-open" onClick={() => { useWindows.getState().focus(w.id); setShowRecents(false); }} aria-label={`Open ${w.title}`}>
                    <Icon name={app?.icon ?? 'file'} size={34} />
                    <b>{w.title}</b>
                  </button>
                  <button className="ph-card-x" onClick={() => useWindows.getState().close(w.id)} aria-label={`Close ${w.title}`}>×</button>
                </div>
              );
            })}
          </div>
          {list.length > 0 && <button className="btn" onClick={() => list.forEach((w) => useWindows.getState().close(w.id))}>CLOSE ALL</button>}
        </section>
      )}

      <nav className="ph-nav" aria-label="Navigation">
        <button onClick={back} aria-label="Back" data-testid="ph-back"><Icon name="left" size={22} /></button>
        <button onClick={home} aria-label="Home" data-testid="ph-home"><Icon name="home" size={22} /></button>
        <button onClick={() => { setShade(false); setShowRecents((v) => !v); }} aria-label="Recent apps" aria-pressed={showRecents} data-testid="ph-recents-btn"><Icon name="recents" size={22} /></button>
      </nav>
    </main>
  );
}
