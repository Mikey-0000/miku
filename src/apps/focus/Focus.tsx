import { useEffect, useState } from 'react';
import type { AppProps } from '../AppView';
import { useFocus } from '@/store/focusStore';
import { dayKey } from '@/services/dailyLogic';
import { doneCount, fmt, phaseMs, pomosToday, remaining, running, type Phase } from '@/services/focusLogic';
import { cls } from '@/services/util';

const LABEL: Record<Phase, string> = { focus: 'Focus', short: 'Short break', long: 'Long break' };

export function Focus(_: AppProps) {
  const f = useFocus();
  const s = f.s;
  const [now, setNow] = useState(() => Date.now());
  const [text, setText] = useState('');
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);
  const left = remaining(s, now);
  const total = phaseMs(s.cfg, s.phase);
  const pct = Math.max(0, Math.min(100, ((total - left) / total) * 100));
  const active = s.tasks.find((t) => t.id === s.activeId);
  const submit = () => { if (text.trim()) { f.add(text); setText(''); } };

  return (
    <div className="fc" data-testid="focus">
      <section className="fc-timer" data-phase={s.phase} data-running={running(s)}>
        <div className="fc-tabs" role="tablist" aria-label="Timer phase">
          {(['focus', 'short', 'long'] as Phase[]).map((p) => (
            <button key={p} role="tab" aria-selected={s.phase === p} className={cls('btn small', s.phase === p && 'on')} onClick={() => f.setPhase(p)} data-phase-tab={p}>{LABEL[p]}</button>
          ))}
        </div>
        <div className="fc-clock" role="timer" aria-label={`${LABEL[s.phase]} time left`} data-testid="fc-time">{fmt(left)}</div>
        <div className="fc-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} aria-label="Phase progress"><i style={{ width: `${pct}%` }} /></div>
        <p className="dim fc-now" data-testid="fc-now">{s.phase === 'focus' ? (active ? `Working on: ${active.text}` : 'No task selected — add one below, or just focus.') : 'Rest your eyes. Miku is watching the clock.'}</p>
        <div className="st-row">
          {running(s)
            ? <button className="btn on" onClick={f.pause} data-testid="fc-pause">Pause</button>
            : <button className="btn on" onClick={f.start} data-testid="fc-start">{s.left !== null ? 'Resume' : 'Start'}</button>}
          <button className="btn" onClick={f.reset} data-testid="fc-reset">Reset</button>
          <button className="btn" onClick={f.skip} data-testid="fc-skip" title="Skip this phase (no credit)">Skip</button>
        </div>
        <p className="dim" data-testid="fc-stats">Today: {pomosToday(s, dayKey(new Date()))} · Set: {s.cycle}/{s.cfg.every} · All time: {s.total}</p>
        <details className="fc-cfg">
          <summary>Timer lengths</summary>
          {(['focus', 'short', 'long', 'every'] as const).map((k) => (
            <label key={k} className="st-slider">{k === 'every' ? 'Long break every' : LABEL[k as Phase]} (min)
              <input type="number" value={s.cfg[k]} min={1} onChange={(e) => f.setCfg({ [k]: Number(e.target.value) })} aria-label={k === 'every' ? 'Sessions before a long break' : `${LABEL[k as Phase]} minutes`} data-cfg={k} />
            </label>
          ))}
        </details>
      </section>
      <section className="fc-tasks">
        <h3>To-do <span className="dim">{doneCount(s)}/{s.tasks.length} done</span></h3>
        <div className="st-row">
          <input className="fc-in" value={text} placeholder="Add a task…" maxLength={120} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && submit()} aria-label="New task" data-testid="fc-new" />
          <button className="btn small on" onClick={submit} data-testid="fc-add">Add</button>
        </div>
        <ul className="fc-list" data-testid="fc-list">
          {s.tasks.length === 0 && <li className="dim">Nothing yet. Small tasks finish faster.</li>}
          {s.tasks.map((t) => (
            <li key={t.id} className={cls(t.done && 'done', s.activeId === t.id && 'active')} data-task={t.id}>
              <input type="checkbox" checked={t.done} onChange={() => f.toggle(t.id)} aria-label={`Done: ${t.text}`} />
              <button className="fc-name" onClick={() => f.activate(t.id)} disabled={t.done} aria-pressed={s.activeId === t.id} title="Work on this task">{t.text}</button>
              <span className="dim" title="Focus sessions spent">🍅 {t.pomos}</span>
              <button className="btn small danger" onClick={() => f.remove(t.id)} aria-label={`Delete ${t.text}`}>×</button>
            </li>
          ))}
        </ul>
        {doneCount(s) > 0 && <button className="btn small" onClick={f.clearDone} data-testid="fc-clear">Clear finished</button>}
      </section>
    </div>
  );
}
