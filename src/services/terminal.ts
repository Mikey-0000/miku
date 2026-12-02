// Simulated command line. Pure: the UI supplies a small FsApi and applies returned effects.
// All "secrets" stay inside the virtual OS — nothing here touches the real machine.
import { OS_BUILD, OS_CODENAME, OS_NAME, OS_VERSION, DEV_CREDIT } from '@/config/credits';
import { basename, getNode, list, normalize, type FsDir } from './vfs';
import { DISCOVERIES, THEMES } from '@/data/catalog';
import { GAME_IDS, GAME_PROMPT, PACKAGES, applyFilter, isFilter, mpm, pkgById, playGame, splitRedirect, splitUnquoted, startGame, type GameState } from './termExtras';

export type LineKind = 'out' | 'err' | 'dim' | 'accent' | 'art' | 'pink';
export interface TermLine {
  text: string;
  kind?: LineKind;
}

export type Effect =
  | { type: 'clear' }
  | { type: 'reboot' }
  | { type: 'shutdown' }
  | { type: 'close' }
  | { type: 'open'; app: string }
  | { type: 'theme'; id: string }
  | { type: 'unlock'; id: string }
  | { type: 'overlay'; kind: 'concert' | 'resonance' | 'leek' | 'glitch' | 'sanku' }
  | { type: 'stage' }
  | { type: 'mkdir'; path: string }
  | { type: 'touch'; path: string }
  | { type: 'remove'; path: string }
  | { type: 'move'; from: string; to: string }
  | { type: 'write'; path: string; text: string; append: boolean }
  | { type: 'install'; id: string }
  | { type: 'uninstall'; id: string }
  | { type: 'gamewin'; id: string };

export interface TermCtx {
  cwd: string;
  root: FsDir;
  discovered: string[];
  /** Read a file (UI hooks discovery tracking here). */
  read: (path: string) => string | null;
  runningApps: string[];
  history: string[];
  startedAt: number;
  now: () => number;
  /** Packages installed with mpm. */
  installed?: string[];
  /** A text game in progress (all input goes to it until it ends). */
  game?: GameState | null;
  rnd?: () => number;
}

export interface TermResult {
  lines: TermLine[];
  effects: Effect[];
  cwd: string;
  /** New game state: undefined = unchanged, null = game ended. */
  game?: GameState | null;
}

export const APP_IDS = ['player', 'assistant', 'terminal', 'explorer', 'archive', 'gallery', 'arcade', 'settings', 'notepad', 'monitor'];

const ln = (text: string, kind?: LineKind): TermLine => ({ text, kind });

const DIGITS: Record<string, string[]> = {
  '0': ['█████', '█   █', '█   █', '█   █', '█████'],
  '1': ['  █  ', ' ██  ', '  █  ', '  █  ', '█████'],
  '3': ['█████', '    █', ' ████', '    █', '█████'],
  '9': ['█████', '█   █', '█████', '    █', '█████'],
};

export function bigText(s: string): string[] {
  return [0, 1, 2, 3, 4].map((row) => [...s].map((c) => (DIGITS[c] ?? ['     ', '     ', '     ', '     ', '     '])[row]).join('  '));
}

const LEEK = [
  '            ,;;;;,        ',
  '          ,;;;;;;;;,      ',
  '         ;;;;;;;;;;;;     ',
  '          ;;;;;;;;;;      ',
  '           \\;;;;;;/       ',
  '            |;;;;|        ',
  '            |::::|        ',
  '            |::::|        ',
  '            |::::|        ',
  '            |::::|        ',
  '            \'----\'        ',
];

export const HELP_LINES: TermLine[] = [
  ln('MIKU OS terminal — available commands', 'accent'),
  ln('  help              show this list'),
  ln('  neofetch          system information'),
  ln('  ls [-a] [path]    list files (-a shows hidden files)'),
  ln('  cd <path>         change directory         pwd   print directory'),
  ln('  cat <file>        print a file             echo  print text'),
  ln('  mkdir / touch / rm / mv    manage the virtual file system'),
  ln('  open <app>        launch: ' + APP_IDS.join(', ')),
  ln('  theme [id]        list or change theme (classic sakura snow corrupted)'),
  ln('  ps                running windows         date / whoami / uname'),
  ln('  clear             clear the screen        reboot / shutdown'),
  ln('  a | grep x | wc   pipes (grep head tail wc sort uniq rev upper lower nl)   echo hi > file'),
  ln('  mpm list          fake package manager — install silly commands'),
  ln('  games / play <g>  small text games: guess, hangman, rps'),
  ln('  39  leek  concert  resonance  stage     …a few commands are not listed here.', 'dim'),
  ln('  Tip: hidden files start with a dot. Try  ls -a', 'dim'),
];

function neofetch(ctx: TermCtx): TermLine[] {
  const up = Math.floor((ctx.now() - ctx.startedAt) / 1000);
  const art = [
    '   ╔══════════════╗   ',
    '   ║  ▄▄▄    ▄▄   ║   ',
    '   ║ █▀▀█   ▄█    ║   ',
    '   ║ █▄▄█    █    ║   ',
    '   ║ ▀▀▀▀  ▀▀▀▀   ║   ',
    '   ╚══════════════╝   ',
  ];
  const info = [
    `${DEV_CREDIT}@miku-os`,
    '-------------------',
    `OS:       ${OS_NAME} ${OS_VERSION} "${OS_CODENAME}"`,
    `Build:    ${OS_BUILD}`,
    `Kernel:   virtual (simulated)`,
    `Shell:    mikush 0.39`,
    `Uptime:   ${Math.floor(up / 60)}m ${up % 60}s`,
    `Windows:  ${ctx.runningApps.length}`,
    `Secrets:  ${ctx.discovered.length}/${DISCOVERIES.length} found`,
    `Credit:   ${DEV_CREDIT}`,
  ];
  const rows = Math.max(art.length, info.length);
  const out: TermLine[] = [];
  for (let i = 0; i < rows; i++) out.push(ln((art[i] ?? ' '.repeat(22)) + (info[i] ?? ''), i < art.length ? 'accent' : 'out'));
  return out;
}

export function tokenize(line: string): string[] {
  const out: string[] = [];
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line))) out.push(m[1] ?? m[2] ?? m[3]);
  return out;
}

const BUILTIN = ['help', 'neofetch', 'ls', 'cd', 'pwd', 'cat', 'mkdir', 'touch', 'rm', 'mv', 'echo', 'open', 'theme', 'ps', 'date', 'whoami', 'uname', 'history', 'clear', 'reboot', 'shutdown', '39', 'leek', 'concert', 'resonance', 'miku', 'exit', 'grep', 'head', 'tail', 'wc', 'sort', 'uniq', 'rev', 'upper', 'lower', 'nl', 'mpm', 'play', 'games'];

/** Entry point: handles a running game, pipes (`a | b`) and redirection (`> file`), then one command. */
export function execute(ctx: TermCtx, line: string): TermResult {
  const rnd = ctx.rnd ?? Math.random;
  if (ctx.game) {
    const g = playGame(ctx.game, line, rnd);
    const res: TermResult = { lines: g.lines, effects: g.won ? [{ type: 'gamewin', id: ctx.game.g }] : [], cwd: ctx.cwd, game: g.state };
    return res;
  }
  const stages = splitUnquoted(line.trim(), '|');
  const last = splitRedirect(stages[stages.length - 1]);
  stages[stages.length - 1] = last.cmd;
  let res = executeOne(ctx, stages[0]);
  for (let i = 1; i < stages.length && !res.lines.some((l) => l.kind === 'err'); i++) {
    const [name, ...a] = tokenize(stages[i]);
    const nm = (name ?? '').toLowerCase();
    if (!isFilter(nm)) {
      res = { ...res, lines: [ln(`mikush: ${name ?? ''}: cannot be used after a pipe (try grep, head, tail, wc, sort, uniq, rev, upper, lower, nl)`, 'err')] };
      break;
    }
    const out = applyFilter(nm, a, res.lines.map((l) => l.text));
    res = 'error' in out ? { ...res, lines: [ln(out.error, 'err')] } : { ...res, lines: out };
  }
  if (last.file === '') {
    res = { ...res, lines: [ln('mikush: missing file name after >', 'err')] };
  } else if (last.file && !res.lines.some((l) => l.kind === 'err')) {
    res = { ...res, effects: [...res.effects, { type: 'write', path: normalize(ctx.cwd, last.file), text: res.lines.map((l) => l.text).join('\n') + (res.lines.length ? '\n' : ''), append: last.append }], lines: [] };
  }
  return res;
}

function executeOne(ctx: TermCtx, line: string): TermResult {
  const result: TermResult = { lines: [], effects: [], cwd: ctx.cwd };
  const args = tokenize(line.trim());
  if (args.length === 0) return result;
  const cmd = args[0].toLowerCase();
  const rest = args.slice(1);
  const out = (text: string, kind?: LineKind) => result.lines.push(ln(text, kind));
  const err = (text: string) => out(text, 'err');
  const resolve = (p: string) => normalize(ctx.cwd, p);

  switch (cmd) {
    case 'help':
    case '?':
      result.lines.push(...HELP_LINES);
      break;
    case 'neofetch':
      result.lines.push(...neofetch(ctx));
      break;
    case 'clear':
    case 'cls':
      result.effects.push({ type: 'clear' });
      break;
    case 'pwd':
      out(ctx.cwd);
      break;
    case 'whoami':
      out('guest');
      break;
    case 'date':
      out(new Date(ctx.now()).toString());
      break;
    case 'uname':
      out(`MIKU-OS ${OS_VERSION} virtual ${OS_CODENAME}`);
      break;
    case 'echo':
      out(rest.join(' '));
      break;
    case 'history':
      ctx.history.forEach((h, i) => out(`${String(i + 1).padStart(3)}  ${h}`, 'dim'));
      break;
    case 'ps':
      if (ctx.runningApps.length === 0) out('(no windows open)', 'dim');
      ctx.runningApps.forEach((a, i) => out(`${String(100 + i)}  ${a}`));
      break;
    case 'ls': {
      const all = rest.includes('-a') || rest.includes('-la') || rest.includes('-al');
      const target = rest.find((r) => !r.startsWith('-'));
      const path = target ? resolve(target) : ctx.cwd;
      const node = getNode(ctx.root, path);
      if (!node) return err(`ls: ${path}: No such file or directory`), result;
      if (node.type === 'file') return out(basename(path)), result;
      const entries = list(ctx.root, path, all);
      if (entries.length === 0) out('(empty)', 'dim');
      else out(entries.map((e) => (e.node.type === 'dir' ? e.name + '/' : e.name)).join('   '), 'accent');
      break;
    }
    case 'cd': {
      const path = resolve(rest[0] ?? '/');
      const node = getNode(ctx.root, path);
      if (!node) err(`cd: ${rest[0]}: No such file or directory`);
      else if (node.type !== 'dir') err(`cd: ${rest[0]}: Not a directory`);
      else result.cwd = path;
      break;
    }
    case 'cat': {
      if (!rest[0]) return err('cat: missing file operand'), result;
      const path = resolve(rest[0]);
      const node = getNode(ctx.root, path);
      if (!node) return err(`cat: ${rest[0]}: No such file or directory`), result;
      if (node.type === 'dir') return err(`cat: ${rest[0]}: Is a directory`), result;
      const text = ctx.read(path) ?? '';
      text.split('\n').forEach((l) => out(l));
      break;
    }
    case 'mkdir':
      if (!rest[0]) err('mkdir: missing operand');
      else result.effects.push({ type: 'mkdir', path: resolve(rest[0]) });
      break;
    case 'touch':
      if (!rest[0]) err('touch: missing operand');
      else result.effects.push({ type: 'touch', path: resolve(rest[0]) });
      break;
    case 'rm':
      if (!rest[0]) err('rm: missing operand');
      else {
        const target = resolve(rest.filter((r) => !r.startsWith('-'))[0] ?? '');
        if (!getNode(ctx.root, target)) err(`rm: ${target}: No such file or directory`);
        else result.effects.push({ type: 'remove', path: target });
      }
      break;
    case 'mv':
      if (rest.length < 2) err('mv: missing operand');
      else result.effects.push({ type: 'move', from: resolve(rest[0]), to: resolve(rest[1]) });
      break;
    case 'open': {
      const app = (rest[0] ?? '').toLowerCase();
      if (!APP_IDS.includes(app)) err(`open: unknown app "${rest[0] ?? ''}". Apps: ${APP_IDS.join(', ')}`);
      else {
        out(`launching ${app}…`, 'dim');
        result.effects.push({ type: 'open', app });
      }
      break;
    }
    case 'theme': {
      if (!rest[0]) {
        THEMES.forEach((t) => out(`${t.id.padEnd(10)} ${t.name} (${t.jp})`));
        break;
      }
      const t = THEMES.find((x) => x.id === rest[0].toLowerCase());
      if (!t) err(`theme: unknown theme "${rest[0]}"`);
      else {
        out(`theme → ${t.name}`, 'accent');
        result.effects.push({ type: 'theme', id: t.id });
      }
      break;
    }
    case 'exit':
    case 'quit':
      result.effects.push({ type: 'close' });
      break;
    case 'reboot':
    case 'restart':
      out('Rebooting virtual machine…', 'accent');
      result.effects.push({ type: 'reboot' });
      break;
    case 'shutdown':
    case 'poweroff':
      out('Powering down…', 'accent');
      result.effects.push({ type: 'shutdown' });
      break;

    // ── Hidden / secret commands ───────────────────────────────────────────
    case '39':
      bigText('39').forEach((l) => out(l, 'pink'));
      out('');
      out('ありがとう — thank you for being here.', 'accent');
      out('"Sanku" — 3 / 9 — the day the signal turned into a song.', 'dim');
      result.effects.push({ type: 'unlock', id: 'sanku' });
      break;
    case 'leek':
      LEEK.forEach((l) => out(l, 'art'));
      out('A leek appears. It has nothing to do with the operating system and everything to do with the operating system.', 'dim');
      result.effects.push({ type: 'unlock', id: 'leek' }, { type: 'overlay', kind: 'leek' });
      break;
    case 'stage':
      out('♪ CONCERT MODE — the whole screen is the stage.  (Esc or click to leave)', 'accent');
      result.effects.push({ type: 'unlock', id: 'concert' }, { type: 'stage' });
      break;
    case 'concert':
      if (rest[0] === 'mode' || rest[0] === '--full' || rest[0] === 'full') {
        out('♪ CONCERT MODE — the whole screen is the stage.  (Esc or click to leave)', 'accent');
        result.effects.push({ type: 'unlock', id: 'concert' }, { type: 'stage' });
        break;
      }
      out('♪ Stage lights: ON   Penlights: ARMED   Crowd: 39,000', 'accent');
      out('Starting a (very small, entirely synthesised) concert…', 'dim');
      result.effects.push({ type: 'unlock', id: 'concert' }, { type: 'overlay', kind: 'concert' });
      break;
    case 'resonance':
      out('Hold the note…', 'accent');
      out('The room answers.', 'dim');
      result.effects.push({ type: 'unlock', id: 'resonance' }, { type: 'overlay', kind: 'resonance' });
      break;
    case 'sing':
      out('♪ la la la ♪   (this terminal can only hum. try "concert".)', 'pink');
      break;
    case 'sudo':
      err('mikush: sudo: the diva does not grant root. nice try.');
      break;
    case 'miku': {
      if (rest[0] === '--secret') {
        const found = ctx.discovered.length;
        if (found < DISCOVERIES.length) {
          out('ACCESS DENIED — transmission incomplete.', 'err');
          out(`Fragments recovered: ${found}/${DISCOVERIES.length}`, 'dim');
          out('Hidden files hold the rest. (ls -a is a good start.)', 'dim');
        } else {
          out('ACCESS GRANTED', 'accent');
          bigText('01').forEach((l) => out(l, 'pink'));
          out('You found every fragment. The Void Stage is open.', 'accent');
          out('— see Settings → Wallpaper.', 'dim');
          result.effects.push({ type: 'unlock', id: 'void' }, { type: 'overlay', kind: 'glitch' });
        }
      } else {
        out(`${OS_NAME} CLI — developer credit ${DEV_CREDIT}`, 'accent');
        out('usage: miku --secret', 'dim');
      }
      break;
    }
    case 'grep':
    case 'head':
    case 'tail':
    case 'wc':
    case 'sort':
    case 'uniq':
    case 'rev':
    case 'upper':
    case 'lower':
    case 'nl': {
      // As the first command these read a file:  grep leek notes.txt   head -n 3 notes.txt
      const nonFlag = rest.filter((r) => !r.startsWith('-') && !(rest[rest.indexOf(r) - 1] === '-n'));
      const fileArg = cmd === 'grep' ? nonFlag[1] : nonFlag[nonFlag.length - 1];
      if (!fileArg) return err(`${cmd}: no input — use it after a pipe (e.g. ls | ${cmd}) or give a file`), result;
      const path = resolve(fileArg);
      const node = getNode(ctx.root, path);
      if (!node) return err(`${cmd}: ${fileArg}: No such file or directory`), result;
      if (node.type === 'dir') return err(`${cmd}: ${fileArg}: Is a directory`), result;
      const text = (ctx.read(path) ?? '').replace(/\n$/, '').split('\n');
      const fargs = cmd === 'grep' ? rest.filter((r) => r !== fileArg) : rest.filter((r) => r !== fileArg);
      const o = applyFilter(cmd, fargs, text);
      if ('error' in o) err(o.error);
      else result.lines.push(...o);
      break;
    }
    case 'mpm':
    case 'miku-get': {
      const r = mpm(rest, ctx.installed ?? []);
      result.lines.push(...r.lines);
      if (r.install) result.effects.push({ type: 'install', id: r.install });
      if (r.remove) result.effects.push({ type: 'uninstall', id: r.remove });
      break;
    }
    case 'games':
      out('Text games — start one with  play <name>', 'accent');
      GAME_IDS.forEach((g) => out(`  ${g}`));
      break;
    case 'play': {
      const started = startGame((rest[0] ?? '').toLowerCase(), ctx.rnd ?? Math.random);
      if (!started) err(`play: unknown game "${rest[0] ?? ''}". Try: ${GAME_IDS.join(', ')}`);
      else {
        result.lines.push(...started.lines);
        result.game = started.state;
      }
      break;
    }
    default: {
      const pkg = pkgById(cmd);
      if (pkg && (ctx.installed ?? []).includes(pkg.id)) result.lines.push(...pkg.run(rest, ctx.rnd ?? Math.random, ctx.now()));
      else if (pkg) err(`mikush: ${args[0]}: not installed — try  mpm install ${pkg.id}`);
      else err(`mikush: command not found: ${args[0]}  (try "help")`);
    }
  }
  return result;
}

export function complete(ctx: Pick<TermCtx, 'cwd' | 'root'> & { installed?: string[] }, partial: string): string[] {
  const parts = partial.split(/\s+/);
  const last = parts[parts.length - 1] ?? '';
  // Complete the command word at the start of the line and right after a pipe.
  const stage = partial.slice(partial.lastIndexOf('|') + 1).trimStart();
  const sp = stage.split(/\s+/);
  if (sp.length <= 1) return [...BUILTIN, ...PACKAGES.map((p) => p.id), 'miku-get'].filter((c) => c.startsWith(sp[0] ?? ''));
  const cmd = sp[0].toLowerCase();
  const arg = sp[sp.length - 1] ?? '';
  if (cmd === 'open' && sp.length === 2) return APP_IDS.filter((a) => a.startsWith(arg));
  if (cmd === 'theme' && sp.length === 2) return THEMES.map((t) => t.id).filter((t) => t.startsWith(arg));
  if (cmd === 'play' && sp.length === 2) return [...GAME_IDS].filter((g) => g.startsWith(arg));
  if ((cmd === 'mpm' || cmd === 'miku-get') && sp.length === 2) return ['list', 'search', 'install', 'remove', 'installed', 'help'].filter((c) => c.startsWith(arg));
  if ((cmd === 'mpm' || cmd === 'miku-get') && sp.length === 3) {
    const sub = sp[1];
    const pool = sub === 'remove' || sub === 'uninstall' ? ctx.installed ?? [] : PACKAGES.map((p) => p.id);
    return pool.filter((n) => n.startsWith(arg));
  }
  void last;
  const slash = arg.lastIndexOf('/');
  const dirPart = slash >= 0 ? arg.slice(0, slash + 1) : '';
  const namePart = slash >= 0 ? arg.slice(slash + 1) : arg;
  const dirPath = normalize(ctx.cwd, dirPart || '.');
  const node = getNode(ctx.root, dirPath);
  if (!node || node.type !== 'dir') return [];
  return Object.keys(node.children)
    .filter((n) => n.startsWith(namePart) && (namePart.startsWith('.') || !n.startsWith('.')))
    .map((n) => dirPart + n + (node.children[n].type === 'dir' ? '/' : ''));
}

/** Longest shared prefix of completion candidates (for partial Tab completion). */
export const commonPrefix = (xs: string[]): string => xs.reduce((a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return a.slice(0, i); }, xs[0] ?? '');
