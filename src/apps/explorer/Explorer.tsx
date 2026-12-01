import { useEffect, useMemo, useRef, useState, type DragEvent as RDragEvent, type MouseEvent as RMouseEvent, type KeyboardEvent as RKeyboardEvent } from 'react';
import type { AppProps } from '../AppView';
import { useFs } from '@/store/fsStore';
import { useWindows } from '@/store/windowStore';
import { Icon } from '@/components/Icon';
import { openMenu } from '@/components/desktop/ContextMenu';
import { basename, dirname, getNode, isHidden, list, split, uniqueName, type Entry } from '@/services/vfs';
import { launch, openFile } from '@/services/launch';
import { cls, fmtBytes } from '@/services/util';
import { idbGet } from '@/services/idb';
import { playSfx } from '@/services/sfx';
import type { StoredImage } from '@/components/desktop/Wallpaper';

const DRAG_TYPE = 'application/x-miku-path';

/** Right-hand preview: text excerpt, imported image, or basic facts. */
function PreviewPane({ entry }: { entry: Entry | undefined }) {
  const [img, setImg] = useState('');
  const ref = entry?.node.type === 'file' ? entry.node.ref : undefined;
  useEffect(() => {
    setImg('');
    if (!ref || ref.store !== 'images') return;
    let url = '';
    let dead = false;
    void idbGet<StoredImage>('images', ref.key).then((r) => {
      if (dead || !r?.blob) return;
      url = URL.createObjectURL(r.blob);
      setImg(url);
    });
    return () => {
      dead = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [ref?.store, ref?.key]);
  if (!entry) return <aside className="fx-preview dim" aria-label="Preview">Select a file to preview it.</aside>;
  const n = entry.node;
  return (
    <aside className="fx-preview" aria-label="Preview" data-testid="fx-preview">
      <b className="pv-name">{entry.name}</b>
      <small className="dim">{n.type === 'dir' ? `${Object.keys(n.children).length} items` : fmtBytes(new Blob([n.content]).size)} · {new Date(n.mtime).toLocaleString()}</small>
      {n.type === 'file' && img && <img className="pv-img" src={img} alt={`Preview of ${entry.name}`} />}
      {n.type === 'file' && !ref && <pre className="pv-text">{n.content.slice(0, 1500) || '(empty file)'}{n.content.length > 1500 ? '\n…' : ''}</pre>}
      {n.type === 'file' && ref?.store === 'tracks' && <p className="dim">Audio file — open it in MIKU Player.</p>}
      {n.origin && <small className="dim">Originally in {dirname(n.origin)}</small>}
    </aside>
  );
}

const PLACES = [
  ['/', 'This PC'],
  ['/Desktop', 'Desktop'],
  ['/Documents', 'Documents'],
  ['/Music', 'Music'],
  ['/Pictures', 'Pictures'],
  ['/System', 'System'],
  ['/Trash', 'Trash'],
] as const;

export function Explorer({ windowId, props }: AppProps) {
  const root = useFs((s) => s.root);
  const [path, setPath] = useState(typeof props.path === 'string' ? props.path : '/');
  const [hidden, setHidden] = useState(false);
  const [grid, setGrid] = useState(true);
  const [sel, setSel] = useState('');
  const [renaming, setRenaming] = useState('');
  const [addr, setAddr] = useState(path);
  const [preview, setPreview] = useState(false);
  const [dropOn, setDropOn] = useState('');
  const history = useRef<string[]>([]);

  useEffect(() => {
    if (typeof props.path === 'string' && props.path !== path) go(props.path);
  }, [props.path]);

  const node = getNode(root, path);
  const valid = node?.type === 'dir';
  const entries = useMemo<Entry[]>(() => {
    try {
      return valid ? list(root, path, hidden) : [];
    } catch {
      return [];
    }
  }, [root, path, hidden, valid]);

  useEffect(() => {
    useWindows.getState().setTitle(windowId, `${basename(path) || 'This PC'} — My Files`);
    setAddr(path);
  }, [path, windowId]);

  function go(p: string) {
    const n = getNode(useFs.getState().root, p);
    if (!n || n.type !== 'dir') {
      useFs.getState().apply(() => {
        throw new Error(`Cannot open “${p}”`);
      });
      setAddr(path);
      return;
    }
    history.current.push(path);
    setPath(p);
    setSel('');
    setRenaming('');
  }

  const up = () => path !== '/' && go(dirname(path) || '/');
  const back = () => {
    const prev = history.current.pop();
    if (prev) {
      setPath(prev);
      setSel('');
    }
  };

  const open = (e: Entry) => (e.node.type === 'dir' ? go(e.path) : openFile(e.path));

  const newFolder = () => {
    const fs = useFs.getState();
    const name = uniqueName(fs.root, path, 'New Folder');
    if (fs.mkdir(`${path === '/' ? '' : path}/${name}`)) {
      setSel(`${path === '/' ? '' : path}/${name}`);
      setRenaming(`${path === '/' ? '' : path}/${name}`);
    }
  };
  const newFile = () => {
    const fs = useFs.getState();
    const name = uniqueName(fs.root, path, 'New Document', '.txt');
    const p = `${path === '/' ? '' : path}/${name}`;
    if (fs.write(p, '')) {
      setSel(p);
      setRenaming(p);
    }
  };
  const del = (p: string) => {
    if (p.startsWith('/Trash/') && !window.confirm(`Permanently delete “${basename(p)}”? This cannot be undone.`)) return;
    useFs.getState().remove(p);
    setSel('');
  };
  const restore = (p: string) => {
    const to = useFs.getState().restore(p);
    if (to) {
      playSfx('click');
      setSel('');
    }
  };
  /** Drag-and-drop target handlers for a folder path. */
  const dropProps = (target: string) => ({
    onDragOver: (e: RDragEvent) => {
      if (!e.dataTransfer.types.includes(DRAG_TYPE)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      setDropOn(target);
    },
    onDragLeave: () => setDropOn((d) => (d === target ? '' : d)),
    onDrop: (e: RDragEvent) => {
      const from = e.dataTransfer.getData(DRAG_TYPE);
      setDropOn('');
      if (!from) return;
      e.preventDefault();
      e.stopPropagation();
      const fs = useFs.getState();
      // Dropping onto /Trash is a delete (with restore info); anything else is a move.
      if (target === '/Trash') fs.remove(from);
      else fs.move(from, target);
      setSel('');
    },
  });
  const commitRename = (p: string, name: string) => {
    setRenaming('');
    const next = name.trim();
    if (!next || next === basename(p)) return;
    useFs.getState().rename(p, `${dirname(p) === '/' ? '' : dirname(p)}/${next}`);
    setSel(`${dirname(p) === '/' ? '' : dirname(p)}/${next}`);
  };

  const itemMenu = (e: RMouseEvent, en: Entry) => {
    setSel(en.path);
    openMenu(e, [
      { label: 'Open', onSelect: () => open(en) },
      ...(en.node.type === 'file' ? [{ label: 'Open in Notepad', onSelect: () => launch('notepad', { path: en.path }) }] : []),
      ...(en.path.startsWith('/Trash/') ? [{ label: 'Restore', onSelect: () => restore(en.path) }] : []),
      { label: 'Rename', onSelect: () => setRenaming(en.path) },
      { label: en.path.startsWith('/Trash/') ? 'Delete permanently' : 'Move to Trash', onSelect: () => del(en.path) },
    ]);
  };
  const bgMenu = (e: RMouseEvent) =>
    openMenu(e, [
      { label: 'New Folder', onSelect: newFolder },
      { label: 'New Text Document', onSelect: newFile },
      { separator: true },
      { label: hidden ? 'Hide hidden files' : 'Show hidden files', onSelect: () => setHidden(!hidden) },
      ...(path === '/Trash' ? [{ label: 'Empty Trash', onSelect: () => useFs.getState().emptyTrash() }] : []),
    ]);

  const onKey = (e: RKeyboardEvent) => {
    if ((e.target as HTMLElement).tagName === 'INPUT') return;
    if (e.key === 'F2' && sel) setRenaming(sel);
    else if (e.key === 'Delete' && sel) del(sel);
    else if (e.key === 'Backspace') up();
    else if (e.key === 'Enter' && sel) {
      const en = entries.find((x) => x.path === sel);
      if (en) open(en);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const i = entries.findIndex((x) => x.path === sel);
      const d = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1;
      const n = entries[Math.min(entries.length - 1, Math.max(0, i + d))];
      if (n) setSel(n.path);
    }
  };

  const crumbs = ['/', ...split(path)].map((seg, i, arr) => ({ label: i === 0 ? 'This PC' : seg, to: '/' + arr.slice(1, i + 1).join('/') }));

  return (
    <div className="fx" onKeyDown={onKey}>
      <div className="fx-bar">
        <button className="btn small" onClick={back} aria-label="Back" disabled={history.current.length === 0}><Icon name="left" size={14} /></button>
        <button className="btn small" onClick={up} aria-label="Up one level" disabled={path === '/'}><Icon name="up" size={14} /></button>
        <form className="fx-addr" onSubmit={(e) => { e.preventDefault(); go(addr.startsWith('/') ? addr : '/' + addr); }}>
          <input className="input" aria-label="Address" value={addr} onChange={(e) => setAddr(e.target.value)} />
        </form>
        <button className="btn small" onClick={newFolder} title="New folder"><Icon name="plus" size={14} /> Folder</button>
        <button className="btn small" onClick={newFile} title="New text document"><Icon name="plus" size={14} /> File</button>
        <button className={cls('btn small', hidden && 'on')} onClick={() => setHidden(!hidden)} aria-pressed={hidden} title="Show hidden files"><Icon name="eye" size={14} /></button>
        <button className={cls('btn small', preview && 'on')} onClick={() => setPreview(!preview)} aria-pressed={preview} aria-label="Preview pane" title="Preview pane" data-testid="fx-preview-toggle"><Icon name="eye" size={14} /> Preview</button>
        <button className="btn small" onClick={() => setGrid(!grid)} aria-label={grid ? 'List view' : 'Grid view'}><Icon name={grid ? 'list' : 'grid'} size={14} /></button>
      </div>
      <div className="fx-body">
        <nav className="fx-side" aria-label="Places">
          {PLACES.map(([p, label]) => (
            <button key={p} className={cls('fx-place', path === p && 'on', dropOn === p && 'drop')} onClick={() => go(p)} data-place={p} {...dropProps(p)}>
              <Icon name={p === '/Trash' ? 'trash' : 'folder'} size={14} /> {label}
            </button>
          ))}
        </nav>
        <div className={cls('fx-main', dropOn === path && 'drop')} tabIndex={0} onContextMenu={bgMenu} {...dropProps(path)} onPointerDown={() => setSel('')} role="listbox" aria-label={`Contents of ${path}`}>
          <div className="fx-crumbs">
            {crumbs.map((c, i) => (
              <span key={c.to}>
                {i > 0 && ' › '}
                <button className={cls('link', dropOn === c.to && 'drop')} onClick={() => go(c.to)} {...dropProps(c.to)}>{c.label}</button>
              </span>
            ))}
          </div>
          {!valid && <div className="dim" style={{ padding: 16 }}>This folder no longer exists.</div>}
          <div className={cls('fx-items', grid ? 'grid' : 'list')}>
            {entries.map((en) => (
              <div
                key={en.path}
                role="option"
                aria-selected={sel === en.path}
                tabIndex={-1}
                className={cls('fx-item', sel === en.path && 'sel', isHidden(en.name) && 'ghost', dropOn === en.path && 'drop')}
                data-name={en.name}
                draggable={renaming !== en.path}
                onDragStart={(e) => { e.dataTransfer.setData(DRAG_TYPE, en.path); e.dataTransfer.effectAllowed = 'move'; setSel(en.path); }}
                {...(en.node.type === 'dir' ? dropProps(en.path) : {})}
                onPointerDown={(e) => { e.stopPropagation(); setSel(en.path); }}
                onDoubleClick={() => open(en)}
                onContextMenu={(e) => itemMenu(e, en)}
              >
                <Icon name={en.node.type === 'dir' ? 'folder' : 'file'} size={grid ? 32 : 16} />
                {renaming === en.path ? (
                  <input
                    className="input"
                    autoFocus
                    defaultValue={en.name}
                    aria-label="New name"
                    onFocus={(e) => e.currentTarget.select()}
                    onBlur={(e) => commitRename(en.path, e.target.value)}
                    onKeyDown={(e) => {
                      e.stopPropagation();
                      if (e.key === 'Enter') commitRename(en.path, e.currentTarget.value);
                      if (e.key === 'Escape') setRenaming('');
                    }}
                  />
                ) : (
                  <span className="name">{en.name}</span>
                )}
                {!grid && <span className="meta dim">{en.node.type === 'dir' ? `${Object.keys(en.node.children).length} items` : fmtBytes(new Blob([en.node.content]).size)}</span>}
                {!grid && <span className="meta dim">{new Date(en.node.mtime).toLocaleString()}</span>}
              </div>
            ))}
            {valid && entries.length === 0 && <div className="dim" style={{ padding: 16 }}>This folder is empty.{!hidden && ' (Hidden files are not shown.)'}</div>}
          </div>
        </div>
        {preview && <PreviewPane entry={entries.find((x) => x.path === sel)} />}
      </div>
      <div className="fx-status">
        <span>{entries.length} item{entries.length === 1 ? '' : 's'}</span>
        <span>{sel ? basename(sel) : ''}</span>
        {sel.startsWith('/Trash/') && <button className="btn small" onClick={() => restore(sel)} data-testid="fx-restore">Restore</button>}
        {path === '/Trash' && <button className="btn small danger" onClick={() => window.confirm('Permanently delete everything in the Trash?') && useFs.getState().emptyTrash()}>Empty Trash</button>}
      </div>
    </div>
  );
}
