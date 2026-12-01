// Seasonal events: which one is on for a given date, countdowns, and the particle style it uses.
export type SeasonId = 'winter' | 'spring' | 'birthday';
export type SeasonSetting = 'auto' | 'off' | SeasonId;

export interface Season {
  id: SeasonId;
  name: string;
  jp: string;
  particles: 'snow' | 'petals' | 'confetti';
  /** Short text for the tray/lock screen. */
  chip: string;
}

export const SEASONS: Record<SeasonId, Omit<Season, 'chip'>> = {
  winter: { id: 'winter', name: 'Snow Festival', jp: '雪ミク', particles: 'snow' },
  spring: { id: 'spring', name: 'Sakura Season', jp: '桜ミク', particles: 'petals' },
  birthday: { id: 'birthday', name: 'Miku’s Birthday', jp: '誕生日', particles: 'confetti' },
};

/** Calendar rules (local time): birthday 31 Aug; spring 20 Mar–20 Apr; winter 1 Dec–5 Jan. Birthday wins over anything else. */
export function seasonOn(d: Date): SeasonId | null {
  const m = d.getMonth() + 1;
  const day = d.getDate();
  if (m === 8 && day === 31) return 'birthday';
  if ((m === 3 && day >= 20) || (m === 4 && day <= 20)) return 'spring';
  if (m === 12 || (m === 1 && day <= 5)) return 'winter';
  return null;
}

export function resolveSeason(setting: SeasonSetting, d: Date): SeasonId | null {
  if (setting === 'off') return null;
  if (setting === 'auto') return seasonOn(d);
  return setting;
}

export interface Countdown {
  label: string;
  days: number;
  hours: number;
  minutes: number;
  done: boolean;
}

/** Time until the next occurrence of month/day (1-based month) at 00:00 local. `done` when it is that day. */
export function countdownTo(now: Date, month: number, day: number, label: string): Countdown {
  if (now.getMonth() + 1 === month && now.getDate() === day) return { label, days: 0, hours: 0, minutes: 0, done: true };
  let target = new Date(now.getFullYear(), month - 1, day, 0, 0, 0, 0);
  if (target.getTime() <= now.getTime()) target = new Date(now.getFullYear() + 1, month - 1, day, 0, 0, 0, 0);
  const ms = target.getTime() - now.getTime();
  const mins = Math.floor(ms / 60000);
  return { label, days: Math.floor(mins / 1440), hours: Math.floor((mins % 1440) / 60), minutes: mins % 60, done: false };
}

/** The countdown shown for a season (winter → Christmas, then New Year; spring → none; birthday → none). */
export function seasonCountdown(id: SeasonId | null, now: Date): Countdown | null {
  if (id !== 'winter') return null;
  const m = now.getMonth() + 1;
  const day = now.getDate();
  if (m === 12 && day <= 25) return countdownTo(now, 12, 25, 'Christmas');
  if (m === 12) return countdownTo(now, 1, 1, 'New Year');
  if (m === 1 && day === 1) return { label: 'New Year', days: 0, hours: 0, minutes: 0, done: true };
  return null;
}

export function chipText(id: SeasonId | null, now: Date): string {
  if (!id) return '';
  if (id === 'birthday') return '🎂 Happy birthday, Miku!';
  if (id === 'spring') return '🌸 Sakura season';
  const c = seasonCountdown(id, now);
  if (!c) return '❄ Snow Festival';
  if (c.done) return c.label === 'Christmas' ? '🎄 Merry Christmas!' : '🎆 Happy New Year!';
  return `❄ ${c.days}d ${c.hours}h to ${c.label}`;
}

/** Local-day key used to show a seasonal greeting once per day. */
export const dayStamp = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const SEASON_GREETING: Record<SeasonId, string> = {
  winter: 'The Snow Festival is on! Snow is falling on your desktop.',
  spring: 'Sakura season — petals are drifting in.',
  birthday: 'It’s August 31st — Miku’s birthday! Let’s celebrate.',
};

/** How many particles to draw for a viewport (kept small on phones and with reduced motion). */
export function particleCount(w: number, h: number, reduced: boolean): number {
  if (reduced) return 0;
  return Math.max(12, Math.min(90, Math.round((w * h) / 18000)));
}

/** Advance one particle; wraps around the viewport. `t` is seconds, `i` a stable index for variety. */
export function stepParticle(p: { x: number; y: number; vx: number; vy: number; rot: number }, dt: number, w: number, h: number): { x: number; y: number; vx: number; vy: number; rot: number } {
  let x = p.x + p.vx * dt;
  let y = p.y + p.vy * dt;
  if (y > h + 12) { y = -12; x = (x * 7919) % w; }
  if (x < -12) x = w + 12;
  if (x > w + 12) x = -12;
  return { ...p, x: Math.abs(x), y, rot: p.rot + dt * 40 };
}
