// Lyrics editor: type or paste lyrics, then tap along while the song plays to stamp each line.
import { useAch } from '@/store/achStore';
import { useBond } from '@/store/bondStore';
import { useEffect, useRef, useState } from 'react';
import { usePlayer } from '@/store/playerStore';
import { engine } from '@/services/audioEngine';
import { saveLrc } from '@/services/lyrics';
import { nudgeStamp, plainLines, stamp, startSync, syncComplete, syncedLines, tapStamp, toLrc, undoStamp, type LrcLine, type SyncState } from '@/services/lrc';
import { useSystem } from '@/store/systemStore';
import { cls } from '@/services/util';

/** `existing` = lyrics whose timing can be reused; `seed` = the text to start from (demo lyrics have no reusable timing). */
export function LyricsSync({ trackId, existing, seed, onDone, onCancel }: { trackId: string; existing: LrcLine[]; seed: LrcLine[]; onDone: () => void; onCancel: () => void }) {
  const p = usePlayer();
  const [text, setText] = useState(() => seed.map((l) => l.text).join('\n'));
  const [sync, setSync] = useState<SyncState | null>(null);
  const list = useRef<HTMLOListElement>(null);

  const begin = () => {
    const lines = plainLines(text);
    if (!lines.length) return;
    setSync(startSync(lines, existing));
  };
  const now = () => engine().el.currentTime;
  const tap = () => setSync((s) => (s ? tapStamp(s, now()) : s));

  useEffect(() => {
    if (!sync) return;
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest('input, textarea, select')) return;
      if (e.code === 'Space') { e.preventDefault(); e.stopPropagation(); tap(); }
      else if (e.key === 'Backspace') { e.preventDefault(); setSync((s) => (s ? undoStamp(s) : s)); }
    };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  }, [sync]);

  useEffect(() => {
    const el = list.current?.querySelector<HTMLElement>('li.cur');
    if (el && list.current) list.current.scrollTo({ top: el.offsetTop - list.current.clientHeight / 2, behavior: 'smooth' });
  }, [sync?.cursor]);

  const save = async () => {
    if (!sync) return;
    const lines = syncedLines(sync);
    const n = await saveLrc(trackId, toLrc(lines));
    useSystem.getState().notify(n ? 'Lyrics saved' : 'Nothing to save', n ? `${n} synced lines attached to this track.` : 'Tap at least one line first.', n ? 'success' : 'warn');
    if (n) {
      useAch.getState().flag('lyricist');
      useBond.getState().award('lyrics');
      onDone();
    }
  };
  const restart = async () => {
    p.seek(0);
    if (!p.playing) await p.toggle();
  };

  if (!sync)
    return (
      <div className="ly-edit" data-testid="lyrics-editor">
        <p className="dim">One lyric per line. Blank lines are ignored. Next you’ll tap along as the song plays.</p>
        <textarea className="input" rows={10} value={text} onChange={(e) => setText(e.target.value)} aria-label="Lyrics text" data-testid="lyrics-text" placeholder={'First line\nSecond line\n…'} />
        <div className="st-row">
          <button className="btn primary" disabled={!plainLines(text).length} onClick={begin} data-testid="lyrics-begin">Next: tap to sync →</button>
          <button className="btn" onClick={onCancel}>Cancel</button>
        </div>
      </div>
    );

  const done = syncComplete(sync);
  return (
    <div className="ly-edit" data-testid="lyrics-sync">
      <p>{done ? 'All lines stamped — nudge any that are off, then save.' : <>Press <kbd>Space</kbd> (or the big button) exactly when the highlighted line starts. <kbd>Backspace</kbd> undoes.</>}</p>
      <div className="st-row">
        <button className="btn" onClick={() => void restart()} data-testid="sync-restart">↺ Restart song</button>
        <button className="btn primary big" onClick={tap} disabled={done} data-testid="sync-tap">TAP</button>
        <button className="btn" onClick={() => setSync((s) => (s ? undoStamp(s) : s))} data-testid="sync-undo">Undo</button>
      </div>
      <ol className="ly-list" ref={list} aria-label="Lines to sync">
        {sync.texts.map((tx, i) => (
          <li key={i} className={cls(i === sync.cursor && 'cur', sync.stamps[i] !== null && 'done')} data-line={i}>
            <span className="ly-t">{sync.stamps[i] === null ? '—' : stamp(sync.stamps[i] as number)}</span>
            <span className="ly-tx">{tx}</span>
            <button className="btn small" aria-label={`Line ${i + 1} earlier`} disabled={sync.stamps[i] === null} onClick={() => setSync((s) => (s ? nudgeStamp(s, i, -0.1) : s))}>−</button>
            <button className="btn small" aria-label={`Line ${i + 1} later`} disabled={sync.stamps[i] === null} onClick={() => setSync((s) => (s ? nudgeStamp(s, i, 0.1) : s))}>+</button>
          </li>
        ))}
      </ol>
      <div className="st-row">
        <button className="btn primary" onClick={() => void save()} data-testid="sync-save" disabled={syncedLines(sync).length === 0}>Save lyrics</button>
        <button className="btn" onClick={() => setSync(null)}>← Edit text</button>
        <button className="btn" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}
