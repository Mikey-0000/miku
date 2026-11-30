import { useEffect, useMemo, useRef, useState } from 'react';
import type { AppProps } from '../AppView';
import { useFs } from '@/store/fsStore';
import { useWindows } from '@/store/windowStore';
import { basename, dirname, getNode, isHidden, list, uniqueName, walk } from '@/services/vfs';
import { Icon } from '@/components/Icon';
import { cls } from '@/services/util';

const DOCS = '/Documents';

export function Notepad({ windowId, props }: AppProps) {
  const root = useFs((s) => s.root);
  const ready = useFs((s) => s.ready);
  const initial = typeof props.path === 'string' ? props.path : '';
  const [path, setPath] = useState<string>(initial);
  const [text, setText] = useState('');
  const [status, setStatus] = useState<'saved' | 'saving' | 'error'>('saved');
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const area = useRef<HTMLTextAreaElement>(null);
  const loadedPath = useRef('');

  // Open a file requested through props (e.g. from Explorer / Terminal).
  useEffect(() => {
    if (typeof props.path === 'string' && props.path !== path) void switchTo(props.path);
  }, [props.path]);

  // Choose a default document once the file system has hydrated.
  useEffect(() => {
    if (!ready || path) return;
    const first = list(root, DOCS).find((e) => e.node.type === 'file');
    if (first) void switchTo(first.path);
  }, [ready]);

  const flush = () => {
    if (timer.current) clearTimeout(timer.current);
    if (dirty.current && loadedPath.current) {
      const ok = useFs.getState().write(loadedPath.current, textRef.current);
      setStatus(ok ? 'saved' : 'error');
      dirty.current = false;
    }
  };
  const textRef = useRef(text);
  textRef.current = text;

  useEffect(() => () => flush(), []);

  async function switchTo(p: string) {
    flush();
    const content = useFs.getState().read(p);
    loadedPath.current = p;
    setPath(p);
    setText(content ?? '');
    textRef.current = content ?? '';
    setStatus('saved');
    useWindows.getState().setTitle(windowId, `${basename(p)} — Notepad`);
  }

  const onChange = (v: string) => {
    setText(v);
    textRef.current = v;
    dirty.current = true;
    setStatus('saving');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, 450);
  };

  const files = useMemo(() => {
    const docs = (() => {
      try {
        return list(root, DOCS).filter((e) => e.node.type === 'file');
      } catch {
        return [];
      }
    })();
    const extra = path && dirname(path) !== DOCS && getNode(root, path) ? [{ name: basename(path), path, node: getNode(root, path)! }] : [];
    return [...extra, ...docs];
  }, [root, path]);

  const hiddenInDocs = useMemo(() => walk(root, DOCS).filter((e) => isHidden(e.name) && e.node.type === 'file').length, [root]);

  const create = () => {
    flush();
    const fs = useFs.getState();
    const name = uniqueName(fs.root, DOCS, 'Untitled', '.txt');
    const p = `${DOCS}/${name}`;
    if (fs.write(p, '')) void switchTo(p);
  };

  const rename = () => {
    if (!path) return;
    const next = window.prompt('Rename document', basename(path));
    if (!next || next === basename(path)) return;
    flush();
    const to = `${dirname(path)}/${next}`.replace('//', '/');
    if (useFs.getState().rename(path, to)) void switchTo(to);
  };

  const del = () => {
    if (!path) return;
    flush();
    if (!window.confirm(`Move “${basename(path)}” to the Trash?`)) return;
    useFs.getState().remove(path);
    loadedPath.current = '';
    setPath('');
    setText('');
    const next = list(useFs.getState().root, DOCS).find((e) => e.node.type === 'file');
    if (next) void switchTo(next.path);
  };

  const words = text.trim() ? text.trim().split(/\s+/).length : 0;

  return (
    <div className="np">
      <aside className="np-side" aria-label="Documents">
        <div className="np-actions">
          <button className="btn small primary" onClick={create}><Icon name="plus" size={12} /> New</button>
          <button className="btn small" onClick={rename} disabled={!path}>Rename</button>
          <button className="btn small danger" onClick={del} disabled={!path}>Delete</button>
        </div>
        <ul>
          {files.map((f) => (
            <li key={f.path}>
              <button className={cls('np-file', f.path === path && 'on')} onClick={() => void switchTo(f.path)} title={f.path}>
                <Icon name="file" size={14} /> {f.name}
              </button>
            </li>
          ))}
          {files.length === 0 && <li className="dim" style={{ padding: 8 }}>No documents yet.</li>}
        </ul>
        {hiddenInDocs > 0 && <div className="dim np-hint">…some files in Documents are hidden.</div>}
      </aside>
      <div className="np-main">
        <textarea
          ref={area}
          className="np-area"
          aria-label="Document text"
          spellCheck={false}
          value={text}
          disabled={!path}
          placeholder={path ? 'Start typing — saves automatically.' : 'Create or select a document.'}
          onChange={(e) => onChange(e.target.value)}
          onBlur={flush}
        />
        <div className="np-status">
          <span>{path || 'no file'}</span>
          <span>{words} words · {text.length} chars</span>
          <span className={cls('np-save', status)} aria-live="polite">{status === 'saved' ? '● saved' : status === 'saving' ? '○ saving…' : '✕ error'}</span>
        </div>
      </div>
    </div>
  );
}
