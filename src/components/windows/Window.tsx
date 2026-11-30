import { memo, useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { useWindows, viewport } from '@/store/windowStore';
import { useSnap } from '@/store/snapStore';
import { snapZoneAt, DESK_COUNT } from '@/store/windowLogic';
import { appById } from '@/data/apps';
import { AppView } from '@/apps/AppView';
import { Icon } from '@/components/Icon';
import { cls } from '@/services/util';
import { playSfx } from '@/services/sfx';
import { openMenu } from '@/components/desktop/ContextMenu';

type Dir = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';
const HANDLES: Dir[] = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];
const isMobile = () => window.matchMedia('(max-width: 720px)').matches;

function WindowImpl({ id }: { id: string }) {
  const win = useWindows((s) => s.windows.find((w) => w.id === id));
  const active = useWindows((s) => s.activeId === id);
  const offDesk = useWindows((s) => {
    const w = s.windows.find((x) => x.id === id);
    return !!w && w.desk !== s.desk;
  });
  const { focus, minimize, toggleMaximize, close, move, resize } = useWindows.getState();
  const [dragging, setDragging] = useState(false);
  const [closing, setClosing] = useState(false);
  const [tween, setTween] = useState(false);
  const prevMax = useRef(win?.maximized ?? false);

  useEffect(() => {
    if (win && prevMax.current !== win.maximized) {
      prevMax.current = win.maximized;
      setTween(true);
      const t = setTimeout(() => setTween(false), 300);
      return () => clearTimeout(t);
    }
  }, [win?.maximized]);

  if (!win) return null;
  const app = appById(win.appId);

  const requestClose = () => {
    playSfx('close');
    setClosing(true);
    setTimeout(() => close(id), 140);
  };

  const startDrag = (e: RPointerEvent) => {
    if (e.button !== 0 || isMobile() || (e.target as HTMLElement).closest('.wbtns')) return;
    focus(id);
    const sx = e.clientX;
    const sy = e.clientY;
    let ox = win.x;
    let oy = win.y;
    let lifted = !(win.maximized || win.snapped);
    setDragging(true);
    const mv = (ev: PointerEvent) => {
      const st = useWindows.getState();
      if (!lifted) {
        // Dragging a snapped / maximised window pulls it back to its normal size under the pointer.
        if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 5) return;
        st.unsnap(id, ev.clientX, ev.clientY);
        const w = useWindows.getState().windows.find((x) => x.id === id);
        if (!w) return;
        ox = w.x - (ev.clientX - sx);
        oy = w.y - (ev.clientY - sy);
        lifted = true;
      }
      move(id, ox + ev.clientX - sx, oy + ev.clientY - sy);
      useSnap.getState().set(snapZoneAt(ev.clientX, ev.clientY, viewport()));
    };
    const up = (ev: PointerEvent) => {
      const zone = lifted ? snapZoneAt(ev.clientX, ev.clientY, viewport()) : null;
      useSnap.getState().set(null);
      if (zone && ev.type === 'pointerup') useWindows.getState().snap(id, zone);
      setDragging(false);
      window.removeEventListener('pointermove', mv);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  const startResize = (dir: Dir) => (e: RPointerEvent) => {
    if (e.button !== 0 || isMobile()) return;
    e.stopPropagation();
    focus(id);
    const sx = e.clientX;
    const sy = e.clientY;
    const o = { x: win.x, y: win.y, w: win.w, h: win.h };
    const vp = viewport();
    setDragging(true);
    const mv = (ev: PointerEvent) => {
      const dx = ev.clientX - sx;
      const dy = ev.clientY - sy;
      const r = { ...o };
      if (dir.includes('e')) r.w = o.w + dx;
      if (dir.includes('s')) r.h = o.h + dy;
      if (dir.includes('w')) {
        r.w = o.w - dx;
        r.x = o.x + dx;
      }
      if (dir.includes('n')) {
        r.h = o.h - dy;
        r.y = Math.max(0, o.y + dy);
        if (o.y + dy < 0) r.h = o.h + o.y;
      }
      r.w = Math.min(r.w, vp.w * 2);
      resize(id, r);
    };
    const up = () => {
      setDragging(false);
      window.removeEventListener('pointermove', mv);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  return (
    <section
      className={cls('win', offDesk && 'offdesk', active && 'active', win.minimized && 'min', win.maximized && 'max', dragging && 'dragging', closing && 'closing', tween && 'tween')}
      style={{ left: win.x, top: win.y, width: win.w, height: win.h, zIndex: win.z }}
      role="dialog"
      aria-label={win.title}
      aria-hidden={win.minimized || undefined}
      data-app={win.appId}
      data-win={id}
      onPointerDownCapture={() => !active && focus(id)}
    >
      <header
        className="titlebar"
        onPointerDown={startDrag}
        onDoubleClick={(e) => !(e.target as HTMLElement).closest('.wbtns') && toggleMaximize(id)}
        onContextMenu={(e) =>
          openMenu(e, [
            { label: win.maximized ? 'Restore' : 'Maximize', onSelect: () => toggleMaximize(id) },
            { label: 'Minimize', onSelect: () => minimize(id) },
            { separator: true },
            { label: 'Snap left', onSelect: () => useWindows.getState().snap(id, 'left') },
            { label: 'Snap right', onSelect: () => useWindows.getState().snap(id, 'right') },
            { separator: true },
            ...Array.from({ length: DESK_COUNT }, (_, d) => ({ label: `Move to Desktop ${d + 1}`, disabled: d === win.desk, onSelect: () => useWindows.getState().moveToDesk(id, d) })),
            { separator: true },
            { label: 'Close', onSelect: requestClose },
          ])
        }
      >
        <span className="ti">
          <Icon name={app?.icon ?? 'file'} size={16} />
        </span>
        <span className="tt">
          {win.title}
          {app && <small className="jp">{app.jp}</small>}
        </span>
        <div className="wbtns">
          <button className="wbtn" aria-label={`Minimize ${win.title}`} title="Minimize" onClick={() => { playSfx('minimize'); minimize(id); }}>
            <Icon name="minimize" size={14} />
          </button>
          <button className="wbtn maxbtn" aria-label={win.maximized ? `Restore ${win.title}` : `Maximize ${win.title}`} title={win.maximized ? 'Restore' : 'Maximize'} onClick={() => toggleMaximize(id)}>
            <Icon name={win.maximized ? 'restore' : 'maximize'} size={14} />
          </button>
          <button className="wbtn close" aria-label={`Close ${win.title}`} title="Close" onClick={requestClose}>
            <Icon name="close" size={14} />
          </button>
        </div>
      </header>
      <div className="win-body">
        <AppView appId={win.appId} windowId={id} props={win.props} />
      </div>
      {HANDLES.map((d) => (
        <div key={d} className={`rz ${d}`} onPointerDown={startResize(d)} aria-hidden="true" />
      ))}
    </section>
  );
}

export const Window = memo(WindowImpl);

export function WindowLayer() {
  const ids = useWindows((s) => s.windows.map((w) => w.id).join(','));
  return (
    <div className="windows-layer">
      {ids
        .split(',')
        .filter(Boolean)
        .map((id) => (
          <Window key={id} id={id} />
        ))}
    </div>
  );
}
