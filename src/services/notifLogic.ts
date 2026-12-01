// Pure notification-centre logic: history bookkeeping and Do Not Disturb rules.
export type NotifKind = 'info' | 'success' | 'warn' | 'secret';
export interface Notif {
  id: string;
  title: string;
  body?: string;
  kind: NotifKind;
  ts: number;
  read?: boolean;
}

export const HISTORY_MAX = 50;

/** Do Not Disturb mutes pop-up toasts and sounds; notifications still land in the centre. */
export const shouldToast = (dnd: boolean): boolean => !dnd;

/** Newest first, capped. Entries arrive unread. */
export function addNotif(history: Notif[], n: Notif, max = HISTORY_MAX): Notif[] {
  return [{ ...n, read: false }, ...history].slice(0, max);
}

export const unreadCount = (history: Notif[]): number => history.filter((n) => !n.read).length;
export const markAllRead = (history: Notif[]): Notif[] => (unreadCount(history) ? history.map((n) => (n.read ? n : { ...n, read: true })) : history);
export const dismissNotif = (history: Notif[], id: string): Notif[] => history.filter((n) => n.id !== id);

/** Group entries into "Today" / "Earlier" buckets for display. */
export function groupByDay(history: Notif[], now = Date.now()): Array<{ label: string; items: Notif[] }> {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const today = history.filter((n) => n.ts >= start.getTime());
  const earlier = history.filter((n) => n.ts < start.getTime());
  return [
    { label: 'Today', items: today },
    { label: 'Earlier', items: earlier },
  ].filter((g) => g.items.length > 0);
}
