// Pure puzzle logic for the Art Puzzles app: a sliding-tile puzzle and a swap ("jigsaw") puzzle.
// A board is an array where board[position] = which tile sits there; tile k belongs at position k.
// For the sliding puzzle the blank is tile n*n-1.
export type Mode = 'slide' | 'swap';
export const SIZES = [3, 4, 5] as const;
export type Size = (typeof SIZES)[number];

export const solved = (n: number): number[] => Array.from({ length: n * n }, (_, i) => i);
export const isSolved = (b: number[]): boolean => b.every((t, i) => t === i);

/** Number of tiles already in the right place (not counting the sliding puzzle's blank). */
export const placed = (b: number[], mode: Mode): number => b.reduce((c, t, i) => c + (t === i && (mode === 'swap' || t !== b.length - 1) ? 1 : 0), 0);

const blankOf = (b: number[]) => b.indexOf(b.length - 1);

/** Positions orthogonally adjacent to `i` on an n×n grid. */
export function neighbours(i: number, n: number): number[] {
  const r = Math.floor(i / n);
  const c = i % n;
  const out: number[] = [];
  if (r > 0) out.push(i - n);
  if (r < n - 1) out.push(i + n);
  if (c > 0) out.push(i - 1);
  if (c < n - 1) out.push(i + 1);
  return out;
}

/** Slide the tile at `pos` into the blank if it is adjacent. Returns the new board, or null for an illegal move. */
export function slide(b: number[], n: number, pos: number): number[] | null {
  const blank = blankOf(b);
  if (!neighbours(blank, n).includes(pos)) return null;
  const next = b.slice();
  [next[blank], next[pos]] = [next[pos], next[blank]];
  return next;
}

/** Slide a whole row/column of tiles toward the blank when `pos` shares a line with it (like dragging several tiles). */
export function slideLine(b: number[], n: number, pos: number): number[] | null {
  const blank = blankOf(b);
  if (pos === blank) return null;
  const br = Math.floor(blank / n);
  const bc = blank % n;
  const pr = Math.floor(pos / n);
  const pc = pos % n;
  if (br !== pr && bc !== pc) return null;
  const step = br === pr ? (pc < bc ? 1 : -1) : pr < br ? n : -n;
  let next = b;
  let cur = blank;
  while (cur !== pos) {
    const from = cur - step;
    next = slide(next, n, from) as number[];
    cur = from;
  }
  return next;
}

/** Shuffle by making random legal moves from the solved state, so the puzzle is always solvable. Never returns an already-solved board. */
export function shuffleSlide(n: number, rnd: () => number = Math.random, moves = n * n * 24): number[] {
  let b = solved(n);
  let prev = -1;
  for (let i = 0; i < moves; i++) {
    const blank = blankOf(b);
    const opts = neighbours(blank, n).filter((p) => p !== prev);
    const pick = opts[Math.floor(rnd() * opts.length)];
    prev = blank;
    b = slide(b, n, pick) as number[];
  }
  return isSolved(b) ? shuffleSlide(n, rnd, moves + 1) : b;
}

/** Random permutation (Fisher–Yates), guaranteed not to be the identity. */
export function shuffleSwap(n: number, rnd: () => number = Math.random): number[] {
  const b = solved(n);
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  if (isSolved(b)) [b[0], b[1]] = [b[1], b[0]];
  return b;
}

export const swapTiles = (b: number[], i: number, j: number): number[] => {
  if (i === j) return b;
  const next = b.slice();
  [next[i], next[j]] = [next[j], next[i]];
  return next;
};

/** Parity check: can this sliding board be solved? (used to validate saved/loaded boards) */
export function isSolvable(b: number[], n: number): boolean {
  const tiles = b.filter((t) => t !== b.length - 1);
  let inv = 0;
  for (let i = 0; i < tiles.length; i++) for (let j = i + 1; j < tiles.length; j++) if (tiles[i] > tiles[j]) inv++;
  if (n % 2 === 1) return inv % 2 === 0;
  const rowFromBottom = n - Math.floor(blankOf(b) / n);
  return (inv + rowFromBottom) % 2 === 1;
}

/** Higher is better; rewards bigger boards and penalises moves and time. */
export function puzzleScore(n: number, moves: number, secs: number): number {
  return Math.round((1000 * (n * n) ** 2) / Math.max(1, moves + secs));
}

export const sizeLabel = (n: number): string => `${n}×${n}`;
export const boardKey = (mode: Mode, n: number): string => `puzzle:${mode}:${n}`;

/** CSS background-position (in %) that shows tile `tile` of an n×n sprite sheet. */
export function tilePosition(tile: number, n: number): string {
  const r = Math.floor(tile / n);
  const c = tile % n;
  const pct = (k: number) => (n === 1 ? 0 : (k / (n - 1)) * 100);
  return `${pct(c)}% ${pct(r)}%`;
}
