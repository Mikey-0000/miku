import { useMemo, useState } from 'react';
import type { AppProps } from '../AppView';
import { useCal } from '@/store/calStore';
import { MONTHS, WEEKDAYS, dateKey, eventsOn, monthGrid, nextUp, shiftMonth, specialOn, validDate, validTime } from '@/services/calendarLogic';
import { useSystem } from '@/store/systemStore';
import { cls } from '@/services/util';

export function Calendar(_: AppProps) {
  const events = useCal((s) => s.events);
  const today = dateKey(new Date());
  const [ym, setYm] = useState(() => ({ year: new Date().getFullYear(), month: new Date().getMonth() }));
  const [sel, setSel] = useState(today);
  const [title, setTitle] = useState('');
  const [time, setTime] = useState('');
  const grid = useMemo(() => monthGrid(ym.year, ym.month), [ym]);
  const dayEvents = eventsOn(events, sel);
  const special = specialOn(sel);
  const upcoming = nextUp(events, new Date(), 4);
  const add = () => {
    if (!title.trim()) return;
    if (!validDate(sel) || !validTime(time)) return useSystem.getState().notify('Check the date and time', 'Use a real date and a time like 09:30.', 'warn');
    if (useCal.getState().add(title, sel, time)) { setTitle(''); setTime(''); }
  };
  const go = (by: number) => setYm((v) => shiftMonth(v.year, v.month, by));

  return (
    <div className="cal" data-testid="calendar">
      <section className="cal-grid-wrap">
        <header className="cal-head">
          <button className="btn small" onClick={() => go(-1)} aria-label="Previous month" data-testid="cal-prev">‹</button>
          <b data-testid="cal-title">{MONTHS[ym.month]} {ym.year}</b>
          <button className="btn small" onClick={() => go(1)} aria-label="Next month" data-testid="cal-next">›</button>
          <button className="btn small" onClick={() => { setYm({ year: new Date().getFullYear(), month: new Date().getMonth() }); setSel(today); }} data-testid="cal-today">Today</button>
        </header>
        <div className="cal-grid" role="grid" aria-label={`${MONTHS[ym.month]} ${ym.year}`}>
          {WEEKDAYS.map((w) => <div key={w} className="cal-wd" role="columnheader">{w}</div>)}
          {grid.map((c) => {
            const n = events.filter((e) => e.date === c.date).length;
            const sp = specialOn(c.date);
            return (
              <button key={c.date} role="gridcell" className={cls('cal-day', !c.inMonth && 'out', c.date === today && 'today', c.date === sel && 'sel', sp && 'special')} aria-selected={c.date === sel} aria-label={`${c.date}${sp ? ', ' + sp : ''}${n ? `, ${n} event${n === 1 ? '' : 's'}` : ''}`} data-date={c.date} onClick={() => { setSel(c.date); if (!c.inMonth) setYm({ year: Number(c.date.slice(0, 4)), month: Number(c.date.slice(5, 7)) - 1 }); }}>
                {c.day}
                {(n > 0 || sp) && <i className="cal-dot" aria-hidden="true">{sp ? '★' : '•'}{n > 1 ? n : ''}</i>}
              </button>
            );
          })}
        </div>
      </section>
      <section className="cal-side">
        <h3 data-testid="cal-sel">{sel}</h3>
        {special && <p className="cal-special" data-testid="cal-special">★ {special}</p>}
        <ul className="cal-events" data-testid="cal-events">
          {dayEvents.length === 0 && <li className="dim">No events.</li>}
          {dayEvents.map((e) => (
            <li key={e.id} data-event={e.id}><span className="dim">{e.time || 'all day'}</span> {e.title}{' '}
              <button className="btn small danger" onClick={() => useCal.getState().remove(e.id)} aria-label={`Delete ${e.title}`}>×</button></li>
          ))}
        </ul>
        <div className="st-row">
          <input className="fc-in" value={title} placeholder="New event…" maxLength={80} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} aria-label="Event title" data-testid="cal-title-in" />
          <input type="time" value={time} onChange={(e) => setTime(e.target.value)} aria-label="Event time (optional)" data-testid="cal-time-in" />
          <button className="btn small on" onClick={add} data-testid="cal-add">Add</button>
        </div>
        <p className="dim">Reminders appear in the notification centre when they are due.</p>
        <h3>Coming up</h3>
        <ul className="cal-events" data-testid="cal-upcoming">
          {upcoming.length === 0 && <li className="dim">Nothing scheduled.</li>}
          {upcoming.map((e) => <li key={e.id}><span className="dim">{e.date} {e.time}</span> {e.title}</li>)}
        </ul>
      </section>
    </div>
  );
}
