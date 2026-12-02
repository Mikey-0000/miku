import { useEffect, useMemo, useRef, useState, type KeyboardEvent as RKeyboardEvent } from 'react';
import type { AppProps } from '../AppView';
import { commonPrefix, complete, execute, type Effect, type TermLine } from '@/services/terminal';
import { GAME_PROMPT, type GameState } from '@/services/termExtras';
import { loadJSON, saveJSON } from '@/services/storage';
import { useAch } from '@/store/achStore';
import { useFs } from '@/store/fsStore';
import { useSystem } from '@/store/systemStore';
import { useWindows } from '@/store/windowStore';
import { launch } from '@/services/launch';
import { DEV_CREDIT, OS_NAME, OS_VERSION } from '@/config/credits';
import { THEMES, type ThemeId } from '@/data/catalog';
import { playSfx } from '@/services/sfx';
import { cls } from '@/services/util';

const PKG_KEY = 'miku-os:pkgs:v1';

const BANNER: TermLine[] = [
  { text: '  __  __ ___ _  ___   _    ___  ___', kind: 'accent' },
  { text: ' |  \\/  |_ _| |/ / | | |  / _ \\/ __|', kind: 'accent' },
  { text: ' | |\\/| || || \' <| |_| | | (_) \\__ \\', kind: 'accent' },
  { text: ' |_|  |_|___|_|\\_\\\\___/   \\___/|___/', kind: 'accent' },
  { text: `${OS_NAME} ${OS_VERSION} — mikush 0.39 — developer credit ${DEV_CREDIT}`, kind: 'dim' },
  { text: 'Type "help" for commands. Nothing here touches your real computer.', kind: 'dim' },
  { text: '' },
];

export function Terminal({ windowId }: AppProps) {
  const [lines, setLines] = useState<TermLine[]>(BANNER);
  const [input, setInput] = useState('');
  const [cwd, setCwd] = useState('/');
  const [history, setHistory] = useState<string[]>([]);
  const [hIdx, setHIdx] = useState(-1);
  const [installed, setInstalled] = useState<string[]>(() => loadJSON<string[]>(PKG_KEY, []).filter((x) => typeof x === 'string'));
  const [game, setGame] = useState<GameState | null>(null);
  const started = useRef(Date.now());
  const scroller = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const root = useFs((s) => s.root);
  const discovered = useSystem((s) => s.discoveries);
  const prompt = useMemo(() => (game ? GAME_PROMPT[game.g] : `guest@miku:${cwd}$`), [cwd, game]);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [lines]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const apply = (e: Effect) => {
    const sys = useSystem.getState();
    const fs = useFs.getState();
    switch (e.type) {
      case 'clear': setLines([]); break;
      case 'reboot': setTimeout(() => sys.powerCycle('reboot'), 700); break;
      case 'shutdown': setTimeout(() => sys.powerCycle('shutdown'), 700); break;
      case 'close': useWindows.getState().close(windowId); break;
      case 'open': launch(e.app); break;
      case 'theme': sys.setTheme(e.id as ThemeId); break;
      case 'unlock': sys.unlock(e.id); break;
      case 'overlay': sys.setOverlay(e.kind); break;
      case 'stage': sys.setStage(true); break;
      case 'mkdir': fs.mkdir(e.path); break;
      case 'touch': if (!fs.read(e.path)) fs.write(e.path, ''); break;
      case 'remove': fs.remove(e.path); break;
      case 'move': fs.rename(e.from, e.to); break;
      case 'write': fs.write(e.path, e.append ? (fs.read(e.path) ?? '') + e.text : e.text); break;
      case 'install':
      case 'uninstall':
        if (e.type === 'install') useAch.getState().bump('pkgs');
        setInstalled((cur) => {
          const next = e.type === 'install' ? [...new Set([...cur, e.id])] : cur.filter((x) => x !== e.id);
          saveJSON(PKG_KEY, next);
          return next;
        });
        break;
      case 'gamewin': sys.notify('You won!', `Nice game of ${e.id}.`, 'success'); useAch.getState().bump('games'); break;
    }
  };

  const run = (line: string) => {
    const res = execute(
      {
        cwd,
        root: useFs.getState().root,
        discovered: useSystem.getState().discoveries,
        read: (p) => useFs.getState().read(p),
        runningApps: useWindows.getState().windows.map((w) => w.appId),
        history,
        startedAt: started.current,
        now: Date.now,
        installed,
        game,
      },
      line,
    );
    const echo: TermLine = { text: `${prompt} ${line}`, kind: 'out' };
    const cleared = res.effects.some((e) => e.type === 'clear');
    setLines((prev) => (cleared ? res.lines : [...prev, echo, ...res.lines]));
    setCwd(res.cwd);
    if (res.game !== undefined) setGame(res.game);
    if (line.trim()) setHistory((h) => [...h, line]);
    setHIdx(-1);
    res.effects.forEach(apply);
    if (res.lines.some((l) => l.kind === 'err')) playSfx('error');
  };

  const onKey = (e: RKeyboardEvent) => {
    if (e.key === 'Enter') {
      run(input);
      setInput('');
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const i = Math.min(history.length - 1, hIdx + 1);
      if (i >= 0) {
        setHIdx(i);
        setInput(history[history.length - 1 - i]);
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      const i = hIdx - 1;
      setHIdx(i);
      setInput(i < 0 ? '' : history[history.length - 1 - i]);
    } else if (e.key === 'Tab') {
      e.preventDefault();
      if (game) return;
      const opts = complete({ cwd, root, installed }, input);
      if (opts.length >= 1) {
        const parts = input.split(/\s+/);
        const fill = opts.length === 1 ? opts[0] : commonPrefix(opts);
        const cur = parts[parts.length - 1];
        if (fill.length > cur.length || opts.length === 1) {
          parts[parts.length - 1] = fill;
          setInput(parts.join(' ') + (opts.length === 1 && !fill.endsWith('/') ? ' ' : ''));
          return;
        }
      }
      if (opts.length > 1) setLines((l) => [...l, { text: `${prompt} ${input}` }, { text: opts.join('   '), kind: 'dim' }]);
    } else if (e.key === 'l' && e.ctrlKey) {
      e.preventDefault();
      setLines([]);
    }
  };

  return (
    <div className="term" onPointerDown={() => setTimeout(() => inputRef.current?.focus(), 0)} data-secrets={discovered.length}>
      <div className="term-out" ref={scroller} role="log" aria-live="polite" aria-label="Terminal output">
        {lines.map((l, i) => (
          <div key={i} className={cls('tl', l.kind)}>{l.text || '\u00a0'}</div>
        ))}
        <div className="tl prompt-line">
          <span className="ps">{prompt}</span>
          <input
            ref={inputRef}
            className="term-in"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKey}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            aria-label="Command input"
          />
        </div>
      </div>
      <span className="sr-only">{THEMES.length} themes available</span>
    </div>
  );
}
