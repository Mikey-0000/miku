import { DailyCard } from '@/components/DailyCard';
import { useBond } from '@/store/bondStore';
import { useDaily } from '@/store/dailyStore';
import { puzzleMet } from '@/services/dailyLogic';
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent, type KeyboardEvent as RKeyboardEvent } from 'react';
import type { AppProps } from '../AppView';
import { usePhotoSources, squareCrop } from '@/services/photoSources';
import { SIZES, boardKey, isSolved, placed, puzzleScore, shuffleSlide, shuffleSwap, sizeLabel, slideLine, swapTiles, tilePosition, type Mode } from '@/services/puzzleLogic';
import { loadBoard, submitScore, type Board } from '@/services/leaderboard';
import { useSystem } from '@/store/systemStore';
import { useAch } from '@/store/achStore';
import { spawnBurst } from '@/services/fx';
import { playSfx } from '@/services/sfx';
import { cls, fmtTime } from '@/services/util';

const PEEK_PENALTY = 5; // seconds added per peek

export function Puzzle(_: AppProps) {
  const sources = usePhotoSources();
  const username = useSystem((s) => s.settings.username);
  const [srcId, setSrcId] = useState('miku-05');
  const [mode, setMode] = useState<Mode>('slide');
  const [n, setN] = useState<number>(3);
  const [board, setBoard] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [secs, setSecs] = useState(0);
  const [penalty, setPenalty] = useState(0);
  const [started, setStarted] = useState(false);
  const [sel, setSel] = useState(-1);
  const [peek, setPeek] = useState(false);
  const [sheet, setSheet] = useState('');
  const [win, setWin] = useState<null | { score: number; rank: number }>(null);
  const [lb, setLb] = useState<Board>(() => loadBoard());
  const startAt = useRef(0);
  const boardEl = useRef<HTMLDivElement>(null);

  const src = sources.find((s) => s.id === srcId) ?? sources[0];

  const fresh = useCallback((m: Mode, size: number) => {
    setBoard(m === 'slide' ? shuffleSlide(size) : shuffleSwap(size));
    setMoves(0);
    setSecs(0);
    setPenalty(0);
    setStarted(false);
    setSel(-1);
    setWin(null);
  }, []);
  useEffect(() => fresh(mode, n), [mode, n, fresh]);

  useEffect(() => {
    let dead = false;
    setSheet('');
    if (src) void squareCrop(src.url).then((u) => !dead && setSheet(u)).catch(() => undefined);
    return () => {
      dead = true;
    };
  }, [src?.url]);

  useEffect(() => {
    if (!started || win) return;
    const id = setInterval(() => setSecs(Math.floor((performance.now() - startAt.current) / 1000)), 250);
    return () => clearInterval(id);
  }, [started, win]);

  const afterMove = (next: number[], added: number) => {
    if (!started) {
      startAt.current = performance.now();
      setStarted(true);
    }
    const m = moves + added;
    setBoard(next);
    setMoves(m);
    playSfx('click');
    if (isSolved(next)) {
      const t = Math.floor((performance.now() - startAt.current) / 1000) + penalty;
      setSecs(t);
      const score = puzzleScore(n, m, t);
      const rank = submitScore(boardKey(mode, n), { name: username || 'guest', score, grade: sizeLabel(n), accuracy: 1, combo: m, at: Date.now(), moves: m, secs: t });
      setLb(loadBoard());
      setWin({ score, rank });
      playSfx('unlock');
      const r = boardEl.current?.getBoundingClientRect();
      if (r) spawnBurst(r.left + r.width / 2, r.top + r.height / 2, 24);
      useAch.getState().bump('puzzles');
      useBond.getState().award('puzzle');
      const dd = useDaily.getState().today();
      if (dd.kind === 'puzzle' && puzzleMet(dd, { photoId: srcId, n, mode, secs: t })) useDaily.getState().completeToday();
      if (n === 5) useAch.getState().flag('bigPuzzle');
    }
  };

  const onTile = (pos: number) => {
    if (win || !board.length) return;
    if (mode === 'slide') {
      const next = slideLine(board, n, pos);
      if (next) afterMove(next, Math.abs(Math.floor(pos / n) - Math.floor(board.indexOf(board.length - 1) / n)) + Math.abs((pos % n) - (board.indexOf(board.length - 1) % n)));
      else playSfx('error');
    } else if (sel < 0) setSel(pos);
    else {
      if (sel !== pos) afterMove(swapTiles(board, sel, pos), 1);
      setSel(-1);
    }
  };

  const onKey = (e: RKeyboardEvent) => {
    if (mode !== 'slide' || win) return;
    const blank = board.indexOf(board.length - 1);
    const map: Record<string, number> = { ArrowUp: blank + n, ArrowDown: blank - n, ArrowLeft: blank + 1, ArrowRight: blank - 1 };
    if (!(e.key in map)) return;
    e.preventDefault();
    const pos = map[e.key];
    const sameRow = Math.floor(pos / n) === Math.floor(blank / n);
    if (pos < 0 || pos >= board.length || ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !sameRow)) return;
    onTile(pos);
  };

  const doPeek = () => {
    if (win || peek) return;
    setPeek(true);
    if (started) setPenalty((p) => p + PEEK_PENALTY);
    setTimeout(() => setPeek(false), 1500);
  };

  const list = lb[boardKey(mode, n)] ?? [];
  const right = useMemo(() => (board.length ? placed(board, mode) : 0), [board, mode]);
  const total = mode === 'slide' ? n * n - 1 : n * n;

  return (
    <div className="pz" data-testid="puzzle">
      <DailyCard kind="puzzle" onPlay={() => { const d = useDaily.getState().today(); if (d.kind === 'puzzle') { setSrcId(d.photoId); setMode('slide'); setN(d.n); } }} />
      <div className="pz-bar">
        <div className="st-row" role="group" aria-label="Mode">
          <button className={cls('btn small', mode === 'slide' && 'on')} aria-pressed={mode === 'slide'} onClick={() => setMode('slide')} data-testid="pz-mode-slide">Sliding tiles</button>
          <button className={cls('btn small', mode === 'swap' && 'on')} aria-pressed={mode === 'swap'} onClick={() => setMode('swap')} data-testid="pz-mode-swap">Jigsaw swap</button>
        </div>
        <div className="st-row" role="group" aria-label="Board size">
          {SIZES.map((s) => (
            <button key={s} className={cls('btn small', n === s && 'on')} aria-pressed={n === s} onClick={() => setN(s)} data-testid={`pz-size-${s}`}>{sizeLabel(s)}</button>
          ))}
        </div>
        <button className="btn small" onClick={() => fresh(mode, n)} data-testid="pz-new">Shuffle</button>
        <button className="btn small" onClick={doPeek} aria-pressed={peek} data-testid="pz-peek" title={`Show the picture for a moment (+${PEEK_PENALTY}s once the clock is running)`}>Peek</button>
        <span className="pz-stats" role="status" aria-live="off">
          <span data-testid="pz-moves">{moves} moves</span> · <span data-testid="pz-time">{fmtTime(secs + penalty)}</span> · {right}/{total} placed
        </span>
      </div>

      <div className="pz-main">
        <div
          ref={boardEl}
          className={cls('pz-board', win && 'done')}
          style={{ gridTemplateColumns: `repeat(${n}, 1fr)`, gridTemplateRows: `repeat(${n}, 1fr)` }}
          role="group"
          aria-label={`${sizeLabel(n)} ${mode === 'slide' ? 'sliding' : 'swap'} puzzle`}
          tabIndex={0}
          onKeyDown={onKey}
          data-testid="pz-board"
          data-solved={win ? 'true' : 'false'}
        >
          {board.map((tile, pos) => {
            const blank = mode === 'slide' && tile === board.length - 1 && !win;
            return (
              <button
                key={tile}
                className={cls('pz-tile', blank && 'blank', tile === pos && !blank && 'right', sel === pos && 'sel')}
                style={{ backgroundImage: sheet ? `url(${sheet})` : undefined, backgroundSize: `${n * 100}% ${n * 100}%`, backgroundPosition: tilePosition(tile, n), order: pos }}
                onClick={() => onTile(pos)}
                draggable={mode === 'swap' && !win}
                onDragStart={(e) => { e.dataTransfer.setData('text/x-pz', String(pos)); setSel(-1); }}
                onDragOver={(e) => mode === 'swap' && e.preventDefault()}
                onDrop={(e) => {
                  const from = Number(e.dataTransfer.getData('text/x-pz'));
                  if (mode === 'swap' && Number.isFinite(from) && from !== pos) afterMove(swapTiles(board, from, pos), 1);
                }}
                aria-label={blank ? 'Empty space' : `Piece ${tile + 1}, now at row ${Math.floor(pos / n) + 1} column ${(pos % n) + 1}${tile === pos ? ', correct' : ''}`}
                aria-hidden={blank || undefined}
                tabIndex={-1}
                data-tile={tile}
                data-pos={pos}
              />
            );
          })}
          {peek && sheet && <div className="pz-peek" style={{ backgroundImage: `url(${sheet})` }} aria-hidden="true" />}
          {win && (
            <div className="pz-win" role="alertdialog" aria-label="Puzzle solved" data-testid="pz-win">
              <h2>SOLVED!</h2>
              <p>{moves} moves · {fmtTime(secs)}</p>
              <p className="pz-score">Score {win.score.toLocaleString()}{win.rank > 0 && <> · rank #{win.rank}</>}</p>
              <button className="btn primary" onClick={() => fresh(mode, n)} autoFocus>Play again</button>
            </div>
          )}
        </div>

        <aside className="pz-side">
          <h3>Picture</h3>
          <div className="pz-pics" role="listbox" aria-label="Choose a picture">
            {sources.map((s) => (
              <button key={s.id} role="option" aria-selected={s.id === src?.id} className={cls('pz-pic', s.id === src?.id && 'on')} onClick={() => setSrcId(s.id)} title={s.title} data-src={s.id}>
                <img src={s.thumb} alt={s.title} loading="lazy" decoding="async" draggable={false} />
              </button>
            ))}
          </div>
          <p className="dim pz-help">
            {mode === 'slide' ? 'Click a tile next to the gap (or in its row/column), or use the arrow keys.' : 'Click two pieces to swap them, or drag one onto another.'}
          </p>
          <h3>Leaderboard <span className="dim">· {mode === 'slide' ? 'sliding' : 'swap'} {sizeLabel(n)}</span></h3>
          {list.length === 0 ? (
            <p className="dim">No runs yet.</p>
          ) : (
            <table className="ac-table" data-testid="pz-board-table">
              <tbody>
                {list.map((e, i) => (
                  <tr key={e.at}>
                    <td>#{i + 1}</td>
                    <td>{e.name}</td>
                    <td>{e.score.toLocaleString()}</td>
                    <td className="dim">{e.moves ?? e.combo}m</td>
                    <td className="dim">{fmtTime(e.secs ?? 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </aside>
      </div>
    </div>
  );
}
