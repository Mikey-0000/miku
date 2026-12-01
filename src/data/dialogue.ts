// Contextual dialogue for the desktop companion (original lines).
export type Expression = 'neutral' | 'happy' | 'surprised' | 'sleepy' | 'wink' | 'glitch';

export interface Line {
  text: string;
  mood: Expression;
}

const l = (text: string, mood: Expression = 'neutral'): Line => ({ text, mood });

export const GREETINGS = {
  morning: [l('Good morning! Ready for a bright start?', 'happy'), l('Early session! The signal is crisp today.', 'happy')],
  afternoon: [l('Good afternoon. Shall we make something?', 'happy'), l('Afternoon already? Time flies in the circuit.', 'neutral')],
  evening: [l('Good evening. The stage lights are warming up.', 'wink'), l('Evening! Perfect time for music.', 'happy')],
  night: [l('It is late… but I will keep you company.', 'sleepy'), l('Night shift? I will keep the lights low.', 'sleepy')],
};

export const APP_OPEN: Record<string, Line[]> = {
  player: [l('Music! Import a track, or play one of the originals.', 'happy'), l('Watch the vinyl spin while the bars dance.', 'wink')],
  terminal: [l('Terminal opened. A few commands are not in "help"…', 'wink')],
  explorer: [l('Hidden files start with a dot. Just saying.', 'wink')],
  notepad: [l('Write freely. I save everything as you type.', 'happy')],
  gallery: [l('Pretty pictures! You can set any of them as wallpaper.', 'happy')],
  arcade: [l('Four keys: D F J K. Hit the notes on the line!', 'surprised')],
  archive: [l('The Archive has stories older than this desktop.', 'neutral')],
  monitor: [l('Those graphs are simulated, but the app list is real.', 'wink')],
  settings: [l('Try a new theme. Whole desktop, instantly.', 'happy')],
  assistant: [l('Hi! You opened my window. Ask me anything.', 'happy')],
};

export const THEME_LINES: Record<string, Line> = {
  classic: l('Classic turquoise. Home sweet home.', 'happy'),
  sakura: l('Sakura season! Mind the petals.', 'happy'),
  snow: l('Brr… but it looks so clean.', 'surprised'),
  corrupted: l('W-what happened to the colours?!', 'glitch'),
  custom: l('Ooh, your own colours. Very you.', 'wink'),
};

export const IDLE: Line[] = [
  l('Psst — did you try typing "39" in the terminal?', 'wink'),
  l('I like it when the visualiser is on.', 'happy'),
  l('Right-click the desktop for shortcuts.', 'neutral'),
  l('Alt + / shows every keyboard shortcut.', 'neutral'),
  l('Stretch your hands. Rhythm games are hard on wrists.', 'neutral'),
  l('Are you still there? I will wait.', 'sleepy'),
];

export const POKES: Line[] = [
  l('Hehe, that tickles!', 'happy'),
  l('Hey! Eyes up here.', 'surprised'),
  l('Boop.', 'wink'),
  l('Need something? Open my window to chat.', 'neutral'),
];

export const REPLIES: Array<{ match: RegExp; lines: Line[] }> = [
  { match: /\b(hi|hello|hey|yo)\b/i, lines: [l('Hello! Nice to see you.', 'happy')] },
  { match: /\b(help|what can you do)\b/i, lines: [l('I react to what you do on the desktop, tell stories from the Archive, and point out secrets. Ask about "music", "themes", "secrets" or "shortcuts".', 'happy')] },
  { match: /\b(music|song|play)\b/i, lines: [l('Open MIKU Player to import audio. There are three original demo tracks inside, too.', 'happy')] },
  { match: /\b(theme|colou?r)\b/i, lines: [l('Four themes: Classic, Sakura, Snow, and… Corrupted. Settings → Themes.', 'wink')] },
  { match: /\b(secret|hidden|easter)\b/i, lines: [l('Secrets? Hidden files start with a dot. Terminal knows a few words too.', 'wink')] },
  { match: /\b(shortcut|keyboard|key)\b/i, lines: [l('Press Alt + / for the full list.', 'neutral')] },
  { match: /\b(game|arcade|rhythm)\b/i, lines: [l('The Arcade uses D F J K. Earn an S rank for something golden.', 'surprised')] },
  { match: /\b(who|made|creator|developer)\b/i, lines: [l('MIKU OS was built by @Mikey0000.', 'happy')] },
  { match: /\b(leek|negi)\b/i, lines: [l('Leeks are serious business.', 'wink')] },
  { match: /\b(sad|tired|bored)\b/i, lines: [l('Take a breath. Want some music?', 'sleepy')] },
  { match: /\b(thanks|thank you)\b/i, lines: [l('Anytime!', 'happy')] },
];

export const FALLBACK: Line[] = [
  l('Hmm, I am not sure. Try "help", "music", "themes" or "secrets".', 'neutral'),
  l('I only know about this desktop — ask me about what is on it!', 'wink'),
];

export function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function timeBucket(hour: number): keyof typeof GREETINGS {
  if (hour < 5) return 'night';
  if (hour < 12) return 'morning';
  if (hour < 18) return 'afternoon';
  if (hour < 23) return 'evening';
  return 'night';
}

export function reply(input: string): Line {
  const hit = REPLIES.find((r) => r.match.test(input));
  return pick(hit ? hit.lines : FALLBACK);
}
