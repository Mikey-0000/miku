import { useEffect, useMemo, useRef, useState, type MouseEvent as RMouseEvent } from 'react';
import { spawnBurst } from '@/services/fx';
import { prefersReducedMotion } from '@/services/motion';
import { Wallpaper } from './Wallpaper';
import { Widgets } from './Widgets';
import { useWidgets, WIDGET_LABEL, SINGLETON, type WidgetKind } from '@/store/widgetStore';
import { useWindows, viewport } from '@/store/windowStore';
import { useToys } from '@/store/toyStore';
import { useSnap } from '@/store/snapStore';
import { snapRect } from '@/store/windowLogic';
import { wallpaperFor, setWallpaperHere } from '@/services/desks';
import { addImage } from '@/services/images';
import { usePlayer } from '@/store/playerStore';
import { useAch } from '@/store/achStore';
import { WindowLayer } from '@/components/windows/Window';
import { Icon } from '@/components/Icon';
import { Companion } from './Companion';
import { openMenu } from './ContextMenu';
import { APPS, DESKTOP_APPS, appById } from '@/data/apps';
import { THEMES } from '@/data/catalog';
import { useSystem } from '@/store/systemStore';
import { useFs } from '@/store/fsStore';
import { launch, openFile } from '@/services/launch';
import { list, uniqueName } from '@/services/vfs';
import { OS_JP } from '@/config/credits';
import { cls } from '@/services/util';

export function Desktop() {
  const settings = useSystem((s) => s.settings);
  const desk = useWindows((s) => s.desk);
  const wallpaper = wallpaperFor(settings, desk);
  const widgets = useWidgets((s) => s.widgets);
  const snapZone = useSnap((s) => s.zone);
  const [dropping, setDropping] = useState(false);
  const root = useFs((s) => s.root);
  const [sel, setSel] = useState<string>('');
  const [bump, setBump] = useState(0);
  const parallax = useSystem((s) => s.settings.parallax);
  const ref = useRef<HTMLElement>(null);

  // Parallax: pointer position → CSS variables (-1..1), throttled with rAF.
  useEffect(() => {
    const el = ref.current;
    if (!el || !parallax || prefersReducedMotion()) return;
    let raf = 0;
    const move = (e: PointerEvent) => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        el.style.setProperty('--px', ((e.clientX / window.innerWidth) * 2 - 1).toFixed(3));
        el.style.setProperty('--py', ((e.clientY / window.innerHeight) * 2 - 1).toFixed(3));
      });
    };
    window.addEventListener('pointermove', move);
    return () => {
      window.removeEventListener('pointermove', move);
      cancelAnimationFrame(raf);
    };
  }, [parallax]);

  const fileEntries = useMemo(() => {
    try {
      return list(root, '/Desktop', false);
    } catch {
      return [];
    }
  }, [root]);

  const touch = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;

  // Drop an image → wallpaper; drop audio → import and play.
  const onDrop = async (e: DragEvent) => {
    e.preventDefault();
    setDropping(false);
    const files = Array.from(e.dataTransfer?.files ?? []);
    const sys = useSystem.getState();
    const img = files.find((f) => f.type.startsWith('image/'));
    const audio = files.filter((f) => f.type.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|flac|aac)$/i.test(f.name));
    if (img) {
      const rec = await addImage(img);
      if (rec) {
        useAch.getState().bump('drops');
        setWallpaperHere(`img:${rec.id}`);
        sys.notify('Wallpaper set', `${rec.name} (also saved in Gallery).`, 'success');
      }
    }
    if (audio.length) {
      const pl = usePlayer.getState();
      const before = new Set(pl.tracks.map((t) => t.id));
      const n = await pl.importFiles(audio);
      const fresh = usePlayer.getState().tracks.find((t) => !before.has(t.id));
      if (n) useAch.getState().bump('drops');
      if (n && fresh) void usePlayer.getState().playTrack(fresh.id);
    }
    if (!img && !audio.length && files.length) sys.notify('Unsupported file', 'Drop an image to set a wallpaper or audio to play it.', 'warn');
  };

  const newItem = (kind: 'dir' | 'file') => {
    const fs = useFs.getState();
    if (kind === 'dir') fs.mkdir(`/Desktop/${uniqueName(fs.root, '/Desktop', 'New Folder')}`);
    else fs.write(`/Desktop/${uniqueName(fs.root, '/Desktop', 'New Document', '.txt')}`, '');
  };

  const desktopMenu = (e: RMouseEvent) => {
    const { setTheme, setSetting } = useSystem.getState();
    openMenu(e, [
      { label: 'New Folder', onSelect: () => newItem('dir') },
      { label: 'New Text Document', onSelect: () => newItem('file') },
      { separator: true },
      { label: 'Open Terminal', onSelect: () => launch('terminal') },
      { label: 'Change Wallpaper…', onSelect: () => launch('settings', { tab: 'wallpaper' }) },
      { label: 'Refresh Wallpaper', onSelect: () => setBump((b) => b + 1) },
      { label: 'Miku Slideshow wallpaper', onSelect: () => setWallpaperHere('slideshow') },
      { label: 'Concert Mode', onSelect: () => useSystem.getState().setStage(true) },
      { label: 'Drop a leek here 🥬', onSelect: () => useToys.getState().drop(e.clientX, e.clientY, window.innerWidth) },
      { separator: true },
      { label: 'WIDGETS', header: true },
      ...(['clock', 'mood', 'viz', 'notes'] as WidgetKind[]).map((k) => ({
        label: SINGLETON.includes(k) ? `${widgets.some((w) => w.kind === k) ? '✓ ' : ''}${WIDGET_LABEL[k]}` : `+ ${WIDGET_LABEL[k]}`,
        onSelect: () => (SINGLETON.includes(k) ? useWidgets.getState().toggle(k) : useWidgets.getState().add(k, { x: e.clientX, y: e.clientY })),
      })),
      { separator: true },
      { label: 'THEME', header: true },
      ...THEMES.map((t) => ({ label: t.name, onSelect: () => setTheme(t.id) })),
      { separator: true },
      { label: useSystem.getState().settings.companion ? 'Hide companion' : 'Show companion', onSelect: () => setSetting('companion', !useSystem.getState().settings.companion) },
      { label: 'Keyboard shortcuts', onSelect: () => useSystem.getState().setShowShortcuts(true) },
    ]);
  };

  return (
    <main
      ref={ref}
      className="desktop"
      data-testid="desktop"
      data-parallax={parallax && !prefersReducedMotion() ? 'on' : 'off'}
      onContextMenu={desktopMenu}
      onDragOver={(e) => { e.preventDefault(); if (!dropping) setDropping(true); }}
      onDragLeave={(e) => e.currentTarget === e.target && setDropping(false)}
      onDrop={(e) => void onDrop(e as unknown as DragEvent)}
      onPointerDown={(e) => {
        setSel('');
        useSystem.getState().setStartOpen(false);
        // Click-to-react: clicking the bare wallpaper spawns notes / leeks / sparkles.
        if (useSystem.getState().settings.sparkles && (e.target as HTMLElement).closest('.wallpaper')) { spawnBurst(e.clientX, e.clientY); useAch.getState().bump('sparkles'); }
      }}
    >
      <Wallpaper key={bump} id={wallpaper} />
      <div className="brand" aria-hidden="true">
        <div className="zero-one">01</div>
        <div className="jp-title jp">{OS_JP}</div>
        <div className="sub">VIRTUAL DIVA OS</div>
      </div>
      <div className="icons" role="list" aria-label="Desktop shortcuts">
        {DESKTOP_APPS.map((id) => {
          const app = appById(id)!;
          return (
            <button
              key={id}
              role="listitem"
              className={cls('d-icon', sel === id && 'sel')}
              data-icon={id}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => (touch ? launch(id) : setSel(id))}
              onDoubleClick={() => launch(id)}
              onKeyDown={(e) => e.key === 'Enter' && launch(id)}
              onContextMenu={(e) => openMenu(e, [{ label: 'Open', onSelect: () => launch(id) }])}
            >
              <Icon name={app.icon} size={36} />
              <span>
                {app.title}
                <small className="jp">{app.jp}</small>
              </span>
            </button>
          );
        })}
        {fileEntries.map((f) => (
          <button
            key={f.path}
            role="listitem"
            className={cls('d-icon', sel === f.path && 'sel')}
            data-icon={f.path}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => (touch ? (f.node.type === 'dir' ? launch('explorer', { path: f.path }) : openFile(f.path)) : setSel(f.path))}
            onDoubleClick={() => (f.node.type === 'dir' ? launch('explorer', { path: f.path }) : openFile(f.path))}
            onKeyDown={(e) => e.key === 'Enter' && (f.node.type === 'dir' ? launch('explorer', { path: f.path }) : openFile(f.path))}
            onContextMenu={(e) =>
              openMenu(e, [
                { label: 'Open', onSelect: () => (f.node.type === 'dir' ? launch('explorer', { path: f.path }) : openFile(f.path)) },
                { label: 'Delete', onSelect: () => useFs.getState().remove(f.path) },
              ])
            }
          >
            <Icon name={f.node.type === 'dir' ? 'folder' : 'file'} size={36} />
            <span>{f.name}</span>
          </button>
        ))}
      </div>
      <Widgets />
      <WindowLayer />
      <Companion />
    {snapZone && <div className="snap-preview" style={(() => { const r = snapRect(snapZone, viewport()); return { left: r.x, top: r.y, width: r.w, height: r.h }; })()} aria-hidden="true" />}
      {dropping && <div className="drop-hint" aria-hidden="true">DROP IMAGE → WALLPAPER · AUDIO → PLAY</div>}
    </main>
  );
}

export { APPS };
