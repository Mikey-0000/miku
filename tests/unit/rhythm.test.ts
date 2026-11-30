import test from 'node:test';
import assert from 'node:assert/strict';
import { RhythmGame, WINDOWS, accuracy, generateChart, gradeFor, judgeDelta, applyJudgement, emptyStats } from '../../src/services/rhythm';

const opts = { bpm: 128, duration: 45, startBeat: 8, difficulty: 'normal' as const, seed: 39 };

test('chart generation is deterministic and ordered', () => {
  const a = generateChart(opts);
  const b = generateChart(opts);
  assert.deepEqual(a, b);
  assert.ok(a.length > 40);
  for (let i = 1; i < a.length; i++) assert.ok(a[i].time >= a[i - 1].time);
  assert.ok(a.every((n) => n.lane >= 0 && n.lane <= 3));
  assert.ok(a[0].time >= (8 * 60) / 128 - 1e-6);
  assert.ok(a[a.length - 1].time <= 45 - 2.5);
});

test('difficulty changes density', () => {
  const easy = generateChart({ ...opts, difficulty: 'easy' }).length;
  const hard = generateChart({ ...opts, difficulty: 'hard' }).length;
  assert.ok(hard > easy);
});

test('judgement windows', () => {
  const w = WINDOWS.normal;
  assert.equal(judgeDelta(0, 'normal'), 'perfect');
  assert.equal(judgeDelta(w.perfect + 0.001, 'normal'), 'great');
  assert.equal(judgeDelta(-(w.great + 0.001), 'normal'), 'good');
  assert.equal(judgeDelta(w.good + 0.001, 'normal'), null);
  // Hard is stricter than easy.
  assert.equal(judgeDelta(0.06, 'easy'), 'perfect');
  assert.equal(judgeDelta(0.06, 'hard'), 'great');
});

test('perfect play scores S and a full combo', () => {
  const g = new RhythmGame(generateChart(opts), 'normal');
  for (const n of g.notes.slice()) assert.equal(g.press(n.lane, n.time), 'perfect');
  const r = g.result();
  assert.equal(r.grade, 'S');
  assert.equal(r.fullCombo, true);
  assert.equal(r.accuracy, 1);
  assert.equal(r.maxCombo, g.total);
  assert.ok(g.finished);
});

test('doing nothing misses everything', () => {
  const g = new RhythmGame(generateChart(opts), 'normal');
  g.sweep(1000);
  const r = g.result();
  assert.equal(r.miss, g.total);
  assert.equal(r.grade, 'D');
  assert.equal(r.score, 0);
  assert.equal(r.fullCombo, false);
});

test('wrong lane or too-early presses do nothing', () => {
  const g = new RhythmGame([{ id: 0, lane: 1, time: 5 }], 'normal');
  assert.equal(g.press(2, 5), null);
  assert.equal(g.press(1, 4), null);
  assert.equal(g.press(1, 5.04), 'perfect');
  assert.equal(g.press(1, 5.04), null); // already judged
});

test('misses reset combo; combo multiplies score', () => {
  let s = emptyStats();
  s = applyJudgement(s, 'perfect');
  s = applyJudgement(s, 'perfect');
  assert.equal(s.combo, 2);
  assert.equal(s.score, 1010 + 1020);
  s = applyJudgement(s, 'miss');
  assert.equal(s.combo, 0);
  assert.equal(s.maxCombo, 2);
});

test('accuracy and grades', () => {
  assert.equal(accuracy(emptyStats()), 1);
  assert.equal(gradeFor(0.95), 'S');
  assert.equal(gradeFor(0.86), 'A');
  assert.equal(gradeFor(0.72), 'B');
  assert.equal(gradeFor(0.55), 'C');
  assert.equal(gradeFor(0.2), 'D');
});

import { comboMilestone, comboTier } from '../../src/services/rhythm';
import { insertEntry, BOARD_SIZE, type BoardEntry } from '../../src/services/leaderboard';

test('combo milestones fire once when crossed', () => {
  assert.equal(comboMilestone(9, 10), 10);
  assert.equal(comboMilestone(10, 11), null);
  assert.equal(comboMilestone(24, 25), 25);
  assert.equal(comboMilestone(40, 120), 100); // biggest crossed
  assert.equal(comboMilestone(30, 0), null);
  assert.equal(comboTier(0), 0);
  assert.equal(comboTier(25), 2);
  assert.equal(comboTier(999), 6);
});

const e = (score: number, at: number): BoardEntry => ({ name: 'guest', score, grade: 'A', accuracy: 0.9, combo: 10, at });

test('leaderboard keeps the top 10 sorted, ties go to the earlier run', () => {
  let board = {};
  let last = 0;
  for (let i = 1; i <= 12; i++) ({ board } = insertEntry(board, 'k', e(i * 100, i)));
  const list = (board as Record<string, BoardEntry[]>).k;
  assert.equal(list.length, BOARD_SIZE);
  assert.equal(list[0].score, 1200);
  assert.equal(list[BOARD_SIZE - 1].score, 300);
  const r = insertEntry(board, 'k', e(700, 99));
  assert.equal(r.rank, 7, 'ties with the existing 700 lose to the earlier run');
  assert.equal(insertEntry(board, 'k', e(10, 100)).rank, 0, 'too low to place');
  const tie = insertEntry(board, 'k', e(700, 0));
  assert.equal(tie.rank, 6, 'earlier timestamp wins the tie');
  assert.equal(insertEntry({}, 'other', e(5, 1)).rank, 1);
  void last;
});
