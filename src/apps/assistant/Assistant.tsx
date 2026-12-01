import { useEffect, useRef, useState } from 'react';
import type { AppProps } from '../AppView';
import { Sprite } from '@/components/Sprite';
import { useLook } from '@/components/desktop/Companion';
import { useCompanion } from '@/store/companionStore';
import { useSystem } from '@/store/systemStore';
import { FALLBACK, GREETINGS, pick, reply, timeBucket, type Expression } from '@/data/dialogue';
import { DEV_CREDIT } from '@/config/credits';
import { cls } from '@/services/util';
import { useBond } from '@/store/bondStore';
import { useDaily } from '@/store/dailyStore';
import { LEVELS, OUTFITS, isUnlocked, progress } from '@/services/affinityLogic';
import { tryCommand } from '@/services/intentRun';

interface Msg {
  from: 'me' | 'ai';
  text: string;
}

const MOODS: Array<[Expression, string]> = [
  ['neutral', 'Neutral'],
  ['happy', 'Happy'],
  ['surprised', 'Surprised'],
  ['sleepy', 'Sleepy'],
  ['wink', 'Wink'],
  ['glitch', 'Glitch'],
];

export function Assistant(_: AppProps) {
  const box = useRef<HTMLDivElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const look = useLook(box);
  const companion = useSystem((s) => s.settings.companion);
  const setSetting = useSystem((s) => s.setSetting);
  const [mood, setMood] = useState<Expression>('happy');
  const [talking, setTalking] = useState(false);
  const [text, setText] = useState('');
  const [msgs, setMsgs] = useState<Msg[]>(() => [{ from: 'ai', text: pick(GREETINGS[timeBucket(new Date().getHours())]).text }, { from: 'ai', text: 'Try commands like “play something upbeat”, “open the gallery”, “snap left” or “concert mode” — or ask about music, themes, secrets and shortcuts.' }]);

  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [msgs]);

  const send = (e: { preventDefault(): void }) => {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    setText('');
    setMsgs((m) => [...m, { from: 'me', text: t }]);
    const r = tryCommand(t) ?? reply(t) ?? pick(FALLBACK);
    setTalking(true);
    setTimeout(() => {
      setMsgs((m) => [...m, { from: 'ai', text: r.text }]);
      setMood(r.mood);
      useCompanion.getState().say(r, 3500);
      setTimeout(() => setTalking(false), 900);
    }, 450);
  };

  const bond = useBond((s) => s.bond);
  const dailyState = useDaily((s) => s.state);
  void dailyState;
  const streak = useDaily.getState().streak();
  const pr = progress(bond.points);
  return (
    <div className="as">
      <div className="as-stage" ref={box}>
        <Sprite mood={mood} look={look} talking={talking} outfit={bond.outfit} />
        <section className="bond" data-testid="bond" aria-label="Bond with Miku">
          <b data-testid="bond-level">Bond Lv {pr.level} · {LEVELS[pr.level].name} <span className="jp dim">{LEVELS[pr.level].jp}</span></b>
          <div className="bond-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pr.ratio * 100)} aria-label="Progress to next bond level"><i style={{ width: `${Math.round(pr.ratio * 100)}%` }} /></div>
          <small className="dim">{bond.visits} day{bond.visits === 1 ? '' : 's'} together · 🔥 {streak} · 🥬 {bond.leeks}</small>
          <div className="bond-outfits" role="radiogroup" aria-label="Outfit">
            {OUTFITS.map((o) => {
              const ok = isUnlocked(bond, o);
              return <button key={o.id} className={cls('btn small', bond.outfit === o.id && 'on')} role="radio" aria-checked={bond.outfit === o.id} disabled={!ok} data-outfit-btn={o.id} title={ok ? o.jp : o.level !== undefined ? `Reach bond level ${o.level}` : `Be here for the ${o.season} event`} onClick={() => useBond.getState().equip(o.id)}>{ok ? o.name : '🔒 ' + o.name}</button>;
            })}
          </div>
        </section>
        <div className="as-moods" role="group" aria-label="Expression">
          {MOODS.map(([m, label]) => (
            <button key={m} className={cls('btn small', mood === m && 'on')} aria-pressed={mood === m} onClick={() => { setMood(m); useCompanion.getState().force(null); }}>{label}</button>
          ))}
        </div>
      </div>
      <div className="as-chat">
        <div className="as-log" ref={log} role="log" aria-live="polite">
          {msgs.map((m, i) => (
            <div key={i} className={cls('as-msg', m.from)}>{m.text}</div>
          ))}
        </div>
        <div className="as-chips" role="group" aria-label="Try saying">
          {['play something upbeat', 'play something calm', 'open the gallery', 'snap left', 'switch to snow theme', 'concert mode'].map((c) => (
            <button key={c} type="button" className="btn small" onClick={() => setText(c)}>{c}</button>
          ))}
        </div>
        <form className="as-form" onSubmit={send}>
          <input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Say something…" aria-label="Message to assistant" />
          <button className="btn primary" type="submit">Send</button>
        </form>
        <label className="st-check">
          <input type="checkbox" checked={companion} onChange={(e) => setSetting('companion', e.target.checked)} /> Show companion on the desktop
        </label>
        <div className="dim as-note">Original placeholder avatar (no Live2D model bundled). Scripted replies — no network, no AI backend. Built by {DEV_CREDIT}.</div>
      </div>
    </div>
  );
}
