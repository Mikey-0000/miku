// Pure time-of-day logic for the Day/Night wallpaper: which phase it is, which art fits, and how it is tinted.
export type DayPhase = 'dawn' | 'day' | 'dusk' | 'night';
export const PHASES: DayPhase[] = ['dawn', 'day', 'dusk', 'night'];

export interface PhaseInfo {
  label: string;
  jp: string;
  /** First hour (inclusive) of the phase. */
  from: number;
  /** Tags of Miku illustrations that suit it (any match). */
  tags: string[];
  /** CSS background laid over the art. */
  tint: string;
  /** Ambient particle effect drawn over the art. */
  fx: 'snow' | 'rays' | 'motes' | 'fireflies';
}

export const PHASE_INFO: Record<DayPhase, PhaseInfo> = {
  dawn: { label: 'Sunrise', jp: '夜明け', from: 5, tags: ['window', 'sky', 'daydream'], tint: 'linear-gradient(to top, rgba(255,150,110,0.34), rgba(255,205,160,0.10) 55%, rgba(130,175,255,0.16))', fx: 'rays' },
  day: { label: 'Daytime', jp: '昼', from: 9, tags: ['headphones', 'music', 'wink', 'heart', 'glasses'], tint: 'linear-gradient(to bottom, rgba(180,235,255,0.14), rgba(255,255,255,0.04))', fx: 'motes' },
  dusk: { label: 'Dusk', jp: '夕暮れ', from: 17, tags: ['portrait', 'teal', 'longhair', 'circles'], tint: 'linear-gradient(to top, rgba(120,50,150,0.40), rgba(255,110,120,0.18) 60%, rgba(60,40,120,0.2))', fx: 'fireflies' },
  night: { label: 'Snowy night', jp: '雪夜', from: 21, tags: ['night', 'snow'], tint: 'linear-gradient(to bottom, rgba(4,12,45,0.55), rgba(8,20,60,0.35))', fx: 'snow' },
};

export function phaseAt(d: Date): DayPhase {
  const h = d.getHours();
  if (h >= 21 || h < 5) return 'night';
  if (h >= 17) return 'dusk';
  if (h >= 9) return 'day';
  return 'dawn';
}

/** An explicit user override wins over the clock. */
export const resolvePhase = (setting: 'auto' | DayPhase, d: Date): DayPhase => (setting === 'auto' ? phaseAt(d) : setting);

/** Milliseconds until the next phase boundary (always > 0), so a timer can switch scenes on the dot. */
export function msUntilNextPhase(d: Date): number {
  const boundaries = [5, 9, 17, 21];
  const next = new Date(d);
  next.setMinutes(0, 0, 0);
  const h = d.getHours();
  const nh = boundaries.find((b) => b > h);
  if (nh === undefined) {
    next.setDate(next.getDate() + 1);
    next.setHours(boundaries[0]);
  } else next.setHours(nh);
  return next.getTime() - d.getTime();
}

/** Illustrations that suit a phase; falls back to the whole set so the wallpaper is never empty. */
export function photosFor<T extends { tags?: string[] }>(phase: DayPhase, photos: T[]): T[] {
  const want = PHASE_INFO[phase].tags;
  const hit = photos.filter((p) => p.tags?.some((t) => want.includes(t)));
  return hit.length ? hit : photos;
}
