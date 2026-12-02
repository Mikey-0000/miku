// The companion's bond with you: points, levels, daily caps (so it cannot be ground), and what each level unlocks.
export type Source = 'visit' | 'poke' | 'app' | 'music' | 'arcade' | 'puzzle' | 'daily' | 'leek' | 'lyrics' | 'synth' | 'focus';

/** Points per event and the most that source can add per day. */
export const RULES: Record<Source, { pts: number; cap: number }> = {
  visit: { pts: 5, cap: 5 },
  poke: { pts: 1, cap: 5 },
  app: { pts: 1, cap: 8 },
  music: { pts: 2, cap: 10 },
  arcade: { pts: 3, cap: 15 },
  puzzle: { pts: 3, cap: 9 },
  daily: { pts: 10, cap: 10 },
  leek: { pts: 3, cap: 15 },
  lyrics: { pts: 4, cap: 8 },
  synth: { pts: 3, cap: 9 },
  focus: { pts: 3, cap: 12 },
};

export const LEVELS = [
  { name: 'Just met', jp: '初対面', min: 0 },
  { name: 'Acquaintance', jp: '知り合い', min: 20 },
  { name: 'Friend', jp: '友達', min: 60 },
  { name: 'Close friend', jp: '親友', min: 140 },
  { name: 'Best friend', jp: '大親友', min: 280 },
  { name: 'Bandmate', jp: 'バンドメイト', min: 500 },
] as const;
export const MAX_LEVEL = LEVELS.length - 1;

export const levelOf = (points: number): number => {
  let l = 0;
  for (let i = 0; i < LEVELS.length; i++) if (points >= LEVELS[i].min) l = i;
  return l;
};

export function progress(points: number): { level: number; into: number; need: number; ratio: number } {
  const level = levelOf(points);
  if (level >= MAX_LEVEL) return { level, into: points - LEVELS[MAX_LEVEL].min, need: 0, ratio: 1 };
  const lo = LEVELS[level].min;
  const hi = LEVELS[level + 1].min;
  return { level, into: points - lo, need: hi - lo, ratio: (points - lo) / (hi - lo) };
}

export interface Outfit {
  id: string;
  name: string;
  jp: string;
  /** Unlocked by reaching this bond level… */
  level?: number;
  /** …or by experiencing this season. */
  season?: 'winter' | 'spring' | 'birthday';
}
export const OUTFITS: Outfit[] = [
  { id: 'none', name: 'Plain', jp: 'ノーマル', level: 0 },
  { id: 'headphones', name: 'Headphones', jp: 'ヘッドホン', level: 1 },
  { id: 'scarf', name: 'Scarf', jp: 'マフラー', level: 2 },
  { id: 'idol', name: 'Idol headset', jp: 'アイドル', level: 3 },
  { id: 'crown', name: 'Diva crown', jp: 'ティアラ', level: 5 },
  { id: 'santa', name: 'Santa hat', jp: 'サンタ', season: 'winter' },
  { id: 'sakura', name: 'Sakura crown', jp: '桜', season: 'spring' },
  { id: 'party', name: 'Party hat', jp: 'パーティー', season: 'birthday' },
];

export interface Bond {
  points: number;
  outfit: string;
  seasons: string[]; // seasons you have been here for
  today: { day: string; by: Partial<Record<Source, number>> };
  visits: number;
  lastVisit: string;
  leeks: number; // leeks Mini Miku has eaten
  met: string; // day stamp of first visit
}

export const newBond = (day = ''): Bond => ({ points: 0, outfit: 'none', seasons: [], today: { day, by: {} }, visits: 0, lastVisit: '', leeks: 0, met: day });

export const isUnlocked = (b: Pick<Bond, 'points' | 'seasons'>, o: Outfit): boolean =>
  (o.level !== undefined && levelOf(b.points) >= o.level) || (o.season !== undefined && b.seasons.includes(o.season));
export const unlockedOutfits = (b: Pick<Bond, 'points' | 'seasons'>): Outfit[] => OUTFITS.filter((o) => isUnlocked(b, o));

export interface GainResult {
  bond: Bond;
  gained: number;
  leveledUp: boolean;
  unlocked: Outfit[];
}

/** Award points for `src` on `day`, respecting the per-source daily cap. Pure. */
export function gain(b: Bond, src: Source, day: string, times = 1): GainResult {
  const rule = RULES[src];
  const today = b.today.day === day ? b.today : { day, by: {} };
  const used = today.by[src] ?? 0;
  const pts = Math.max(0, Math.min(rule.pts * times, rule.cap - used));
  if (pts === 0 && b.today.day === day) return { bond: b, gained: 0, leveledUp: false, unlocked: [] };
  const before = levelOf(b.points);
  const next: Bond = { ...b, points: b.points + pts, today: { day, by: { ...today.by, [src]: used + pts } } };
  const after = levelOf(next.points);
  const newly = OUTFITS.filter((o) => o.level !== undefined && o.level > before && o.level <= after);
  return { bond: next, gained: pts, leveledUp: after > before, unlocked: newly };
}

/** A first desktop visit of the day: counts the visit and records the season, if any. */
export function visit(b: Bond, day: string, season: string | null): GainResult & { newDay: boolean } {
  if (b.lastVisit === day) return { bond: b, gained: 0, leveledUp: false, unlocked: [], newDay: false };
  let bond: Bond = { ...b, visits: b.visits + 1, lastVisit: day, met: b.met || day };
  const seasonOutfit = season && !bond.seasons.includes(season) ? OUTFITS.filter((o) => o.season === season) : [];
  if (season && !bond.seasons.includes(season)) bond = { ...bond, seasons: [...bond.seasons, season] };
  const g = gain(bond, 'visit', day);
  return { ...g, unlocked: [...g.unlocked, ...seasonOutfit], newDay: true };
}

export function sanitizeBond(raw: unknown): Bond {
  const base = newBond();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<Bond>;
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
  const b: Bond = {
    points: num(r.points),
    outfit: typeof r.outfit === 'string' ? r.outfit : 'none',
    seasons: Array.isArray(r.seasons) ? r.seasons.filter((s): s is string => typeof s === 'string').slice(0, 5) : [],
    today: { day: typeof r.today?.day === 'string' ? r.today.day : '', by: typeof r.today?.by === 'object' && r.today.by ? (r.today.by as Bond['today']['by']) : {} },
    visits: num(r.visits),
    lastVisit: typeof r.lastVisit === 'string' ? r.lastVisit : '',
    leeks: num(r.leeks),
    met: typeof r.met === 'string' ? r.met : '',
  };
  // an outfit you do not own (corrupt file, or edited by hand) falls back to plain
  const o = OUTFITS.find((x) => x.id === b.outfit);
  if (!o || !isUnlocked(b, o)) b.outfit = 'none';
  return b;
}

/** Lines the companion can say, by the level at which she learns them. */
export const BOND_LINES: Array<Array<{ text: string; mood: 'happy' | 'wink' | 'neutral' | 'surprised' }>> = [
  [{ text: 'Nice to meet you!', mood: 'happy' }],
  [{ text: 'You are getting the hang of this place.', mood: 'happy' }, { text: 'I like it when you play music.', mood: 'wink' }],
  [{ text: 'Friend! I saved you the good window.', mood: 'happy' }, { text: 'Want to hear a secret? Press 3 then 9 in the terminal… try “39”.', mood: 'wink' }],
  [{ text: 'You always know what I want to hear.', mood: 'happy' }, { text: 'Let us write a song together some day.', mood: 'wink' }],
  [{ text: 'Best friends forever. Synth Studio is calling us!', mood: 'surprised' }, { text: 'I would never leave this desktop without you.', mood: 'happy' }],
  [{ text: 'Bandmates! The stage is ours.', mood: 'surprised' }, { text: 'You have become my favourite producer.', mood: 'happy' }],
];

/** All lines learned up to and including `level`. */
export const knownLines = (level: number) => BOND_LINES.slice(0, Math.min(level, MAX_LEVEL) + 1).flat();

export const LEVEL_UP_TEXT = (level: number): string => `Bond level ${level}: ${LEVELS[Math.min(level, MAX_LEVEL)].name}!`;
