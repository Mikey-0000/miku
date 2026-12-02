// Terminal extras: pipes and redirection, the fake package manager (mpm) with silly installable commands,
// and tiny text games. Everything is pure — randomness and the clock are injected so tests are deterministic.

export type Kind = 'out' | 'err' | 'dim' | 'accent' | 'art' | 'pink';
export interface Line { text: string; kind?: Kind }
const ln = (text: string, kind?: Kind): Line => ({ text, kind });

// ── Splitting a command line ────────────────────────────────────────────────

/** Split on an unquoted separator character (e.g. `|`). */
export function splitUnquoted(line: string, sep: string): string[] {
  const parts: string[] = [];
  let cur = '';
  let q = '';
  for (const c of line) {
    if (q) {
      if (c === q) q = '';
      cur += c;
    } else if (c === '"' || c === "'") {
      q = c;
      cur += c;
    } else if (c === sep) {
      parts.push(cur);
      cur = '';
    } else cur += c;
  }
  parts.push(cur);
  return parts.map((p) => p.trim());
}

/** Pull a trailing `> file` or `>> file` off a command (outside quotes). */
export function splitRedirect(cmd: string): { cmd: string; file: string | null; append: boolean }  /* file '' = a > with no name */ {
  let q = '';
  for (let i = 0; i < cmd.length; i++) {
    const c = cmd[i];
    if (q) { if (c === q) q = ''; continue; }
    if (c === '"' || c === "'") { q = c; continue; }
    if (c === '>') {
      const append = cmd[i + 1] === '>';
      const file = cmd.slice(i + (append ? 2 : 1)).trim().replace(/^["']|["']$/g, '');
      return { cmd: cmd.slice(0, i).trim(), file, append };
    }
  }
  return { cmd, file: null, append: false };
}

// ── Pipe filters ────────────────────────────────────────────────────────────

const FILTERS = ['grep', 'head', 'tail', 'wc', 'sort', 'uniq', 'rev', 'upper', 'lower', 'nl'] as const;
export const isFilter = (name: string): boolean => (FILTERS as readonly string[]).includes(name);

function numArg(args: string[], dflt: number): number {
  const i = args.indexOf('-n');
  const v = i >= 0 ? Number(args[i + 1]) : Number(args.find((a) => /^-\d+$/.test(a))?.slice(1));
  return Number.isFinite(v) && v >= 0 ? Math.floor(v) : dflt;
}

/** Apply one filter stage (`grep -i x`, `head -n 3`, …) to the text of the previous stage. */
export function applyFilter(name: string, args: string[], input: string[]): Line[] | { error: string } {
  switch (name) {
    case 'grep': {
      const flags = args.filter((a) => a.startsWith('-'));
      const pat = args.find((a) => !a.startsWith('-'));
      if (pat === undefined) return { error: 'grep: missing pattern' };
      const ci = flags.includes('-i');
      const inv = flags.includes('-v');
      const needle = ci ? pat.toLowerCase() : pat;
      return input.filter((l) => (ci ? l.toLowerCase() : l).includes(needle) !== inv).map((t) => ln(t));
    }
    case 'head': return input.slice(0, numArg(args, 10)).map((t) => ln(t));
    case 'tail': { const n = numArg(args, 10); return (n === 0 ? [] : input.slice(-n)).map((t) => ln(t)); }
    case 'wc': {
      if (args.includes('-l')) return [ln(String(input.length))];
      const words = input.join(' ').split(/\s+/).filter(Boolean).length;
      return [ln(`${input.length} ${words} ${input.join('\n').length}`)];
    }
    case 'sort': { const s = [...input].sort((a, b) => a.localeCompare(b)); return (args.includes('-r') ? s.reverse() : s).map((t) => ln(t)); }
    case 'uniq': return input.filter((l, i) => i === 0 || l !== input[i - 1]).map((t) => ln(t));
    case 'rev': return input.map((t) => ln([...t].reverse().join('')));
    case 'upper': return input.map((t) => ln(t.toUpperCase()));
    case 'lower': return input.map((t) => ln(t.toLowerCase()));
    case 'nl': return input.map((t, i) => ln(`${String(i + 1).padStart(4)}  ${t}`));
    default: return { error: `${name}: not a filter` };
  }
}

// ── Package manager ─────────────────────────────────────────────────────────

export interface Pkg {
  id: string;
  desc: string;
  kb: number;
  run: (args: string[], rnd: () => number, now: number) => Line[];
}

const FORTUNES = [
  'You will soon find a leek in an unexpected place.',
  'A great melody is hiding in your next error message.',
  'The teal one believes in you. So does the pink one.',
  'Today is a good day to defrag your feelings.',
  'Someone is humming your favourite song right now.',
  'Back up your files. Also back up your dreams.',
  'Your next commit will be signed and verified.',
];
const BALL = ['It is certain.', 'Without a doubt.', 'Ask again after the chorus.', 'Reply hazy, try again.', 'Do not count on it.', 'My sources say no.', 'Very doubtful.', 'Signs point to yes.'];

function bubble(text: string): string[] {
  const w = Math.min(36, Math.max(4, text.length));
  const rows: string[] = [];
  let cur = '';
  for (const word of text.split(' ')) {
    if ((cur + ' ' + word).trim().length > w) { rows.push(cur.trim()); cur = word; } else cur += ' ' + word;
  }
  if (cur.trim()) rows.push(cur.trim());
  const width = Math.max(...rows.map((r) => r.length));
  return [` ${'_'.repeat(width + 2)} `, ...rows.map((r) => `< ${r.padEnd(width)} >`), ` ${'-'.repeat(width + 2)} `];
}

const train = (f: number): string[] => {
  const pad = ' '.repeat(Math.max(0, f));
  return [`${pad}      ====        ________`, `${pad}  _D _|  |_______/        \\__I_I_____`, `${pad}   |(_)---  |   H\\________/ |   |        =|___ ___|`, `${pad}   /     |  |   H  |  |     |   |         ||_| |_||`, `${pad}  |      |  |   H  |__--------------------| [___] |`];
};

export const PACKAGES: Pkg[] = [
  { id: 'cowsay', desc: 'A talking leek (cows were unavailable)', kb: 12, run: (a) => [...bubble(a.join(' ') || 'Moo? I mean… leek.'), '        \\   ,;;;,', '         \\ ;;;;;;;', '           |:::|', '           |:::|'].map((t) => ln(t, 'art')) },
  { id: 'fortune', desc: 'Words of dubious wisdom', kb: 4, run: (_a, r) => [ln(FORTUNES[Math.floor(r() * FORTUNES.length)], 'pink')] },
  { id: '8ball', desc: 'Magic 8-ball. Ask it anything', kb: 3, run: (_a, r) => [ln('🎱 ' + BALL[Math.floor(r() * BALL.length)], 'accent')] },
  { id: 'dice', desc: 'Roll a d6 (or  dice 20  for a d20)', kb: 2, run: (a, r) => { const n = Math.min(1000, Math.max(2, Math.floor(Number(a[0])) || 6)); return [ln(`🎲 d${n}: ${1 + Math.floor(r() * n)}`, 'accent')]; } },
  { id: 'sl', desc: 'A steam locomotive, for when you mistype ls', kb: 28, run: () => train(2).map((t) => ln(t, 'art')) },
  { id: 'matrix', desc: 'A short, polite digital rain', kb: 40, run: (_a, r) => Array.from({ length: 6 }, () => ln(Array.from({ length: 38 }, () => (r() < 0.45 ? ' ' : String(Math.floor(r() * 2)))).join(' '), 'accent')) },
  { id: 'nyan', desc: 'A rainbow, in text', kb: 19, run: () => ['~~~~~~~~~~~~~~~~~', '=^.^=  nyaa~  ♪', '~~~~~~~~~~~~~~~~~'].map((t) => ln(t, 'pink')) },
  { id: 'leekfetch', desc: 'Like neofetch, but only about leeks', kb: 7, run: (_a, r) => [ln('leeks:    ' + (30 + Math.floor(r() * 9))), ln('freshness:  100%'), ln('onion cousins: 3'), ln('status:   thriving', 'accent')] },
  { id: 'uptime', desc: 'How long has this been going on?', kb: 1, run: (_a, _r, now) => [ln(`up ${new Date(now).toLocaleTimeString()} — load average: 0.39, 0.39, 0.39`)] },
];
export const pkgById = (id: string): Pkg | undefined => PACKAGES.find((p) => p.id === id);

export interface MpmResult { lines: Line[]; install?: string; remove?: string }

export function mpm(args: string[], installed: string[]): MpmResult {
  const sub = (args[0] ?? 'help').toLowerCase();
  const name = (args[1] ?? '').toLowerCase();
  switch (sub) {
    case 'list':
    case 'available':
      return { lines: [ln('Available packages (mpm install <name>):', 'accent'), ...PACKAGES.map((p) => ln(`  ${installed.includes(p.id) ? '[x]' : '[ ]'} ${p.id.padEnd(10)} ${String(p.kb).padStart(3)} KB  ${p.desc}`))] };
    case 'installed':
      return { lines: installed.length ? installed.map((i) => ln(`  ${i}`)) : [ln('(nothing installed)', 'dim')] };
    case 'search': {
      const hits = PACKAGES.filter((p) => p.id.includes(name) || p.desc.toLowerCase().includes(name));
      return { lines: hits.length ? hits.map((p) => ln(`  ${p.id.padEnd(10)} ${p.desc}`)) : [ln(`mpm: nothing matches "${name}"`, 'err')] };
    }
    case 'install': {
      if (!name) return { lines: [ln('mpm: install what? (try  mpm list )', 'err')] };
      const p = pkgById(name);
      if (!p) return { lines: [ln(`mpm: package "${name}" not found in the Sakura repository`, 'err')] };
      if (installed.includes(p.id)) return { lines: [ln(`${p.id} is already installed. It is, as they say, fully leeked.`, 'dim')] };
      return { install: p.id, lines: [ln('Reading package lists… done', 'dim'), ln(`Resolving ${p.id}… 0 conflicts (this is fiction)`, 'dim'), ln(`Downloading ${p.id} (${p.kb} KB)…  ██████████ 100%`, 'dim'), ln(`Installed ${p.id}. Try running  ${p.id}`, 'accent')] };
    }
    case 'remove':
    case 'uninstall': {
      if (!name) return { lines: [ln('mpm: remove what?', 'err')] };
      if (!installed.includes(name)) return { lines: [ln(`mpm: ${name} is not installed`, 'err')] };
      return { remove: name, lines: [ln(`Removed ${name}. It will be missed.`, 'dim')] };
    }
    default:
      return { lines: [ln('mpm — the MIKU package manager (a very pretend one)', 'accent'), ln('  mpm list            what you can install'), ln('  mpm search <word>   look for something'), ln('  mpm install <pkg>   "install" it (adds a new command)'), ln('  mpm remove <pkg>    remove it again'), ln('  mpm installed       what you have'), ln('Nothing is downloaded: the packages live inside this page.', 'dim')] };
  }
}

// ── Text games ──────────────────────────────────────────────────────────────

export type GameState =
  | { g: 'guess'; n: number; tries: number }
  | { g: 'hangman'; word: string; guessed: string[]; lives: number }
  | { g: 'rps'; w: number; l: number; d: number };

export const GAME_IDS = ['guess', 'hangman', 'rps'] as const;
export const GAME_PROMPT: Record<string, string> = { guess: 'guess>', hangman: 'letter>', rps: 'r/p/s>' };

const WORDS = ['sakura', 'leek', 'twintail', 'encore', 'melody', 'stage', 'concert', 'harmony', 'resonance', 'teal', 'chorus', 'rhythm', 'karaoke', 'ballad'];
const MAX_TRIES = 6;
const MAX_LIVES = 6;
const mask = (w: string, g: string[]) => [...w].map((c) => (g.includes(c) ? c : '_')).join(' ');

export function startGame(id: string, rnd: () => number): { state: GameState; lines: Line[] } | null {
  switch (id) {
    case 'guess': return { state: { g: 'guess', n: 1 + Math.floor(rnd() * 39), tries: MAX_TRIES }, lines: [ln('GUESS — I am thinking of a number from 1 to 39.', 'accent'), ln(`You have ${MAX_TRIES} tries. Type a number, or q to quit.`, 'dim')] };
    case 'hangman': { const word = WORDS[Math.floor(rnd() * WORDS.length)]; return { state: { g: 'hangman', word, guessed: [], lives: MAX_LIVES }, lines: [ln('HANGMAN — guess the word, one letter at a time (q to quit).', 'accent'), ln(mask(word, []), 'pink'), ln(`${MAX_LIVES} lives left`, 'dim')] }; }
    case 'rps': return { state: { g: 'rps', w: 0, l: 0, d: 0 }, lines: [ln('ROCK PAPER SCISSORS — r, p or s (q to stop).', 'accent')] };
    default: return null;
  }
}

/** One line of input to a running game. `state: null` means the game is over. */
export function playGame(state: GameState, input: string, rnd: () => number): { state: GameState | null; lines: Line[]; won?: boolean } {
  const raw = input.trim().toLowerCase();
  if (raw === 'q' || raw === 'quit' || raw === 'exit') {
    const extra = state.g === 'guess' ? [ln(`It was ${state.n}.`, 'dim')] : state.g === 'hangman' ? [ln(`It was "${state.word}".`, 'dim')] : state.g === 'rps' ? [ln(`Final: ${state.w} won, ${state.l} lost, ${state.d} drawn.`, 'dim')] : [];
    return { state: null, lines: [ln('Game over — back to the shell.', 'dim'), ...extra] };
  }
  if (state.g === 'guess') {
    const n = Number(raw);
    if (!raw || !Number.isInteger(n) || n < 1 || n > 39) return { state, lines: [ln('A whole number from 1 to 39, please.', 'err')] };
    if (n === state.n) return { state: null, won: true, lines: [ln(`Yes! It was ${state.n}. ${MAX_TRIES - state.tries + 1} ${MAX_TRIES - state.tries + 1 === 1 ? 'try' : 'tries'}.`, 'accent')] };
    const tries = state.tries - 1;
    if (tries <= 0) return { state: null, lines: [ln(`Out of tries. It was ${state.n}.`, 'err')] };
    return { state: { ...state, tries }, lines: [ln(`${n < state.n ? 'Higher' : 'Lower'}. ${tries} ${tries === 1 ? 'try' : 'tries'} left.`)] };
  }
  if (state.g === 'hangman') {
    if (!/^[a-z]$/.test(raw)) return { state, lines: [ln('One letter at a time.', 'err')] };
    if (state.guessed.includes(raw)) return { state, lines: [ln(`You already tried "${raw}".`, 'dim')] };
    const guessed = [...state.guessed, raw];
    const hit = state.word.includes(raw);
    const lives = hit ? state.lives : state.lives - 1;
    const shown = mask(state.word, guessed);
    if (!shown.includes('_')) return { state: null, won: true, lines: [ln(shown, 'pink'), ln(`You got it: "${state.word}"!`, 'accent')] };
    if (lives <= 0) return { state: null, lines: [ln(`No lives left. The word was "${state.word}".`, 'err')] };
    return { state: { ...state, guessed, lives }, lines: [ln(shown, 'pink'), ln(`${hit ? 'Yes' : 'No'} — ${lives} ${lives === 1 ? 'life' : 'lives'} left. Tried: ${guessed.join(' ')}`, 'dim')] };
  }
  const moves = ['r', 'p', 's'];
  const you = moves.indexOf(raw[0] ?? '');
  if (you < 0) return { state, lines: [ln('r, p or s.', 'err')] };
  const me = Math.floor(rnd() * 3);
  const name = ['rock', 'paper', 'scissors'];
  if (you === me) return { state: { ...state, d: state.d + 1 }, lines: [ln(`Both ${name[me]}. Draw.  (${state.w}-${state.l}-${state.d + 1})`)] };
  const win = (you + 1) % 3 === me ? false : true; // paper beats rock: index+1 beats index
  return win
    ? { state: { ...state, w: state.w + 1 }, won: state.w + 1 === 3, lines: [ln(`${name[you]} beats ${name[me]}. You win!  (${state.w + 1}-${state.l}-${state.d})`, 'accent')] }
    : { state: { ...state, l: state.l + 1 }, lines: [ln(`${name[me]} beats ${name[you]}. I win.  (${state.w}-${state.l + 1}-${state.d})`)] };
}
