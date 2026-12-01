// Natural-language commands for the Assistant. Pure parsing: no stores, no DOM (see intentRun.ts).
import { APPS } from '@/data/apps';
import { THEMES } from '@/data/catalog';
import type { WidgetKind } from '@/store/widgetStore';

export type Intent =
  | { kind: 'open'; app: string }
  | { kind: 'play'; mood: 'upbeat' | 'calm' | 'any' | 'title'; title?: string }
  | { kind: 'pause' }
  | { kind: 'resume' }
  | { kind: 'next' }
  | { kind: 'prev' }
  | { kind: 'theme'; id: string }
  | { kind: 'slideshow' }
  | { kind: 'daynight' }
  | { kind: 'stage' }
  | { kind: 'desk'; n: number }
  | { kind: 'snap'; side: 'left' | 'right' }
  | { kind: 'widget'; widget: WidgetKind }
  | { kind: 'taskview' }
  | { kind: 'lock' }
  | { kind: 'volume'; dir: 'up' | 'down' | 'mute' }
  | { kind: 'time' };

export interface TrackRef {
  id: string;
  title: string;
  bpm?: number;
}

const APP_ALIASES: Record<string, string> = {
  files: 'explorer', file: 'explorer', explorer: 'explorer', folder: 'explorer', folders: 'explorer',
  music: 'player', player: 'player', songs: 'player',
  terminal: 'terminal', console: 'terminal', shell: 'terminal', command: 'terminal',
  gallery: 'gallery', photos: 'gallery', pictures: 'gallery', images: 'gallery',
  settings: 'settings', preferences: 'settings', options: 'settings',
  notepad: 'notepad', notes: 'notepad', note: 'notepad',
  assistant: 'assistant',
  archive: 'archive', wiki: 'archive',
  arcade: 'arcade', game: 'arcade', games: 'arcade', rhythm: 'arcade',
  monitor: 'monitor', stats: 'monitor', 'task manager': 'monitor',
  achievements: 'achievements', trophies: 'achievements', achievement: 'achievements',
};

const UP = /\b(upbeat|energetic|energy|fast|hype|dance|dancing|happy|lively|pump|bright|peppy)\b/;
const CALM = /\b(calm|slow|chill|relax|relaxing|soft|sleepy|quiet|gentle|mellow|sad)\b/;

export function parseIntent(raw: string, tracks: TrackRef[] = []): Intent | null {
  const t = raw.toLowerCase().trim().replace(/[?!.]+$/g, '');
  if (!t) return null;

  if (/\b(concert mode|stage mode|start (the )?concert|take the stage)\b/.test(t) || /^(the )?(concert|stage)$/.test(t)) return { kind: 'stage' };
  if (/\b(task view|overview|show all windows|mission control)\b/.test(t)) return { kind: 'taskview' };
  if (/^(please )?lock( (the )?(screen|computer|os|it|pc))?$/.test(t)) return { kind: 'lock' };
  const desk = /\b(?:desktop|desk|workspace)\s*([1-4])\b/.exec(t) ?? /\b(?:go to|switch to|move to)\s+(?:the\s+)?(?:(first|second|third|fourth))\s+(?:desktop|desk|workspace)\b/.exec(t);
  if (desk) {
    const word: Record<string, number> = { first: 1, second: 2, third: 3, fourth: 4 };
    return { kind: 'desk', n: Number(desk[1]) || word[desk[1]] };
  }
  if (/\bsnap\b/.test(t) || /\b(tile|dock)\b/.test(t)) {
    if (/\bleft\b/.test(t)) return { kind: 'snap', side: 'left' };
    if (/\bright\b/.test(t)) return { kind: 'snap', side: 'right' };
  }
  if (/\b(day\s*\/?\s*night|time of day|sunrise|sunset|snowy night)\b/.test(t) && /\b(wallpaper|background|scene)\b|\bday\s*\/?\s*night\b/.test(t)) return { kind: 'daynight' };
  if (/\bslideshow\b/.test(t) || /\bwallpaper\b.*\b(miku|photos|pictures|art)\b/.test(t)) return { kind: 'slideshow' };
  if (/\b(widget|widgets|sticky|clock widget)\b/.test(t) || /\b(show|add)\b.*\b(clock|mood|visuali[sz]er)\b/.test(t)) {
    if (/\b(note|sticky)\b/.test(t)) return { kind: 'widget', widget: 'notes' };
    if (/\bmood\b/.test(t)) return { kind: 'widget', widget: 'mood' };
    if (/\bvisuali[sz]er\b/.test(t)) return { kind: 'widget', widget: 'viz' };
    return { kind: 'widget', widget: 'clock' };
  }
  const theme = THEMES.find((th) => new RegExp(`\\b${th.id}\\b`).test(t));
  if (theme && /\b(theme|switch|make it|change|go|use)\b/.test(t)) return { kind: 'theme', id: theme.id };

  if (/\b(volume|louder|quieter|mute|unmute|turn (it )?(up|down))\b/.test(t)) {
    if (/\bmute\b/.test(t) && !/\bunmute\b/.test(t)) return { kind: 'volume', dir: 'mute' };
    if (/\b(down|quieter|lower|softer)\b/.test(t)) return { kind: 'volume', dir: 'down' };
    return { kind: 'volume', dir: 'up' };
  }
  if (/^(please )?(next|skip)( (song|track|one))?$/.test(t) || /\b(next|skip) (song|track|one)\b/.test(t)) return { kind: 'next' };
  if (/\b(previous|prev)( (song|track|one))?\b/.test(t) || /\bgo back (a |one )?(song|track)\b/.test(t)) return { kind: 'prev' };
  if (/\bpause\b/.test(t) || /^(please )?(stop|silence)( the)?( music| song| track| playing| playback)?$/.test(t) || /\bstop (the )?(music|song|track|playing)\b/.test(t)) return { kind: 'pause' };
  if (/\b(resume|continue|unpause)\b/.test(t)) return { kind: 'resume' };

  if (/\b(play|put on|start|queue|sing|dj)\b/.test(t)) {
    if (UP.test(t)) return { kind: 'play', mood: 'upbeat' };
    if (CALM.test(t)) return { kind: 'play', mood: 'calm' };
    const hit = tracks.find((tr) => tr.title.length > 2 && t.includes(tr.title.toLowerCase()));
    if (hit) return { kind: 'play', mood: 'title', title: hit.title };
    if (/\b(music|song|something|anything|a track|tune|tunes|some)\b|^play$/.test(t)) return { kind: 'play', mood: 'any' };
  }

  if (/\b(what('?s| is) the time|what time|time is it|current time)\b/.test(t)) return { kind: 'time' };

  const opener = /\b(open|launch|start|show( me)?|go to|run|take me to|bring up)\b\s+(?:the |my |a )?(.+)$/.exec(t);
  if (opener) {
    const target = opener[3].trim();
    for (const [alias, app] of Object.entries(APP_ALIASES)) if (target === alias || target.startsWith(`${alias} `) || target.endsWith(` ${alias}`) || target.includes(alias)) return { kind: 'open', app };
    const direct = APPS.find((a) => target.includes(a.id) || target.includes(a.title.toLowerCase()));
    if (direct) return { kind: 'open', app: direct.id };
  }
  return null;
}

/** Pick a track by feel: highest tempo for "upbeat", lowest for "calm" (unknown tempos count as 100 BPM). */
export function pickByMood(tracks: TrackRef[], mood: 'upbeat' | 'calm' | 'any', currentId = ''): TrackRef | null {
  if (!tracks.length) return null;
  const pool = tracks.length > 1 ? tracks.filter((t) => t.id !== currentId) : tracks;
  if (mood === 'any') return pool[Math.floor(Math.random() * pool.length)];
  const bpm = (t: TrackRef) => t.bpm ?? 100;
  return [...pool].sort((a, b) => (mood === 'upbeat' ? bpm(b) - bpm(a) : bpm(a) - bpm(b)))[0];
}
