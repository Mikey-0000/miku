import { create } from './createStore';
import { loadJSON, saveJSON } from '@/services/storage';
import { addEvent, dueEvents, markNotified, prune, removeEvent, sanitizeEvents, specialOn, dateKey, type CalEvent } from '@/services/calendarLogic';
import { uid } from '@/services/util';
import { useSystem } from './systemStore';

const KEY = 'miku-os:calendar:v1';

interface CalStore {
  events: CalEvent[];
  add: (title: string, date: string, time: string) => boolean;
  remove: (id: string) => void;
  /** Announce events that have come due (called every 20 s and on start-up). */
  check: (now?: Date) => number;
}

export const useCal = create<CalStore>()((set, get) => {
  const put = (events: CalEvent[]) => { set({ events }); saveJSON(KEY, events); };
  return {
    events: sanitizeEvents(loadJSON<unknown>(KEY, [])),
    add: (title, date, time) => {
      const next = addEvent(get().events, title, date, time, uid('e'));
      if (next === get().events) return false;
      put(next);
      get().check();
      return true;
    },
    remove: (id) => put(removeEvent(get().events, id)),
    check: (now = new Date()) => {
      const due = dueEvents(get().events, now);
      if (due.length === 0) return 0;
      const sys = useSystem.getState();
      // Only announce things from today; older missed ones are marked quietly after a single summary.
      const today = dateKey(now);
      const fresh = due.filter((e) => e.date === today);
      const missed = due.length - fresh.length;
      for (const e of fresh) sys.notify(`📅 ${e.title}`, e.time ? `Today at ${e.time}` : 'Today', 'info');
      if (missed > 0) sys.notify('Missed events', `${missed} event${missed === 1 ? '' : 's'} came due while you were away.`, 'info');
      put(prune(markNotified(get().events, due.map((e) => e.id)), now));
      return due.length;
    },
  };
});

export const specialToday = (now = new Date()): string | null => specialOn(dateKey(now));
