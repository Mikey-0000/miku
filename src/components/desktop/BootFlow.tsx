// Power-on, boot diagnostics, lock/login and shutdown screens.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DEV_CREDIT, OS_BUILD, OS_CODENAME, OS_JP, OS_NAME, OS_VERSION } from '@/config/credits';
import { flagFirstRunDone, useSystem } from '@/store/systemStore';
import { useWindows } from '@/store/windowStore';
import { playSfx } from '@/services/sfx';
import { getCtx } from '@/services/audioContext';
import { MIKU_PHOTOS } from '@/services/art';
import { spawnBurst } from '@/services/fx';
import { fmtClock, fmtDate, useClock } from '@/hooks/useClock';
import { sha256 } from '@/services/util';
import { Wallpaper } from './Wallpaper';
import { useCompanion } from '@/store/companionStore';
import { GREETINGS, pick, timeBucket } from '@/data/dialogue';

export function PowerOn() {
  const setPhase = useSystem((s) => s.setPhase);
  const go = useCallback(() => {
    getCtx(); // unlock Web Audio inside this user gesture
    setPhase('boot');
  }, [setPhase]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Tab' || e.key.startsWith('F') || e.metaKey) return;
      go();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go]);
  return (
    <div className="screen poweron" data-screen="poweroff" onPointerDown={go}>
      <div className="logo01" aria-hidden="true">01</div>
      <div className="jp" style={{ letterSpacing: '0.4em' }}>{OS_JP}</div>
      <button className="btn primary" onClick={go} autoFocus aria-label="Power on MIKU OS">
        ⏻ POWER ON
      </button>
      <div className="hint">PRESS ANY KEY OR TAP TO START</div>
      <div className="credit">{OS_NAME} {OS_VERSION} · developer credit {DEV_CREDIT}</div>
    </div>
  );
}

interface BootLine {
  at: number; // ms
  text: string;
  cls?: 'ok' | 'warn' | 'dim';
}

function buildLines(): BootLine[] {
  const ac = typeof AudioContext !== 'undefined' || typeof (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext !== 'undefined';
  const idb = typeof indexedDB !== 'undefined';
  const d = new Date();
  const t = (n: number) => n;
  return [
    { at: t(0), text: `MIKU-BIOS v${OS_BUILD}   developer credit ${DEV_CREDIT}`, cls: 'dim' },
    { at: t(200), text: `CPU ........... VIRTUAL ${navigator.hardwareConcurrency ?? 39}-CORE  [ OK ]` },
    { at: t(380), text: `Memory ........ ${(navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 8} GB (reported by browser)  [ OK ]` },
    { at: t(560), text: `Display ....... ${window.innerWidth}x${window.innerHeight} @${window.devicePixelRatio || 1}x  [ OK ]` },
    { at: t(740), text: `Audio engine .. ${ac ? 'Web Audio API' : 'unavailable'}  [ ${ac ? 'OK' : 'WARN'} ]`, cls: ac ? undefined : 'warn' },
    { at: t(920), text: `Storage ....... ${idb ? 'IndexedDB + localStorage' : 'memory only'}  [ ${idb ? 'OK' : 'WARN'} ]`, cls: idb ? undefined : 'warn' },
    { at: t(1100), text: `Local time .... ${d.toLocaleString()}  [ OK ]` },
    { at: t(1400), text: '> mounting virtual file system', cls: 'dim' },
    { at: t(1700), text: '> starting window manager, notification daemon, desktop shell', cls: 'dim' },
    { at: t(2000), text: '> VOCAL SYSTEM INITIALISATION', cls: 'warn' },
    { at: t(2250), text: '   voicebank MIKU-01 ...... original synth voice (no samples)  [ OK ]', cls: 'ok' },
    { at: t(2500), text: '   phoneme table .......... 39 entries  [ OK ]', cls: 'ok' },
    { at: t(2750), text: '   tuning engine .......... ready  [ OK ]', cls: 'ok' },
    { at: t(3050), text: `${OS_NAME} "${OS_CODENAME}" ready.`, cls: 'ok' },
  ];
}

export function Boot() {
  const setPhase = useSystem((s) => s.setPhase);
  const fast = useSystem((s) => s.settings.fastBoot);
  const lines = useMemo(buildLines, []);
  const [shown, setShown] = useState(0);
  const [progress, setProgress] = useState(0);
  const finished = useRef(false);
  const total = fast ? 900 : 3500;

  const finish = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    playSfx('startup');
    setPhase('lock');
  }, [setPhase]);

  useEffect(() => {
    const scale = total / 3500;
    const timers = lines.map((l, i) => setTimeout(() => setShown(i + 1), l.at * scale));
    const start = performance.now();
    const iv = setInterval(() => setProgress(Math.min(100, ((performance.now() - start) / total) * 100)), 60);
    const end = setTimeout(finish, total);
    return () => {
      timers.forEach(clearTimeout);
      clearInterval(iv);
      clearTimeout(end);
    };
  }, [lines, total, finish]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') finish();
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [finish]);

  return (
    <div className="screen boot" data-screen="boot" onPointerDown={finish}>
      <div className="boot-top">
        <div className="logo01" aria-hidden="true">01</div>
        <div className="boot-title">
          {OS_NAME} <span className="jp">{OS_JP}</span>
          <small>VIRTUAL DIVA OPERATING SYSTEM · v{OS_VERSION}</small>
        </div>
      </div>
      <div className="boot-log" aria-live="polite">
        {lines.slice(0, shown).map((l, i) => (
          <div key={i} className={l.cls}>{l.text}</div>
        ))}
      </div>
      <div className="progress" role="progressbar" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100} aria-label="Boot progress">
        <i style={{ width: `${progress}%` }} />
      </div>
      <div className="boot-foot">
        <span>{Math.round(progress)}%   · press any key to skip</span>
        <button className="btn small" onClick={finish}>SKIP ▶▶</button>
      </div>
      <div className="credit" style={{ position: 'absolute', bottom: 14, right: 18 }}>developer credit {DEV_CREDIT}</div>
    </div>
  );
}

function LockArt() {
  const [i, setI] = useState(0);
  const [ok, setOk] = useState(true);
  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % MIKU_PHOTOS.length), 6000);
    return () => clearInterval(t);
  }, []);
  if (!ok) return null;
  const p = MIKU_PHOTOS[i];
  return (
    <figure className="lock-art" aria-hidden="true" onPointerDown={(e) => spawnBurst(e.clientX, e.clientY, 12)}>
      <img key={p.id} src={p.url} alt="" draggable={false} onError={() => setOk(false)} />
      <figcaption>{p.jp} · {p.title}</figcaption>
    </figure>
  );
}

import { LockWidgets } from './LockWidgets';

export function LockScreen() {
  const username = useSystem((s) => s.settings.username);
  const passHash = useSystem((s) => s.settings.passHash);
  const setPhase = useSystem((s) => s.setPhase);
  const notify = useSystem((s) => s.notify);
  const now = useClock();
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const first = useSystem((s) => s.firstRun);

  const login = async (e?: { preventDefault(): void }) => {
    e?.preventDefault();
    if (passHash && (await sha256(pw)) !== passHash) {
      setErr('Incorrect passphrase');
      playSfx('error');
      return;
    }
    playSfx('unlock');
    setPhase('desktop');
    const say = useCompanion.getState().say;
    setTimeout(() => say(pick(GREETINGS[timeBucket(new Date().getHours())]), 6500), 900);
    if (first) {
      flagFirstRunDone();
      notify('Welcome to MIKU OS', 'Press Alt + / for shortcuts. Right-click the desktop for options.', 'info');
    }
  };

  useEffect(() => {
    if (passHash) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Enter') void login();
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  return (
    <div className="screen lock" data-screen="lock">
      <Wallpaper id="circuit" className="lockbg" />
      <LockArt />
      <div className="time" aria-live="off">{fmtClock(now)}</div>
      <div className="date">{fmtDate(now).toUpperCase()}</div>
      <div className="avatar" aria-hidden="true">{username.slice(0, 1).toUpperCase()}</div>
      <form onSubmit={login}>
        <div className="uname">{username}</div>
        {passHash ? (
          <input className="input" type="password" autoFocus placeholder="Passphrase" value={pw} onChange={(e) => setPw(e.target.value)} aria-label="Passphrase" />
        ) : null}
        <div className="err" role="alert">{err}</div>
        <button className="btn primary" type="submit" autoFocus={!passHash}>LOG IN ▶</button>
        {!passHash && <div className="dim" style={{ fontSize: '0.8em' }}>or press Enter</div>}
      </form>
      <LockWidgets />
      <div className="credit">{OS_NAME} · developer credit {DEV_CREDIT}</div>
    </div>
  );
}

export function Shutdown() {
  const rebooting = useSystem((s) => s.rebooting);
  const setPhase = useSystem((s) => s.setPhase);
  useEffect(() => {
    playSfx('shutdown');
    useWindows.getState().reset();
    const t = setTimeout(() => setPhase(rebooting ? 'boot' : 'poweroff'), 1900);
    return () => clearTimeout(t);
  }, [rebooting, setPhase]);
  return (
    <div className="screen shutdown" data-screen="shutdown" role="status">
      <div className="logo01">01</div>
      <div style={{ letterSpacing: '0.3em' }}>{rebooting ? 'RESTARTING…' : 'SHUTTING DOWN…'}</div>
      <div className="dim">saving state · closing windows · see you soon</div>
    </div>
  );
}
