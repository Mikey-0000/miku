// Sleep timer: stop the music after a while (or at the end of the track), fading out gently.
export type SleepMode = { kind: 'off' } | { kind: 'time'; endsAt: number; minutes: number } | { kind: 'track' };

export const SLEEP_MINUTES = [15, 30, 45, 60, 90] as const;
export const FADE_MS = 15_000;

export const sleepOff = (): SleepMode => ({ kind: 'off' });
export const sleepIn = (minutes: number, now: number): SleepMode => {
  const m = Math.max(1, Math.min(240, Math.round(minutes)));
  return { kind: 'time', endsAt: now + m * 60_000, minutes: m };
};
export const sleepAtTrackEnd = (): SleepMode => ({ kind: 'track' });

/** Volume multiplier 0..1: full until the last FADE_MS, then a smooth fade to silence. */
export function fadeGain(m: SleepMode, now: number): number {
  if (m.kind !== 'time') return 1;
  const left = m.endsAt - now;
  if (left <= 0) return 0;
  if (left >= FADE_MS) return 1;
  const x = left / FADE_MS;
  return x * x; // gentle at first, quicker at the end (feels linear to the ear)
}

export const sleepExpired = (m: SleepMode, now: number): boolean => m.kind === 'time' && now >= m.endsAt;

export function label(m: SleepMode, now: number): string {
  if (m.kind === 'off') return 'Sleep timer off';
  if (m.kind === 'track') return 'Stops after this track';
  const s = Math.max(0, Math.ceil((m.endsAt - now) / 1000));
  return `Stops in ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// ── Playlist helpers ────────────────────────────────────────────────────────
export const moveItem = <T,>(list: T[], from: number, to: number): T[] => {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list;
  const out = [...list];
  const [x] = out.splice(from, 1);
  out.splice(to, 0, x);
  return out;
};
export const cleanPlaylistName = (s: string): string => s.replace(/\s+/g, ' ').trim().slice(0, 30) || 'Playlist';
