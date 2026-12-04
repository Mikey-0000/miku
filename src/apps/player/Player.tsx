import { useSleep } from '@/store/sleepStore';
import { SLEEP_MINUTES, label as sleepLabel } from '@/services/sleepLogic';
import { useEffect, useRef, useState, type ChangeEvent, type DragEvent as RDragEvent, type MouseEvent as RMouseEvent } from 'react';
import type { AppProps } from '../AppView';
import { usePlayer } from '@/store/playerStore';
import { useSystem } from '@/store/systemStore';
import { Icon } from '@/components/Icon';
import { openMenu } from '@/components/desktop/ContextMenu';
import { Visualizer } from './Visualizer';
import { cls, fmtTime } from '@/services/util';
import { useAch } from '@/store/achStore';
import { loadLyrics, saveLrc, clearLrc } from '@/services/lyrics';
import { LyricsSync } from './LyricsSync';
import { activeLine, type LrcLine } from '@/services/lrc';

export function Player(_: AppProps) {
  const p = usePlayer();
  const volume = useSystem((s) => s.settings.volume);
  const setSetting = useSystem((s) => s.setSetting);
  const [view, setView] = useState<'library' | 'playlists' | 'lyrics'>('library');
  const [lyr, setLyr] = useState<{ lines: LrcLine[]; source: 'imported' | 'demo' } | null>(null);
  const lrcRef = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState(false);
  const [plId, setPlId] = useState('');
  const [over, setOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const track = p.tracks.find((t) => t.id === p.currentId);
  const pl = p.playlists.find((x) => x.id === plId);
  const shown = view === 'playlists' && pl ? pl.trackIds.map((id) => p.tracks.find((t) => t.id === id)).filter(Boolean) as typeof p.tracks : p.tracks;
  const dur = p.duration || track?.duration || 0;

  useEffect(() => {
    let alive = true;
    setLyr(null);
    if (p.currentId) void loadLyrics(p.currentId).then((l) => alive && setLyr(l));
    return () => { alive = false; };
  }, [p.currentId]);
  const lineIdx = lyr ? activeLine(lyr.lines, p.time) : -1;
  useEffect(() => {
    if (view === 'lyrics') {
      const k = document.querySelector<HTMLElement>('.kara');
      const n = k?.querySelector<HTMLElement>('.kl.now');
      if (k && n) k.scrollTo({ top: n.offsetTop - k.clientHeight / 2 + n.clientHeight / 2, behavior: 'smooth' });
    }
  }, [lineIdx, view]);
  const onLrc = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f || !p.currentId) return;
    const n = await saveLrc(p.currentId, await f.text());
    useSystem.getState().notify(n ? 'Lyrics imported' : 'No timestamps found', n ? `${n} synced lines attached to this track.` : 'Use an .lrc file with [mm:ss.xx] timestamps.', n ? 'success' : 'warn');
    setLyr(await loadLyrics(p.currentId));
  };

  const onFiles = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.length) void p.importFiles(e.target.files);
    e.target.value = '';
  };
  const onDrop = (e: RDragEvent) => {
    e.preventDefault();
    setOver(false);
    if (e.dataTransfer.files.length) void p.importFiles(e.dataTransfer.files);
  };

  const trackMenu = (e: RMouseEvent, id: string) => {
    const t = p.tracks.find((x) => x.id === id)!;
    openMenu(e, [
      { label: 'Play', onSelect: () => void p.playTrack(id, view === 'playlists' ? plId : '') },
      { label: 'ADD TO PLAYLIST', header: true },
      ...(p.playlists.length ? p.playlists.map((l) => ({ label: l.name, onSelect: () => p.addToPlaylist(l.id, id) })) : [{ label: '(no playlists yet)', disabled: true }]),
      ...(view === 'playlists' && pl ? [{ separator: true }, { label: 'Move up', onSelect: () => p.moveInPlaylist(pl.id, id, -1) }, { label: 'Move down', onSelect: () => p.moveInPlaylist(pl.id, id, 1) }, { label: 'Remove from this playlist', onSelect: () => p.removeFromPlaylist(pl.id, id) }] : []),
      ...(t.source === 'import' ? [{ separator: true }, { label: 'Delete imported track', onSelect: () => void p.removeTrack(id) }] : []),
    ]);
  };

  const sleep = useSleep((x) => x.mode);
  const [nowTick, setNowTick] = useState(() => Date.now());
  useEffect(() => {
    if (sleep.kind !== 'time') return;
    const id = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(id);
  }, [sleep.kind]);
  const sleepValue = sleep.kind === 'off' ? 'off' : sleep.kind === 'track' ? 'track' : String(sleep.minutes);

  return (
    <div className={cls('pl', over && 'over')} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={onDrop}>
      <div className="pl-top">
        <div className="pl-art">
          <div className={cls('vinyl', p.playing && 'spin')} aria-hidden="true">
            <i /><i /><i />
          </div>
          <img src={track?.art} alt={track ? `Album art for ${track.title}` : 'No album art'} className="cover" draggable={false} />
        </div>
        <div className="pl-info">
          <div className="pl-meta">
            <span className="tag accent">{track?.source === 'demo' ? 'ORIGINAL DEMO' : track ? 'IMPORTED' : 'NO TRACK'}</span>
            <h2 data-testid="track-title">{track?.title ?? 'Nothing selected'}</h2>
            <div className="dim">{track ? `${track.artist} — ${track.album}` : 'Pick a track or import audio'}</div>
          </div>
          <Visualizer playing={p.playing} />
        </div>
      </div>

      <div className="pl-timeline">
        <span>{fmtTime(p.time)}</span>
        <input type="range" min={0} max={Math.max(1, dur)} step={0.1} value={Math.min(p.time, dur || 0)} onChange={(e) => p.seek(Number(e.target.value))} aria-label="Seek" data-testid="seek" />
        <span>{fmtTime(dur)}</span>
      </div>
      <div className="pl-controls">
        <button className={cls('btn small', p.shuffle && 'on')} aria-pressed={p.shuffle} onClick={() => p.setShuffle(!p.shuffle)} title="Shuffle"><Icon name="shuffle" size={16} /></button>
        <button className="btn" onClick={() => void p.prev()} aria-label="Previous track"><Icon name="prev" size={16} /></button>
        <button className="btn primary big" onClick={() => void p.toggle()} aria-label={p.playing ? 'Pause' : 'Play'} data-testid="play"><Icon name={p.playing ? 'pause' : 'play'} size={20} /></button>
        <button className="btn" onClick={() => void p.next()} aria-label="Next track"><Icon name="next" size={16} /></button>
        <button className={cls('btn small', p.repeat !== 'off' && 'on')} onClick={p.cycleRepeat} aria-label={`Repeat: ${p.repeat}`} title={`Repeat: ${p.repeat}`}>
          <Icon name="repeat" size={16} />{p.repeat === 'one' ? '¹' : ''}
        </button>
        <label className="pl-sleep" title="Sleep timer">
          <span aria-hidden="true">🌙</span>
          <select value={sleepValue} onChange={(e) => { const v = e.target.value; useSleep.getState().set(v === 'off' || v === 'track' ? v : Number(v)); }} aria-label="Sleep timer" data-testid="sleep-select">
            <option value="off">Sleep: off</option>
            {SLEEP_MINUTES.map((m) => <option key={m} value={m}>{m} min</option>)}
            <option value="track">End of track</option>
          </select>
          {sleep.kind !== 'off' && <small className="dim" data-testid="sleep-label" aria-live="off">{sleepLabel(sleep, nowTick)}</small>}
        </label>
        <label className="pl-vol">
          <Icon name="volume" size={16} />
          <input type="range" min={0} max={1} step={0.01} value={volume} onChange={(e) => setSetting('volume', Number(e.target.value))} aria-label="Volume" />
        </label>
      </div>

      <div className="pl-lib">
        <div className="pl-tabs">
          <button className={cls('st-tab', view === 'library' && 'on')} onClick={() => setView('library')}>Library ({p.tracks.length})</button>
          <button className={cls('st-tab', view === 'playlists' && 'on')} onClick={() => setView('playlists')}>Playlists ({p.playlists.length})</button>
          <button className={cls('st-tab', view === 'lyrics' && 'on')} onClick={() => { setView('lyrics'); useAch.getState().flag('karaoke'); }} data-testid="lyrics-tab">Karaoke 歌詞</button>
          <span className="grow" />
          <button className="btn small primary" onClick={() => fileRef.current?.click()}><Icon name="upload" size={12} /> Import audio</button>
          <input ref={fileRef} type="file" accept="audio/*,.mp3,.wav,.ogg,.m4a,.flac,.aac" multiple hidden onChange={onFiles} data-testid="audio-input" />
        </div>
        {view === 'playlists' && (
          <div className="pl-pls">
            {p.playlists.map((l) => (
              <button key={l.id} className={cls('btn small', plId === l.id && 'on')} onClick={() => setPlId(l.id)} onContextMenu={(e) => openMenu(e, [{ label: 'Delete playlist', onSelect: () => { p.deletePlaylist(l.id); setPlId(''); } }])}>
                {l.name} ({l.trackIds.length})
              </button>
            ))}
            <button className="btn small" onClick={() => { const n = window.prompt('Playlist name', 'My playlist'); if (n) setPlId(p.createPlaylist(n)); }}><Icon name="plus" size={12} /> New</button>
            {pl && <button className="btn small" data-testid="pl-rename" onClick={() => { const n = window.prompt('Rename playlist', pl.name); if (n) p.renamePlaylist(pl.id, n); }}>Rename</button>}
            {pl && <button className="btn small danger" onClick={() => { p.deletePlaylist(pl.id); setPlId(''); }}>Delete</button>}
          </div>
        )}
        {view === 'lyrics' && (
          <div className="pl-lyrics" data-testid="lyrics">
            {editing && p.currentId ? (
              <LyricsSync trackId={p.currentId} existing={lyr?.source === 'imported' ? lyr.lines : []} seed={lyr?.lines ?? []} onCancel={() => setEditing(false)} onDone={() => { setEditing(false); void loadLyrics(p.currentId).then(setLyr); }} />
            ) : lyr ? (
              <>
                <div className="kara" aria-live="polite">
                  {lyr.lines.map((l, i) => (
                    <p key={i} className={cls('kl', i === lineIdx && 'now', i < lineIdx && 'past')} onClick={() => p.seek(l.t)}>{l.text || '♪'}</p>
                  ))}
                </div>
                <div className="pl-lrc-bar">
                  <span className="dim">{lyr.source === 'demo' ? 'Original demo lyrics, synced to the bar grid.' : 'Imported .lrc lyrics.'}</span>
                  <span className="grow" />
                  {lyr.source === 'imported' && <button className="btn small" onClick={() => void clearLrc(p.currentId).then(() => loadLyrics(p.currentId).then(setLyr))}>Remove</button>}
                  <button className="btn small" onClick={() => setEditing(true)} data-testid="lyrics-edit">Edit / sync</button>
                  <button className="btn small primary" onClick={() => lrcRef.current?.click()}>Import .lrc</button>
                </div>
              </>
            ) : (
              <div className="kara-empty">
                <p className="dim">No synced lyrics for this track.</p>
                <button className="btn primary" onClick={() => setEditing(true)} disabled={!p.currentId} data-testid="lyrics-edit">Write &amp; sync lyrics</button>
                <button className="btn" onClick={() => lrcRef.current?.click()} disabled={!p.currentId}>Import .lrc file</button>
                <p className="dim pl-note">LRC files contain lines like [00:12.50] your text. Lyrics stay on your device.</p>
              </div>
            )}
            <input ref={lrcRef} type="file" accept=".lrc,text/plain" hidden onChange={(e) => void onLrc(e)} data-testid="lrc-input" />
          </div>
        )}
        <ul className="pl-list" aria-label="Tracks" hidden={view === 'lyrics'}>
          {shown.map((t, i) => (
            <li key={t.id}>
              <button className={cls('pl-row', t.id === p.currentId && 'on')} onClick={() => void p.playTrack(t.id, view === 'playlists' ? plId : '')} onContextMenu={(e) => trackMenu(e, t.id)} data-track={t.id}>
                <span className="n">{String(i + 1).padStart(2, '0')}</span>
                <img src={t.art} alt="" />
                <span className="t">{t.title}<small className="dim">{t.artist}</small></span>
                <span className="d dim">{fmtTime(t.duration)}</span>
              </button>
            </li>
          ))}
          {shown.length === 0 && <li className="dim" style={{ padding: 12 }}>{view === 'playlists' ? 'Right-click a library track → Add to playlist.' : 'No tracks.'}</li>}
        </ul>
        <div className="dim pl-note">Drop audio files anywhere on this window. Imports stay on your device (IndexedDB). Demo tracks are original, synthesised in your browser.</div>
      </div>
    </div>
  );
}
