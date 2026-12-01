// Beatmap editor: play a track, tap D F J K (or the lanes) in time, then tidy, name and save the chart.
import { useEffect, useRef, useState } from 'react';
import { resolveTrackUrl, type TrackMeta } from '@/services/library';
import { quantize, shift, tidy, cleanName, type Beatmap } from '@/services/beatmapLogic';
import type { Lane } from '@/services/rhythm';
import { engine } from '@/services/audioEngine';
import { useSystem } from '@/store/systemStore';
import { uid, fmtTime } from '@/services/util';

const KEYS: Record<string, Lane> = { KeyD: 0, KeyF: 1, KeyJ: 2, KeyK: 3 };
const LABELS = ['D', 'F', 'J', 'K'];
type Stage = 'ready' | 'recording' | 'review';

export function BeatmapEditor({ track, bpm, onClose, onSave }: { track: TrackMeta; bpm: number; onClose: () => void; onSave: (m: Beatmap, play: boolean) => void }) {
  const [stage, setStage] = useState<Stage>('ready');
  const [raw, setRaw] = useState<Beatmap['notes']>([]);
  const [name, setName] = useState(`${track.title} chart`);
  const [snap, setSnap] = useState(0);
  const [nudge, setNudge] = useState(0);
  const [err, setErr] = useState('');
  const [dur, setDur] = useState(track.duration || 0);
  const [elapsed, setElapsed] = useState(0);
  const audio = useRef<HTMLAudioElement | null>(null);
  const notes = useRef<Beatmap['notes']>([]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const raf = useRef(0);
  const lit = useRef<number[]>([0, 0, 0, 0]);

  useEffect(() => () => { cancelAnimationFrame(raf.current); audio.current?.pause(); }, []);

  const tap = (lane: Lane) => {
    const a = audio.current;
    if (stage !== 'recording' || !a) return;
    notes.current.push({ t: Math.round(a.currentTime * 1000) / 1000, l: lane });
    lit.current[lane] = performance.now();
  };

  const stop = () => {
    cancelAnimationFrame(raf.current);
    audio.current?.pause();
    setRaw(tidy(notes.current));
    setStage('review');
  };

  const draw = () => {
    const c = canvas.current;
    const a = audio.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx || !a) return;
    const w = c.clientWidth;
    const h = c.clientHeight;
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const css = getComputedStyle(document.documentElement);
    const acc = css.getPropertyValue('--accent').trim() || '#39C5BB';
    const pink = css.getPropertyValue('--accent2').trim() || '#F58DB2';
    ctx.clearRect(0, 0, w, h);
    const lw = Math.min(80, w / 4.4);
    const x0 = (w - lw * 4) / 2;
    const hitY = h * 0.8;
    const t = a.currentTime;
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.fillRect(x0, 0, lw * 4, h);
    ctx.strokeStyle = acc;
    for (let i = 0; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(x0 + i * lw, 0); ctx.lineTo(x0 + i * lw, h); ctx.stroke(); }
    ctx.fillRect(x0, hitY - 1, lw * 4, 2);
    // recorded notes drift upward after you tap them
    for (const n of notes.current) {
      const y = hitY - (t - n.t) * 160;
      if (y < -10) continue;
      ctx.fillStyle = pink;
      ctx.fillRect(x0 + n.l * lw + 6, y - 7, lw - 12, 14);
    }
    const now = performance.now();
    for (let l = 0; l < 4; l++) {
      const k = Math.max(0, 1 - (now - lit.current[l]) / 200);
      if (k > 0) { ctx.fillStyle = `rgba(57,197,187,${0.35 * k})`; ctx.fillRect(x0 + l * lw, hitY - 60, lw, 80); }
      ctx.fillStyle = acc;
      ctx.font = '14px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(LABELS[l], x0 + l * lw + lw / 2, hitY + 28);
    }
    setElapsed(t);
    if (a.ended) return stop();
    raf.current = requestAnimationFrame(draw);
  };

  const begin = async () => {
    setErr('');
    engine().pause();
    const url = await resolveTrackUrl(track);
    if (!url) return setErr('That track could not be loaded.');
    const a = new Audio(url);
    a.volume = useSystem.getState().settings.volume;
    audio.current = a;
    notes.current = [];
    a.addEventListener('loadedmetadata', () => isFinite(a.duration) && setDur(a.duration), { once: true });
    const ok = await a.play().then(() => true, () => false);
    if (!ok) return setErr('Playback was blocked — click again.');
    setStage('recording');
    raf.current = requestAnimationFrame(draw);
  };

  useEffect(() => {
    if (stage !== 'recording') return;
    const k = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code in KEYS) { e.preventDefault(); tap(KEYS[e.code]); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); stop(); }
    };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  });

  const processed = () => tidy(shift(quantize(raw, bpm, snap), nudge / 1000));
  const build = (): Beatmap => ({ id: uid('map'), name: cleanName(name), bpm, dur: Math.round(dur), notes: processed() });

  return (
    <div className="ac menu be" data-testid="beatmap-editor">
      <h2>CHART EDITOR <span className="jp dim">譜面エディタ</span></h2>
      <p className="dim">Track: <b>{track.title}</b> · {bpm} BPM</p>
      {stage === 'ready' && (
        <>
          <p>Press <b>Record</b>, then tap <kbd>D</kbd> <kbd>F</kbd> <kbd>J</kbd> <kbd>K</kbd> along with the music (or tap the lanes). <kbd>Esc</kbd> stops.</p>
          <div className="st-row">
            <button className="btn primary big" onClick={() => void begin()} data-testid="record-start">● RECORD</button>
            <button className="btn" onClick={onClose}>Back</button>
          </div>
          {err && <p role="alert" style={{ color: 'var(--danger)' }}>{err}</p>}
        </>
      )}
      {stage === 'recording' && (
        <>
          <div className="be-stage">
            <canvas ref={canvas} className="be-canvas" aria-label="Recording lanes" role="img" />
            <div className="be-pads" aria-label="Lane pads">
              {LABELS.map((l, i) => (
                <button key={l} className="btn be-pad" data-lane={i} onPointerDown={(e) => { e.preventDefault(); tap(i as Lane); }} aria-label={`Lane ${l}`}>{l}</button>
              ))}
            </div>
          </div>
          <p role="status" data-testid="record-status">Recording… {notes.current.length} notes · {fmtTime(elapsed)} / {fmtTime(dur)}</p>
          <button className="btn danger" onClick={stop} data-testid="record-stop">■ STOP</button>
        </>
      )}
      {stage === 'review' && (
        <>
          <p data-testid="review-count">{raw.length} notes recorded → <b>{processed().length}</b> after tidy-up.</p>
          <label className="st-slider">Name <input className="input" value={name} maxLength={24} onChange={(e) => setName(e.target.value)} aria-label="Chart name" data-testid="map-name" /></label>
          <label className="st-slider">Snap to beat grid
            <select className="input" value={snap} onChange={(e) => setSnap(Number(e.target.value))} aria-label="Snap to beat grid" data-testid="map-snap">
              <option value={0}>Off</option><option value={1}>1 beat</option><option value={2}>1/2 beat</option><option value={4}>1/4 beat</option>
            </select>
          </label>
          <label className="st-slider">Shift all notes
            <input type="range" min={-200} max={200} step={10} value={nudge} onChange={(e) => setNudge(Number(e.target.value))} aria-label="Shift all notes" />
            <span>{nudge} ms</span>
          </label>
          <div className="st-row">
            <button className="btn primary" disabled={processed().length < 4} onClick={() => onSave(build(), false)} data-testid="map-save">Save chart</button>
            <button className="btn" disabled={processed().length < 4} onClick={() => onSave(build(), true)} data-testid="map-save-play">Save &amp; play it</button>
            <button className="btn" onClick={() => { setStage('ready'); setRaw([]); }}>Re-record</button>
            <button className="btn" onClick={onClose}>Discard</button>
          </div>
          {processed().length < 4 && <p className="dim">A chart needs at least 4 notes.</p>}
        </>
      )}
    </div>
  );
}
