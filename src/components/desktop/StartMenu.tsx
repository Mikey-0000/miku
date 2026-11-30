import { useEffect, useMemo, useRef, useState, type KeyboardEvent as RKeyboardEvent } from 'react';
import { APPS } from '@/data/apps';
import { useSystem } from '@/store/systemStore';
import { useFs } from '@/store/fsStore';
import { Icon } from '@/components/Icon';
import { launch, openFile } from '@/services/launch';
import { walk, isHidden } from '@/services/vfs';
import { DEV_CREDIT, OS_NAME, OS_VERSION } from '@/config/credits';
import { playSfx } from '@/services/sfx';
import { cls } from '@/services/util';

export function StartMenu() {
  const setStartOpen = useSystem((s) => s.setStartOpen);
  const powerCycle = useSystem((s) => s.powerCycle);
  const setPhase = useSystem((s) => s.setPhase);
  const username = useSystem((s) => s.settings.username);
  const root = useFs((s) => s.root);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  const query = q.trim().toLowerCase();
  const apps = useMemo(
    () => APPS.filter((a) => !query || a.title.toLowerCase().includes(query) || a.jp.includes(query) || a.blurb.toLowerCase().includes(query)),
    [query],
  );
  const files = useMemo(
    () => (query ? walk(root).filter((e) => e.node.type === 'file' && !isHidden(e.name) && e.name.toLowerCase().includes(query)).slice(0, 5) : []),
    [query, root],
  );

  useEffect(() => {
    input.current?.focus();
    const away = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      if (!ref.current?.contains(t) && !t.closest('.start-btn')) setStartOpen(false);
    };
    window.addEventListener('pointerdown', away);
    return () => window.removeEventListener('pointerdown', away);
  }, [setStartOpen]);

  useEffect(() => setSel(0), [query]);

  const run = (idx: number) => {
    if (idx < apps.length) launch(apps[idx].id);
    else if (files[idx - apps.length]) openFile(files[idx - apps.length].path);
    setStartOpen(false);
  };

  const onKey = (e: RKeyboardEvent) => {
    const n = apps.length + files.length;
    if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => (s + 1) % Math.max(1, n)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => (s - 1 + n) % Math.max(1, n)); }
    else if (e.key === 'Enter') { e.preventDefault(); run(sel); }
  };

  return (
    <div className="start" ref={ref} role="menu" aria-label="Start menu" data-testid="start-menu" onKeyDown={onKey}>
      <div className="main">
        <input
          ref={input}
          className="input"
          placeholder="Search apps and files…"
          aria-label="Search apps and files"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <div className="apps">
          {apps.map((a, i) => (
            <button key={a.id} role="menuitem" className={cls('app-row', sel === i && 'sel')} onClick={() => run(i)} data-launch={a.id}>
              <Icon name={a.icon} size={22} />
              <span>
                {a.title} <span className="jp dim">{a.jp}</span>
                <small>{a.blurb}</small>
              </span>
            </button>
          ))}
          {files.map((f, i) => (
            <button key={f.path} role="menuitem" className={cls('app-row', sel === apps.length + i && 'sel')} onClick={() => run(apps.length + i)}>
              <Icon name="file" size={22} />
              <span>{f.name}<small>{f.path}</small></span>
            </button>
          ))}
          {apps.length + files.length === 0 && <div className="dim file-hit">No matches.</div>}
        </div>
      </div>
      <div className="side">
        <div className="user">
          <div className="avatar">{username.slice(0, 1).toUpperCase()}</div>
          <div>
            {username}
            <div className="dim" style={{ fontSize: '0.8em' }}>local user</div>
          </div>
        </div>
        <button className="btn" onClick={() => { launch('settings'); setStartOpen(false); }}>⚙ Settings</button>
        <button className="btn" onClick={() => { setPhase('lock'); playSfx('click'); }}>🔒 Lock</button>
        <div className="grow" />
        <button className="btn" onClick={() => powerCycle('reboot')}>↻ Restart</button>
        <button className="btn danger" onClick={() => powerCycle('shutdown')}>⏻ Shut down</button>
        <div className="credit">{OS_NAME} {OS_VERSION}<br />developer credit {DEV_CREDIT}</div>
      </div>
    </div>
  );
}
