import { DailyCard } from '@/components/DailyCard';
import { useBond } from '@/store/bondStore';
import { useAch } from '@/store/achStore';
import { useDaily } from '@/store/dailyStore';
import { arcadeMet } from '@/services/dailyLogic';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AppProps } from '../AppView';
import { usePlayer } from '@/store/playerStore';
import { useSystem } from '@/store/systemStore';
import { resolveTrackUrl, type TrackMeta } from '@/services/library';
import { RhythmGame, WINDOWS, comboMilestone, comboTier, generateChart, type Difficulty, type Judgement, type Lane } from '@/services/rhythm';
import { MIKU_PHOTOS } from '@/services/art';
import { loadBoard, submitScore, type Board } from '@/services/leaderboard';
import { loadJSON, saveJSON } from '@/services/storage';
import { hashString, cls, fmtTime } from '@/services/util';
import { playSfx } from '@/services/sfx';
import { engine } from '@/services/audioEngine';
import { prefersReducedMotion } from '@/services/motion';
import { BeatmapEditor } from './BeatmapEditor';
import { MAPS_KEY, addMap, decodeBeatmap, encodeBeatmap, fitsTrack, toGameNotes, type Beatmap, decodePack, encodePack, isPackCode, MAX_PACK } from '@/services/beatmapLogic';
import { uid } from '@/services/util';

type Phase = 'menu' | 'countdown' | 'playing' | 'paused' | 'results';
const KEYS: Record<string, Lane> = { KeyD: 0, KeyF: 1, KeyJ: 2, KeyK: 3, ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3 };
const LABELS = ['D', 'F', 'J', 'K'];
const DIFFS: Difficulty[] = ['easy', 'normal', 'hard'];
const PREF_KEY = 'miku-os:arcade:v1';

interface Prefs {
  speed: number;
  offsetMs: number;
  bpm: number;
  bg: boolean;
}

const FEEDBACK: Record<Judgement, string> = { perfect: 'PERFECT', great: 'GREAT', good: 'GOOD', miss: 'MISS' };

export function Arcade(_: AppProps) {
  const tracks = usePlayer((s) => s.tracks);
  const highScores = useSystem((s) => s.highScores);
  const unlocked = useSystem((s) => s.unlocked);
  const [trackId, setTrackId] = useState('demo-circuit');
  const [diff, setDiff] = useState<Difficulty>('normal');
  const [prefs, setPrefs] = useState<Prefs>(() => ({ bg: true, speed: 1, offsetMs: 0, bpm: 120, ...loadJSON<Partial<Prefs>>(PREF_KEY, {}) }));
  const [phase, setPhase] = useState<Phase>('menu');
  const [count, setCount] = useState(3);
  const [hud, setHud] = useState({ score: 0, combo: 0, acc: 100, last: '' as '' | Judgement });
  const [result, setResult] = useState<null | { score: number; grade: string; accuracy: number; maxCombo: number; perfect: number; great: number; good: number; miss: number; fullCombo: boolean; isBest: boolean; unlocked: string[]; rank: number }>(null);
  const [board, setBoard] = useState<Board>(() => loadBoard());
  const [err, setErr] = useState('');
  const [maps, setMaps] = useState<Beatmap[]>(() => loadJSON<Beatmap[]>(MAPS_KEY, []));
  const [chartId, setChartId] = useState<string | null>(null);
  const [editor, setEditor] = useState(false);
  const [shareCode, setShareCode] = useState('');
  const [importCode, setImportCode] = useState('');
  const [mapMsg, setMapMsg] = useState('');

  const canvas = useRef<HTMLCanvasElement>(null);
  const game = useRef<RhythmGame | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const raf = useRef(0);
  const clock = useRef({ fallback: false, start: 0, pausedAt: 0 });
  const pressed = useRef<number[]>([0, 0, 0, 0]);
  const flash = useRef<{ lane: number; j: Judgement; at: number } | null>(null);
  const bgImg = useRef<HTMLImageElement | null>(null);
  const bgCache = useRef<{ key: string; canvas: HTMLCanvasElement } | null>(null);
  const fxRef = useRef<{ parts: Array<{ x: number; y: number; vx: number; vy: number; t0: number; col: string }>; rings: Array<{ x: number; t0: number }>; milestone: { text: string; at: number } | null; shakeUntil: number }>({ parts: [], rings: [], milestone: null, shakeUntil: 0 });
  const phaseRef = useRef<Phase>('menu');
  phaseRef.current = phase;
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;

  const track: TrackMeta | undefined = tracks.find((t) => t.id === trackId) ?? tracks[0];
  const needsBpm = track && !track.bpm;
  const chart = chartId ? maps.find((m) => m.id === chartId) ?? null : null;
  const scoreKey = `${track?.id}:${chart ? 'c-' + chart.id : diff}`;
  const saveMaps = (next: Beatmap[]) => { setMaps(next); saveJSON(MAPS_KEY, next); };
  const best = highScores[scoreKey];

  const updatePref = (p: Partial<Prefs>) => {
    const next = { ...prefs, ...p };
    setPrefs(next);
    saveJSON(PREF_KEY, next);
  };

  const now = () => {
    const c = clock.current;
    const a = audio.current;
    const base = c.fallback || !a ? (performance.now() - c.start) / 1000 : a.currentTime;
    return base - prefsRef.current.offsetMs / 1000;
  };

  const stopAudio = useCallback(() => {
    cancelAnimationFrame(raf.current);
    audio.current?.pause();
  }, []);

  useEffect(() => () => { stopAudio(); audio.current = null; delete (window as unknown as Record<string, unknown>).__mikuArcade; }, [stopAudio]);

  const finish = useCallback(() => {
    cancelAnimationFrame(raf.current);
    audio.current?.pause();
    const g = game.current;
    if (!g) return;
    g.sweep(Infinity);
    const r = g.result();
    const sys = useSystem.getState();
    const isBest = sys.recordScore(scoreKey, { score: r.score, grade: r.grade, accuracy: r.accuracy, combo: r.maxCombo });
    const got: string[] = [];
    if (r.grade === 'S' && sys.unlock('gold')) got.push('Golden Stage wallpaper');
    if (r.fullCombo && sys.unlock('fullcombo', true)) {
      got.push('Full Combo badge');
      sys.notify('Full Combo!', 'Not a single miss. Impressive.', 'secret');
    }
    const rank = r.score > 0 ? submitScore(scoreKey, { name: sys.settings.username || 'guest', score: r.score, grade: r.grade, accuracy: r.accuracy, combo: r.maxCombo, at: Date.now() }) : 0;
    setBoard(loadBoard());
    useBond.getState().award('arcade');
    const dd = useDaily.getState().today();
    if (dd.kind === 'arcade' && track && arcadeMet(dd, { trackId: track.id, diff, custom: scoreKey.includes(':c-'), accuracy: r.accuracy, maxCombo: r.maxCombo })) useDaily.getState().completeToday();
    setResult({ score: r.score, grade: r.grade, accuracy: r.accuracy, maxCombo: r.maxCombo, perfect: r.perfect, great: r.great, good: r.good, miss: r.miss, fullCombo: r.fullCombo, isBest, unlocked: got, rank });
    setPhase('results');
    playSfx(r.grade === 'D' ? 'error' : 'unlock');
  }, [scoreKey, diff, track?.id]);

  const draw = useCallback(() => {
    const c = canvas.current;
    const ctx = c?.getContext('2d');
    const g = game.current;
    if (!c || !ctx || !g) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = c.clientWidth;
    const h = c.clientHeight;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const css = getComputedStyle(document.documentElement);
    const a = css.getPropertyValue('--accent').trim() || '#39C5BB';
    const b = css.getPropertyValue('--accent2').trim() || '#F58DB2';
    const t = now();
    const laneW = Math.min(88, w / 4.4);
    const x0 = (w - laneW * 4) / 2;
    const hitY = h * 0.82;
    const speed = h * 0.75 * prefsRef.current.speed;

    ctx.clearRect(0, 0, w, h);
    const fx = fxRef.current;
    const nowMs = performance.now();
    const reduced = prefersReducedMotion();
    const tier = comboTier(g.stats.combo);
    ctx.save();
    if (!reduced && fx.shakeUntil > nowMs) {
      const k = (fx.shakeUntil - nowMs) / 350;
      ctx.translate((Math.random() - 0.5) * 10 * k, (Math.random() - 0.5) * 10 * k);
    }
    const bg = bgImg.current;
    if (prefsRef.current.bg && bg && bg.complete && bg.naturalWidth) {
      // Pre-scale the illustration once per size/zoom step into an offscreen canvas (cheap to blit every frame).
      const sc = Math.max(w / bg.naturalWidth, h / bg.naturalHeight) * (1.02 + tier * 0.015);
      const iw = Math.round(bg.naturalWidth * sc);
      const ih = Math.round(bg.naturalHeight * sc);
      const key = `${bg.src}|${iw}x${ih}`;
      if (bgCache.current?.key !== key) {
        const oc = document.createElement('canvas');
        oc.width = iw;
        oc.height = ih;
        oc.getContext('2d')?.drawImage(bg, 0, 0, iw, ih);
        bgCache.current = { key, canvas: oc };
      }
      ctx.globalAlpha = 0.4 + tier * 0.05;
      ctx.drawImage(bgCache.current.canvas, Math.round((w - iw) / 2), Math.round((h - ih) / 2));
      ctx.globalAlpha = 1;
      const shade = ctx.createLinearGradient(0, 0, 0, h);
      shade.addColorStop(0, 'rgba(2,10,13,0.55)');
      shade.addColorStop(1, 'rgba(2,10,13,0.8)');
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, w, h);
    }
    for (let i = 0; i < 4; i++) {
      const x = x0 + i * laneW;
      const p = pressed.current[i];
      ctx.fillStyle = p > performance.now() ? 'rgba(255,255,255,0.14)' : i % 2 ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.06)';
      ctx.fillRect(x, 0, laneW, h);
      ctx.strokeStyle = a;
      ctx.globalAlpha = 0.25;
      ctx.strokeRect(x + 0.5, 0.5, laneW, h - 1);
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = b;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x0 - 6, hitY);
    ctx.lineTo(x0 + laneW * 4 + 6, hitY);
    ctx.stroke();
    // receptors
    for (let i = 0; i < 4; i++) {
      const x = x0 + i * laneW;
      ctx.strokeStyle = i % 2 ? b : a;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 6, hitY - 11, laneW - 12, 22);
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.font = '12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(LABELS[i], x + laneW / 2, hitY + 38);
    }
    const lead = hitY / speed + 0.2;
    for (const n of g.notes) {
      if (n.judged && n.judged !== 'miss') continue;
      const dt = n.time - t;
      if (dt > lead) break;
      if (dt < -0.5) continue;
      const y = hitY - dt * speed;
      const x = x0 + n.lane * laneW + 6;
      ctx.globalAlpha = n.judged === 'miss' ? 0.25 : 1;
      ctx.fillStyle = n.lane % 2 ? b : a;
      ctx.shadowColor = n.lane % 2 ? b : a;
      ctx.shadowBlur = 12;
      ctx.fillRect(x, y - 9, laneW - 12, 18);
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fillRect(x, y - 9, laneW - 12, 3);
      ctx.globalAlpha = 1;
    }
    const f = flash.current;
    if (f && performance.now() - f.at < 450) {
      const k = 1 - (performance.now() - f.at) / 450;
      ctx.globalAlpha = k;
      ctx.fillStyle = f.j === 'miss' ? '#ff5d7a' : f.j === 'perfect' ? '#fff' : a;
      ctx.font = 'bold 20px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(FEEDBACK[f.j], w / 2, hitY - 70 - (1 - k) * 18);
      if (f.j !== 'miss' && !prefersReducedMotion()) {
        const x = x0 + f.lane * laneW;
        const grad = ctx.createRadialGradient(x + laneW / 2, hitY, 0, x + laneW / 2, hitY, laneW);
        grad.addColorStop(0, 'rgba(255,255,255,0.7)');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(x - laneW / 2, hitY - laneW, laneW * 2, laneW * 2);
      }
      ctx.globalAlpha = 1;
    }
    // Combo effects: particles from hits, shockwave rings and a milestone banner.
    if (!reduced) {
      fx.parts = fx.parts.filter((p) => nowMs - p.t0 < 700);
      for (const p of fx.parts) {
        const k = (nowMs - p.t0) / 700;
        ctx.globalAlpha = 1 - k;
        ctx.fillStyle = p.col;
        ctx.fillRect(p.x + p.vx * k * 60, p.y + p.vy * k * 60 + k * k * 30, 4, 4);
      }
      fx.rings = fx.rings.filter((r) => nowMs - r.t0 < 650);
      for (const r of fx.rings) {
        const k = (nowMs - r.t0) / 650;
        ctx.globalAlpha = 0.8 * (1 - k);
        ctx.strokeStyle = k < 0.5 ? b : a;
        ctx.lineWidth = 4 * (1 - k) + 1;
        ctx.beginPath();
        ctx.arc(w / 2, hitY, 20 + k * Math.max(w, h) * 0.5, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    if (fx.milestone && nowMs - fx.milestone.at < 900) {
      const k = (nowMs - fx.milestone.at) / 900;
      ctx.globalAlpha = Math.min(1, (1 - k) * 2);
      ctx.fillStyle = '#fff';
      ctx.shadowColor = b;
      ctx.shadowBlur = 24;
      ctx.font = `bold ${Math.round(34 + (reduced ? 0 : (1 - k) * 18))}px monospace`;
      ctx.textAlign = 'center';
      ctx.fillText(fx.milestone.text, w / 2, h * 0.38 - k * 20);
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }, []);

  const spawnHitFx = (lane: number) => {
    const c = canvas.current;
    if (!c) return;
    const w = c.clientWidth;
    const h = c.clientHeight;
    const laneW = Math.min(88, w / 4.4);
    const x = (w - laneW * 4) / 2 + lane * laneW + laneW / 2;
    const y = h * 0.82;
    const t0 = performance.now();
    for (let i = 0; i < 7; i++) fxRef.current.parts.push({ x, y, vx: (Math.random() - 0.5) * 2, vy: -Math.random() * 2.2, t0, col: Math.random() < 0.5 ? '#B6FFEF' : lane % 2 ? '#F58DB2' : '#39C5BB' });
  };
  const celebrate = (ms: number) => {
    const t0 = performance.now();
    fxRef.current.milestone = { text: `${ms} COMBO!`, at: t0 };
    fxRef.current.rings.push({ x: 0, t0 });
    if (ms >= 50) fxRef.current.shakeUntil = t0 + 350;
    playSfx('unlock');
  };

  const press = useCallback((lane: Lane) => {
    const g = game.current;
    if (!g || phaseRef.current !== 'playing') return;
    pressed.current[lane] = performance.now() + 110;
    const prevCombo = g.stats.combo;
    const j = g.press(lane, now());
    if (j) {
      if (j !== 'miss') spawnHitFx(lane);
      const ms = comboMilestone(prevCombo, g.stats.combo);
      if (ms) celebrate(ms);
      flash.current = { lane, j, at: performance.now() };
      playSfx('hit');
      syncHud(j);
    }
  }, []);

  const syncHud = (last: '' | Judgement) => {
    const g = game.current;
    if (!g) return;
    const s = g.stats;
    const judged = g.judgedCount || 1;
    setHud({ score: s.score, combo: s.combo, acc: Math.round(((s.perfect + s.great * 0.7 + s.good * 0.4) / judged) * 1000) / 10, last });
  };

  const loop = useCallback(() => {
    const g = game.current;
    if (!g || phaseRef.current !== 'playing') return;
    const t = now();
    const missed = g.sweep(t);
    if (missed) {
      flash.current = { lane: 0, j: 'miss', at: performance.now() };
      playSfx('miss');
      syncHud('miss');
    }
    draw();
    const a = audio.current;
    const lastNote = g.notes[g.notes.length - 1]?.time ?? 0;
    if (g.finished || (a && a.ended) || t > lastNote + 2.5) {
      finish();
      return;
    }
    raf.current = requestAnimationFrame(loop);
  }, [draw, finish]);

  // Keyboard: D F J K (and arrow keys) play, Esc pauses.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'Escape' && phaseRef.current === 'playing') {
        e.stopPropagation();
        pause();
        return;
      }
      const lane = KEYS[e.code];
      if (lane === undefined || phaseRef.current !== 'playing') return;
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      e.stopPropagation();
      press(lane);
    };
    window.addEventListener('keydown', down, true);
    return () => window.removeEventListener('keydown', down, true);
  }, [press]);

  function pause() {
    if (phaseRef.current !== 'playing') return;
    cancelAnimationFrame(raf.current);
    audio.current?.pause();
    clock.current.pausedAt = performance.now();
    setPhase('paused');
  }
  async function resume() {
    const a = audio.current;
    if (clock.current.fallback) clock.current.start += performance.now() - clock.current.pausedAt;
    else await a?.play().catch(() => undefined);
    setPhase('playing');
    phaseRef.current = 'playing';
    raf.current = requestAnimationFrame(loop);
  }

  async function start(override?: Beatmap) {
    if (!track) return;
    setErr('');
    stopAudio();
    engine().pause();
    const url = await resolveTrackUrl(track);
    if (!url) return setErr('That track could not be loaded.');
    const a = new Audio(url);
    a.volume = useSystem.getState().settings.volume;
    audio.current = a;
    await new Promise<void>((res) => {
      if (a.readyState >= 1 && isFinite(a.duration)) return res();
      a.addEventListener('loadedmetadata', () => res(), { once: true });
      a.addEventListener('error', () => res(), { once: true });
      setTimeout(res, 3000);
    });
    const duration = isFinite(a.duration) && a.duration > 0 ? a.duration : track.duration || 60;
    const bpm = track.bpm ?? prefs.bpm;
    const useChart = override ?? chart;
    const notes = useChart ? toGameNotes(useChart) : generateChart({ bpm, duration, startBeat: track.chartStartBeat ?? 4, difficulty: diff, seed: hashString(track.id) });
    if (notes.length === 0) return setErr('Track too short to build a chart.');
    game.current = new RhythmGame(notes, diff);
    fxRef.current = { parts: [], rings: [], milestone: null, shakeUntil: 0 };
    const photo = MIKU_PHOTOS[hashString(track.id) % MIKU_PHOTOS.length];
    const im = new Image();
    im.onload = () => { bgImg.current = im; };
    im.onerror = () => { bgImg.current = null; };
    im.src = photo.url;
    flash.current = null;
    setHud({ score: 0, combo: 0, acc: 100, last: '' });
    setResult(null);
    (window as unknown as Record<string, unknown>).__mikuArcade = {
      nextNote: () => game.current?.notes.find((n) => !n.judged) ?? null,
      now,
    };
    setPhase('countdown');
    phaseRef.current = 'countdown';
    for (let i = 3; i > 0; i--) {
      setCount(i);
      draw();
      await new Promise((r) => setTimeout(r, 800));
      if (phaseRef.current !== 'countdown') return;
    }
    a.currentTime = 0;
    clock.current = { fallback: false, start: performance.now(), pausedAt: 0 };
    const ok = await a.play().then(() => true, () => false);
    if (!ok) clock.current.fallback = true;
    setPhase('playing');
    phaseRef.current = 'playing';
    raf.current = requestAnimationFrame(loop);
  }

  function quit() {
    stopAudio();
    setPhase('menu');
    phaseRef.current = 'menu';
  }

  useEffect(() => {
    if (phase === 'countdown' || phase === 'playing' || phase === 'paused') draw();
  }, [phase, draw]);

  const scores = useMemo(() => Object.entries(highScores).filter(([k]) => tracks.some((t) => k.startsWith(t.id + ':'))), [highScores, tracks]);
  const win = WINDOWS[diff];

  if (phase === 'menu' && editor && track)
    return (
      <BeatmapEditor
        track={track}
        bpm={track.bpm ?? prefs.bpm}
        onClose={() => setEditor(false)}
        onSave={(m, play) => {
          saveMaps(addMap(maps, m));
          useAch.getState().flag('charter');
          setChartId(m.id);
          setEditor(false);
          setMapMsg(`Saved “${m.name}” (${m.notes.length} notes).`);
          if (play) setTimeout(() => void start(m), 50);
        }}
      />
    );

  if (phase === 'menu')
    return (
      <div className="ac menu">
        <h2>RHYTHM ARCADE <span className="jp dim">リズムゲーム</span></h2>
        <p className="dim">Hit the notes as they cross the line. Keys <kbd>D</kbd> <kbd>F</kbd> <kbd>J</kbd> <kbd>K</kbd> (or arrow keys) — or tap the lanes on touch screens.</p>
        <DailyCard kind="arcade" onPlay={() => { const d = useDaily.getState().today(); if (d.kind === 'arcade') { setTrackId(d.trackId); setDiff(d.diff); setChartId(null); } }} />
        <div className="ac-cols">
          <section>
            <h3>Track</h3>
            <ul className="ac-tracks">
              {tracks.map((t) => (
                <li key={t.id}>
                  <button className={cls('ac-track', track?.id === t.id && 'on')} onClick={() => setTrackId(t.id)} data-track={t.id}>
                    <img src={t.art} alt="" />
                    <span>{t.title}<small className="dim">{t.bpm ? `${t.bpm} BPM` : 'imported — set BPM'} · {fmtTime(t.duration)}</small></span>
                  </button>
                </li>
              ))}
            </ul>
            {needsBpm && (
              <label className="st-slider">Track BPM
                <input type="number" className="input" min={60} max={220} value={prefs.bpm} onChange={(e) => updatePref({ bpm: Math.max(60, Math.min(220, Number(e.target.value) || 120)) })} aria-label="Track BPM" />
              </label>
            )}
          </section>
          <section>
            <h3>Difficulty</h3>
            <div className="st-row">
              {DIFFS.map((d) => (
                <button key={d} className={cls('btn', diff === d && 'on')} aria-pressed={diff === d} onClick={() => setDiff(d)} data-diff={d}>{d.toUpperCase()}</button>
              ))}
            </div>
            <p className="dim">Timing windows: perfect ±{Math.round(win.perfect * 1000)} ms · great ±{Math.round(win.great * 1000)} ms · good ±{Math.round(win.good * 1000)} ms</p>
            <label className="st-slider">Note speed
              <input type="range" min={0.6} max={1.8} step={0.1} value={prefs.speed} onChange={(e) => updatePref({ speed: Number(e.target.value) })} aria-label="Note speed" />
              <span>{prefs.speed.toFixed(1)}×</span>
            </label>
            <label className="st-slider">Audio offset
              <input type="range" min={-150} max={150} step={5} value={prefs.offsetMs} onChange={(e) => updatePref({ offsetMs: Number(e.target.value) })} aria-label="Audio offset" />
              <span>{prefs.offsetMs} ms</span>
            </label>
            <label className="st-check"><input type="checkbox" checked={prefs.bg} onChange={(e) => updatePref({ bg: e.target.checked })} /> Illustration background</label>
            {best && <p>Best: <b>{best.score.toLocaleString()}</b> · {best.grade} · {(best.accuracy * 100).toFixed(1)}% · {best.combo} combo</p>}
            <button className="btn primary big" onClick={() => void start()} data-testid="arcade-start">▶ START</button>
            {err && <p role="alert" style={{ color: 'var(--danger)' }}>{err}</p>}
            <h3>Charts</h3>
            <div className="ac-maps" data-testid="chart-list">
              <button className={cls('btn small', !chart && 'on')} aria-pressed={!chart} onClick={() => setChartId(null)} data-chart="auto">Auto chart ({diff})</button>
              {maps.map((m) => (
                <div key={m.id} className={cls('ac-map', chartId === m.id && 'on')} data-chart={m.id}>
                  <button className="btn small" aria-pressed={chartId === m.id} onClick={() => setChartId(m.id)}>{m.name} <small className="dim">{m.notes.length} notes</small></button>
                  <button className="btn small" aria-label={`Share code for ${m.name}`} data-testid="map-share" onClick={() => { const c = encodeBeatmap(m); setShareCode(c); navigator.clipboard?.writeText(c).catch(() => undefined); setMapMsg('Share code copied — send it to a friend.'); }}>Share</button>
                  <button className="btn small danger" aria-label={`Delete ${m.name}`} onClick={() => { saveMaps(maps.filter((x) => x.id !== m.id)); if (chartId === m.id) setChartId(null); }}>×</button>
                </div>
              ))}
              {chart && track && !fitsTrack(chart.dur, track.duration) && <p className="dim">This chart was made for a {fmtTime(chart.dur)} song — it may not line up with this one.</p>}
              <div className="st-row">
                <button className="btn" onClick={() => setEditor(true)} data-testid="editor-open" disabled={!track}>● Record a chart</button>
                <button className="btn" data-testid="pack-share" disabled={maps.length < 2} title={maps.length < 2 ? 'Record two or more charts to make a pack' : 'One code for up to 10 charts'} onClick={() => { const c = encodePack(maps); if (!c) return; setShareCode(c); navigator.clipboard?.writeText(c).catch(() => undefined); setMapMsg(`Pack of ${Math.min(maps.length, MAX_PACK)} charts copied.`); }}>Share all as a pack</button>
              </div>
              <div className="st-row">
                <input className="input" placeholder="Paste a chart or pack code (MKB1.… / MKP1.…)" value={importCode} onChange={(e) => setImportCode(e.target.value)} aria-label="Chart code" data-testid="map-import-input" />
                <button className="btn" disabled={!importCode.trim()} data-testid="map-import" onClick={() => {
                  if (isPackCode(importCode)) {
                    const pack = decodePack(importCode);
                    if (!pack) return setMapMsg('That pack code is not valid.');
                    let next = maps;
                    for (const d of pack) next = addMap(next, { ...d, id: uid('map') });
                    saveMaps(next);
                    setImportCode('');
                    return setMapMsg(`Imported ${pack.length} chart${pack.length === 1 ? '' : 's'} from the pack.`);
                  }
                  const d = decodeBeatmap(importCode);
                  if (!d) return setMapMsg('That code is not valid.');
                  const m: Beatmap = { ...d, id: uid('map') };
                  saveMaps(addMap(maps, m));
                  setChartId(m.id);
                  setImportCode('');
                  setMapMsg(`Imported “${m.name}” (${m.notes.length} notes).`);
                }}>Import</button>
              </div>
              {shareCode && <input className="input" readOnly value={shareCode} aria-label="Share code" data-testid="map-code" onFocus={(e) => e.currentTarget.select()} />}
              {mapMsg && <p role="status" className="ok" data-testid="map-msg">{mapMsg}</p>}
            </div>
            <h3>Unlockables</h3>
            <ul className="ac-unl">
              <li className={cls(unlocked.includes('gold') && 'ok')}>{unlocked.includes('gold') ? '✓' : '○'} Golden Stage wallpaper — earn an S rank</li>
              <li className={cls(unlocked.includes('fullcombo') && 'ok')}>{unlocked.includes('fullcombo') ? '✓' : '○'} Full Combo badge — finish without a miss</li>
            </ul>
          </section>
        </div>
        <section data-testid="leaderboard">
          <h3>Leaderboard <span className="dim">· {track?.title} · {diff}</span></h3>
          {(board[scoreKey] ?? []).length === 0 ? (
            <p className="dim">No runs yet — be the first on the board.</p>
          ) : (
            <table className="ac-table">
              <tbody>
                {(board[scoreKey] ?? []).map((e, i) => (
                  <tr key={e.at}>
                    <td>#{i + 1}</td>
                    <td>{e.name}</td>
                    <td>{e.score.toLocaleString()}</td>
                    <td>{e.grade}</td>
                    <td>{(e.accuracy * 100).toFixed(1)}%</td>
                    <td className="dim">{e.combo}x</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
        {scores.length > 0 && (
          <section>
            <h3>High scores</h3>
            <table className="ac-table">
              <tbody>
                {scores.map(([k, v]) => {
                  const [id, d] = k.split(':');
                  return (
                    <tr key={k}>
                      <td>{tracks.find((t) => t.id === id)?.title}</td>
                      <td>{d}</td>
                      <td>{v.score.toLocaleString()}</td>
                      <td>{v.grade}</td>
                      <td>{(v.accuracy * 100).toFixed(1)}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        )}
      </div>
    );

  if (phase === 'results' && result)
    return (
      <div className="ac menu results" data-testid="arcade-results">
        <h2>RESULTS</h2>
        <div className={`grade g-${result.grade}`}>{result.grade}</div>
        <div className="score">{result.score.toLocaleString()}{result.isBest && <em> NEW BEST</em>}</div>
        {result.rank > 0 && <p className="ok" data-testid="arcade-rank">Leaderboard rank #{result.rank}</p>}
        <table className="ac-table">
          <tbody>
            <tr><td>Perfect</td><td>{result.perfect}</td><td>Accuracy</td><td>{(result.accuracy * 100).toFixed(1)}%</td></tr>
            <tr><td>Great</td><td>{result.great}</td><td>Max combo</td><td>{result.maxCombo}</td></tr>
            <tr><td>Good</td><td>{result.good}</td><td>Full combo</td><td>{result.fullCombo ? 'YES' : 'no'}</td></tr>
            <tr><td>Miss</td><td>{result.miss}</td><td></td><td></td></tr>
          </tbody>
        </table>
        {result.unlocked.length > 0 && <p className="ok">Unlocked: {result.unlocked.join(', ')}</p>}
        <div className="st-row">
          <button className="btn primary" onClick={() => void start()}>Retry</button>
          <button className="btn" onClick={quit}>Menu</button>
        </div>
      </div>
    );

  return (
    <div className="ac play">
      <div className="ac-hud" aria-live="off">
        <span className="score" data-testid="arcade-score">{hud.score.toLocaleString()}</span>
        <span className="combo">{hud.combo > 1 ? `${hud.combo} COMBO` : ''}</span>
        <span className="acc">{hud.acc.toFixed(1)}%</span>
        <button className="btn small" onClick={pause} disabled={phase !== 'playing'}>Pause</button>
      </div>
      <canvas ref={canvas} className="ac-canvas" aria-label="Rhythm game playfield" role="img" />
      {phase === 'countdown' && <div className="ac-count" aria-live="assertive">{count}</div>}
      {phase === 'paused' && (
        <div className="ac-pause">
          <h3>PAUSED</h3>
          <button className="btn primary" onClick={() => void resume()}>Resume</button>
          <button className="btn danger" onClick={quit}>Quit</button>
        </div>
      )}
      <div className="ac-pads" aria-label="Touch lanes">
        {[0, 1, 2, 3].map((i) => (
          <button key={i} className="ac-pad" onPointerDown={(e) => { e.preventDefault(); press(i as Lane); }} aria-label={`Lane ${LABELS[i]}`}>{LABELS[i]}</button>
        ))}
      </div>
    </div>
  );
}
