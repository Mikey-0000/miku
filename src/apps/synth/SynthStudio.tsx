// Synth Studio: a 16-step sequencer with Vocaloid-style voices, a playable keyboard, WAV export,
// and one-click "use as boot sound / notification sound".
import { useAch } from '@/store/achStore';
import { useBond } from '@/store/bondStore';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { AppProps } from '../AppView';
import { getCtx, getMaster } from '@/services/audioContext';
import { loadJSON, saveJSON } from '@/services/storage';
import { cls } from '@/services/util';
import { useSystem } from '@/store/systemStore';
import { encodeWav, fadeOut, normalize } from '@/services/wav';
import { saveCustomSound } from '@/services/bootSound';
import { playDrum, playNote } from '@/services/synthVoice';
import {
  DRUMS, KEY_MAP, MELODY_ROWS, NOTE_NAMES, SCALES, STEPS, VOICES, buildEvents, countCells, demoPattern, emptyPattern, loopSeconds, midiName, rowNotes, sanitize, stepEvents, stepSeconds, toggleCell, voiceById,
  type DrumId, type Pattern,
} from '@/services/synthLogic';

const KEY = 'miku-os:synth:v1';
const OFFLINE_RATE = 44100;

/** Renders the pattern to PCM in an OfflineAudioContext. `loops` repetitions plus a short tail. */
async function render(p: Pattern, loops: number): Promise<Float32Array[]> {
  const len = loopSeconds(p) * loops + 0.8;
  const Off = window.OfflineAudioContext ?? (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext }).webkitOfflineAudioContext;
  const ctx = new Off(2, Math.ceil(len * OFFLINE_RATE), OFFLINE_RATE);
  const master = ctx.createGain();
  master.gain.value = 0.9;
  master.connect(ctx.destination);
  const voice = voiceById(p.voice);
  for (const e of buildEvents(p, loops)) {
    if (e.kind === 'note') playNote(ctx, master, voice, e.midi, e.time + 0.02, e.dur);
    else playDrum(ctx, master, e.kind, e.time + 0.02);
  }
  const buf = await ctx.startRendering();
  return [buf.getChannelData(0), buf.getChannelData(1)];
}

const download = (blob: Blob, name: string) => {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
};

export function SynthStudio(_: AppProps) {
  const [p, setP] = useState<Pattern>(() => sanitize(loadJSON<unknown>(KEY, null)));
  const [playing, setPlaying] = useState(false);
  const [step, setStep] = useState(-1);
  const [busy, setBusy] = useState('');
  const [octShift, setOctShift] = useState(0);
  const [held, setHeld] = useState<number | null>(null);
  const pRef = useRef(p);
  pRef.current = p;
  const timer = useRef(0);
  const run = useRef(0); // bumped on every start/stop so late playhead updates from an old run are ignored
  const next = useRef({ step: 0, time: 0 });
  const notify = useSystem.getState().notify;

  useEffect(() => saveJSON(KEY, p), [p]);

  const edit = (fn: (q: Pattern) => Pattern) => setP((q) => fn(q));

  const stop = useCallback(() => {
    run.current++;
    window.clearInterval(timer.current);
    timer.current = 0;
    setPlaying(false);
    setStep(-1);
  }, []);
  useEffect(() => stop, [stop]);

  const play = () => {
    const ctx = getCtx();
    const master = getMaster();
    if (!ctx || !master) return notify('Audio unavailable', 'This browser blocked audio.', 'warn');
    next.current = { step: 0, time: ctx.currentTime + 0.06 };
    const myRun = ++run.current;
    setPlaying(true);
    const tick = () => {
      const q = pRef.current;
      const st = stepSeconds(q.bpm);
      while (next.current.time < ctx.currentTime + 0.14) {
        const s = next.current.step;
        const voice = voiceById(q.voice);
        for (const e of stepEvents(q, s)) {
          if (e.kind === 'note') playNote(ctx, master, voice, e.midi, next.current.time + e.offset, e.dur);
          else playDrum(ctx, master, e.kind, next.current.time + e.offset);
        }
        const when = next.current.time;
        window.setTimeout(() => run.current === myRun && setStep(s), Math.max(0, (when - ctx.currentTime) * 1000));
        next.current = { step: (s + 1) % STEPS, time: when + st };
      }
    };
    tick();
    timer.current = window.setInterval(tick, 25);
  };

  const audition = (midi: number) => {
    const ctx = getCtx();
    const master = getMaster();
    if (!ctx || !master) return;
    playNote(ctx, master, voiceById(p.voice), midi, ctx.currentTime + 0.01, 0.35);
  };

  // Computer-keyboard piano
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || t.closest('input, select, textarea')) return;
      if (!t.closest('.synth')) return;
      if (e.code in KEY_MAP) { e.preventDefault(); const m = 12 * (p.octave + 1 + octShift) + KEY_MAP[e.code]; setHeld(m); audition(m); }
      else if (e.code === 'Space') { e.preventDefault(); playing ? stop() : play(); }
      else if (e.key === 'z') setOctShift((o) => Math.max(-2, o - 1));
      else if (e.key === 'x') setOctShift((o) => Math.min(2, o + 1));
    };
    const up = () => setHeld(null);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  });

  const exportWav = async (loops: number, maxSec = 60): Promise<Blob> => {
    const ch = await render(p, loops);
    const cut = Math.min(ch[0].length, Math.floor(maxSec * OFFLINE_RATE));
    const out = fadeOut(normalize(ch.map((c) => c.slice(0, cut))), OFFLINE_RATE);
    return new Blob([encodeWav(out, OFFLINE_RATE) as BlobPart], { type: 'audio/wav' });
  };

  const doDownload = async () => {
    if (!countCells(p)) return notify('Nothing to export', 'Add a few notes first.', 'warn');
    setBusy('Rendering…');
    const blob = await exportWav(2);
    download(blob, `miku-loop-${p.bpm}bpm.wav`);
    useAch.getState().flag('composer');
    useBond.getState().award('synth');
    setBusy('');
    notify('Loop exported', `${(blob.size / 1024).toFixed(0)} KB WAV`, 'success');
  };
  const useAs = async (kind: 'boot' | 'ring') => {
    if (!countCells(p)) return notify('Nothing to use', 'Add a few notes first.', 'warn');
    setBusy('Rendering…');
    const blob = await exportWav(1, kind === 'boot' ? 4 : 2.5);
    await saveCustomSound(kind, blob);
    useAch.getState().flag('composer');
    useBond.getState().award('synth');
    useSystem.getState().setSetting(kind === 'boot' ? 'bootSound' : 'ringSound', 'custom');
    setBusy('');
    notify(kind === 'boot' ? 'Boot sound set' : 'Notification sound set', 'Your loop will play from now on. Change it in Settings → Sound.', 'success');
  };

  const notes = rowNotes(p);
  const base = 12 * (p.octave + 1 + octShift);
  const keys = Array.from({ length: 17 }, (_, i) => base + i);
  const isBlack = (m: number) => [1, 3, 6, 8, 10].includes(m % 12);

  return (
    <div className="synth" data-testid="synth" tabIndex={-1}>
      <div className="syn-bar">
        <button className={cls('btn', playing ? 'danger' : 'primary')} onClick={playing ? stop : play} aria-pressed={playing} data-testid="syn-play">{playing ? '■ Stop' : '▶ Play'}</button>
        <label>BPM <input type="range" min={60} max={200} value={p.bpm} onChange={(e) => edit((q) => ({ ...q, bpm: Number(e.target.value) }))} aria-label="Tempo" /> <b data-testid="syn-bpm">{p.bpm}</b></label>
        <label>Swing <input type="range" min={0} max={50} value={Math.round(p.swing * 100)} onChange={(e) => edit((q) => ({ ...q, swing: Number(e.target.value) / 100 }))} aria-label="Swing" /></label>
      </div>
      <div className="syn-bar">
        <label>Voice <select className="input" value={p.voice} onChange={(e) => { edit((q) => ({ ...q, voice: e.target.value })); }} aria-label="Voice preset" data-testid="syn-voice">{VOICES.map((v) => <option key={v.id} value={v.id}>{v.name} {v.jp}</option>)}</select></label>
        <label>Key <select className="input" value={p.root} onChange={(e) => edit((q) => ({ ...q, root: Number(e.target.value) }))} aria-label="Root note">{NOTE_NAMES.map((n, i) => <option key={n} value={i}>{n}</option>)}</select></label>
        <label>Scale <select className="input" value={p.scale} onChange={(e) => edit((q) => ({ ...q, scale: e.target.value }))} aria-label="Scale">{Object.entries(SCALES).map(([k, s]) => <option key={k} value={k}>{s.name}</option>)}</select></label>
        <label>Octave <select className="input" value={p.octave} onChange={(e) => edit((q) => ({ ...q, octave: Number(e.target.value) }))} aria-label="Octave">{[2, 3, 4, 5].map((o) => <option key={o} value={o}>{o}</option>)}</select></label>
      </div>

      <div className="syn-grid" role="grid" aria-label="Step sequencer" data-testid="syn-grid">
        {Array.from({ length: MELODY_ROWS }, (_, i) => MELODY_ROWS - 1 - i).map((r) => (
          <div className="syn-row" role="row" key={r}>
            <span className="syn-label" role="rowheader">{midiName(notes[r])}</span>
            {p.melody[r].map((on, s) => (
              <button key={s} role="gridcell" className={cls('syn-cell', on && 'on', step === s && 'now', s % 4 === 0 && 'beat')} aria-pressed={on} aria-label={`${midiName(notes[r])} step ${s + 1}`} data-cell={`m${r}-${s}`} onClick={() => edit((q) => toggleCell(q, 'melody', r, s))} />
            ))}
          </div>
        ))}
        {DRUMS.map((d: DrumId) => (
          <div className="syn-row drum" role="row" key={d}>
            <span className="syn-label" role="rowheader">{d}</span>
            {p.drums[d].map((on, s) => (
              <button key={s} role="gridcell" className={cls('syn-cell', on && 'on', step === s && 'now', s % 4 === 0 && 'beat')} aria-pressed={on} aria-label={`${d} step ${s + 1}`} data-cell={`${d}-${s}`} onClick={() => edit((q) => toggleCell(q, d, 0, s))} />
            ))}
          </div>
        ))}
      </div>

      <div className="syn-keys" aria-label="Keyboard — play with A W S E D F T G Y H U J K, Z / X change octave" role="group">
        {keys.map((m) => (
          <button key={m} className={cls('syn-key', isBlack(m) && 'black', held === m && 'down')} data-midi={m} aria-label={midiName(m)} onPointerDown={() => { setHeld(m); audition(m); }} onPointerUp={() => setHeld(null)} onPointerLeave={() => setHeld(null)}>
            {!isBlack(m) && m % 12 === 0 ? midiName(m) : ''}
          </button>
        ))}
      </div>
      <div className="syn-bar">
        <button className="btn" onClick={() => setOctShift((o) => Math.max(-2, o - 1))} aria-label="Keyboard octave down">Z −</button>
        <button className="btn" onClick={() => setOctShift((o) => Math.min(2, o + 1))} aria-label="Keyboard octave up">X +</button>
        <span className="dim">Play with A W S E D F T G Y H U J K</span>
        <span style={{ flex: 1 }} />
        <button className="btn small" onClick={() => edit(() => demoPattern())}>Demo</button>
        <button className="btn small" onClick={() => edit((q) => ({ ...emptyPattern(), bpm: q.bpm, root: q.root, octave: q.octave, scale: q.scale, voice: q.voice }))} data-testid="syn-clear">Clear</button>
      </div>
      <div className="syn-bar">
        <button className="btn" onClick={() => void doDownload()} data-testid="syn-export" disabled={!!busy}>⬇ Export WAV</button>
        <button className="btn" onClick={() => void useAs('boot')} data-testid="syn-boot" disabled={!!busy}>Use as boot sound</button>
        <button className="btn" onClick={() => void useAs('ring')} data-testid="syn-ring" disabled={!!busy}>Use as notification sound</button>
        <span className="dim" role="status">{busy || `${countCells(p)} notes · ${loopSeconds(p).toFixed(1)} s loop`}</span>
      </div>
    </div>
  );
}
