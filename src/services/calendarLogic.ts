// Mini calendar: a month grid, your own events, a few built-in special days, and "what is due now" for reminders.
export interface CalEvent { id: string; title: string; date: string; time: string; notified: boolean }
export const MAX_EVENTS = 300;

export const SPECIAL: Record<string, string> = {
  '03-09': 'Miku Day (3/9)',
  '08-31': "Miku's birthday",
  '12-25': 'Christmas Day',
  '12-31': "New Year's Eve",
};

export const pad = (n: number): string => String(n).padStart(2, '0');
export const ymd = (y: number, m: number, d: number): string => `${y}-${pad(m + 1)}-${pad(d)}`;
export const dateKey = (d: Date): string => ymd(d.getFullYear(), d.getMonth(), d.getDate());
export const timeKey = (d: Date): string => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

export function validDate(s: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(y, mo - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d;
}
export const validTime = (s: string): boolean => s === '' || /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

export interface Cell { date: string; day: number; inMonth: boolean }

/** 6 weeks × 7 days starting on Sunday, always 42 cells so the grid never jumps in height. */
export function monthGrid(year: number, month: number): Cell[] {
  const first = new Date(year, month, 1);
  const start = new Date(year, month, 1 - first.getDay());
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    return { date: dateKey(d), day: d.getDate(), inMonth: d.getMonth() === month };
  });
}

export const shiftMonth = (year: number, month: number, by: number): { year: number; month: number } => {
  const d = new Date(year, month + by, 1);
  return { year: d.getFullYear(), month: d.getMonth() };
};

export const specialOn = (date: string): string | null => SPECIAL[date.slice(5)] ?? null;

const cmp = (a: CalEvent, b: CalEvent) => (a.date + (a.time || '00:00')).localeCompare(b.date + (b.time || '00:00')) || a.title.localeCompare(b.title);
export const sortEvents = (e: CalEvent[]): CalEvent[] => [...e].sort(cmp);
export const eventsOn = (e: CalEvent[], date: string): CalEvent[] => sortEvents(e.filter((x) => x.date === date));

export function addEvent(list: CalEvent[], title: string, date: string, time: string, id: string): CalEvent[] {
  const t = title.trim().slice(0, 80);
  if (!t || !validDate(date) || !validTime(time) || list.length >= MAX_EVENTS) return list;
  return [...list, { id, title: t, date, time, notified: false }];
}
export const removeEvent = (list: CalEvent[], id: string): CalEvent[] => list.filter((e) => e.id !== id);

/** Events whose moment has arrived and have not been announced. All-day events are due from midnight. */
export function dueEvents(list: CalEvent[], now: Date): CalEvent[] {
  const today = dateKey(now);
  const t = timeKey(now);
  return list.filter((e) => !e.notified && (e.date < today || (e.date === today && (e.time === '' || e.time <= t))));
}
export const markNotified = (list: CalEvent[], ids: string[]): CalEvent[] => list.map((e) => (ids.includes(e.id) ? { ...e, notified: true } : e));

/** Drop events that finished more than `days` ago so the list cannot grow forever. */
export function prune(list: CalEvent[], now: Date, days = 60): CalEvent[] {
  const cutoff = dateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - days));
  return list.filter((e) => e.date >= cutoff);
}

export function nextUp(list: CalEvent[], now: Date, n = 3): CalEvent[] {
  const today = dateKey(now);
  return sortEvents(list.filter((e) => e.date >= today)).slice(0, n);
}

export function sanitizeEvents(raw: unknown): CalEvent[] {
  if (!Array.isArray(raw)) return [];
  const out: CalEvent[] = [];
  for (const e of raw) {
    if (!e || typeof e !== 'object') continue;
    const r = e as Record<string, unknown>;
    if (typeof r.id !== 'string' || typeof r.title !== 'string' || typeof r.date !== 'string' || !validDate(r.date)) continue;
    const time = typeof r.time === 'string' && validTime(r.time) ? r.time : '';
    out.push({ id: r.id.slice(0, 40), title: r.title.slice(0, 80), date: r.date, time, notified: !!r.notified });
    if (out.length >= MAX_EVENTS) break;
  }
  return out;
}

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
