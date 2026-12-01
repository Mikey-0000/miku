import test from 'node:test';
import assert from 'node:assert/strict';
import { solved, isSolved, slide, slideLine, shuffleSlide, shuffleSwap, swapTiles, isSolvable, neighbours, puzzleScore, tilePosition, placed, boardKey } from '../../src/services/puzzleLogic';

const seeded = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);

test('neighbours respect board edges', () => {
  assert.deepEqual(neighbours(0, 3).sort(), [1, 3]);
  assert.deepEqual(neighbours(4, 3).sort(), [1, 3, 5, 7]);
  assert.deepEqual(neighbours(8, 3).sort(), [5, 7]);
  assert.deepEqual(neighbours(2, 3).sort(), [1, 5], 'no wrap across rows');
});

test('slide moves only tiles next to the blank', () => {
  const b = solved(3); // blank (tile 8) at position 8
  assert.equal(slide(b, 3, 0), null);
  assert.equal(slide(b, 3, 4), null, 'diagonal is illegal');
  const m = slide(b, 3, 7)!;
  assert.deepEqual(m.slice(6), [6, 8, 7]);
  assert.equal(slide(m, 3, 8)?.toString(), b.toString(), 'sliding back undoes it');
});

test('sliding a whole line moves every tile between', () => {
  const b = solved(3); // blank bottom-right
  const m = slideLine(b, 3, 6)!; // drag the leftmost tile of the bottom row
  assert.deepEqual(m.slice(6), [8, 6, 7]);
  assert.equal(slideLine(b, 3, 0), null, 'not in the blank’s row or column');
  assert.equal(slideLine(b, 3, 8), null, 'the blank itself');
  const col = slideLine(b, 3, 2)!; // column move
  assert.deepEqual([col[2], col[5], col[8]], [8, 2, 5]);
});

test('shuffles are valid: solvable sliding boards, non-identity swap boards', () => {
  for (const n of [3, 4, 5]) {
    for (let seed = 1; seed <= 20; seed++) {
      const s = shuffleSlide(n, seeded(seed));
      assert.equal(isSolved(s), false);
      assert.ok(isSolvable(s, n), `${n}×${n} seed ${seed}`);
      assert.deepEqual([...s].sort((a, b) => a - b), solved(n));
      const w = shuffleSwap(n, seeded(seed));
      assert.equal(isSolved(w), false);
      assert.deepEqual([...w].sort((a, b) => a - b), solved(n));
    }
  }
  // an unsolvable board is detected (swap two non-blank tiles of a solved 3×3)
  assert.equal(isSolvable(swapTiles(solved(3), 0, 1), 3), false);
  assert.equal(isSolvable(solved(4), 4), true);
});

test('a shuffled sliding puzzle can be solved by reversing legal moves', () => {
  // follow the shuffle backwards with BFS-free check: undo by re-deriving from solved using the same RNG path
  const n = 3;
  let b = solved(n);
  const rnd = seeded(7);
  const trail: number[] = [];
  let prev = -1;
  for (let i = 0; i < 40; i++) {
    const blank = b.indexOf(n * n - 1);
    const opts = neighbours(blank, n).filter((p) => p !== prev);
    const pick = opts[Math.floor(rnd() * opts.length)];
    trail.push(blank);
    prev = blank;
    b = slide(b, n, pick)!;
  }
  for (const back of trail.reverse()) b = slide(b, n, back)!; // blank walks back to where it was
  assert.ok(isSolved(b));
});

test('swap, placed-count and score behave', () => {
  const b = swapTiles(solved(3), 0, 8);
  assert.equal(placed(b, 'swap'), 7);
  assert.equal(placed(solved(3), 'slide'), 8, 'the blank does not count');
  assert.equal(swapTiles(b, 2, 2), b);
  assert.ok(puzzleScore(4, 60, 90) > puzzleScore(4, 120, 200), 'faster and fewer moves score more');
  assert.ok(puzzleScore(5, 150, 200) > puzzleScore(3, 30, 40), 'bigger boards are worth more');
  assert.equal(boardKey('slide', 4), 'puzzle:slide:4');
});

test('tile sprite positions cover the sheet', () => {
  assert.equal(tilePosition(0, 3), '0% 0%');
  assert.equal(tilePosition(8, 3), '100% 100%');
  assert.equal(tilePosition(1, 3), '50% 0%');
  assert.equal(tilePosition(3, 3), '0% 50%');
});
