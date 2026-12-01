import test from 'node:test';
import assert from 'node:assert/strict';
import { arcadeMet, complete, dailyFor, dayKey, dayNumber, daysBetween, doneToday, liveStreak, newDailyState, puzzleMet, sanitizeDaily, type ArcadeDaily, type PuzzleDaily } from '../../src/services/dailyLogic';

test('day arithmetic ignores time zones and handles month/year ends', () => {
  assert.equal(daysBetween('2026-12-31', '2027-01-01'), 1);
  assert.equal(daysBetween('2026-02-28', '2026-03-01'), 1);
  assert.equal(daysBetween('2024-02-28', '2024-03-01'), 2); // leap year
  assert.equal(daysBetween('2026-12-01', '2026-12-01'), 0);
  assert.equal(dayKey(new Date(2026, 0, 5)), '2026-01-05');
  assert.ok(dayNumber('2026-12-02') === dayNumber('2026-12-01') + 1);
});
test('the daily is deterministic and alternates between Arcade and Puzzle', () => {
  assert.deepEqual(dailyFor('2026-12-01'), dailyFor('2026-12-01'));
  const kinds = Array.from({ length: 6 }, (_, i) => dailyFor(`2026-12-${String(i + 1).padStart(2, '0')}`).kind);
  for (let i = 1; i < kinds.length; i++) assert.notEqual(kinds[i], kinds[i - 1]);
});
test('over a month the dailies vary (tracks, difficulties, puzzles)', () => {
  const arc = new Set<string>(); const puz = new Set<string>();
  for (let d = 1; d <= 28; d++) {
    const x = dailyFor(`2026-11-${String(d).padStart(2, '0')}`);
    if (x.kind === 'arcade') arc.add(x.trackId + x.diff); else puz.add(x.photoId + x.n);
  }
  assert.ok(arc.size >= 4, String(arc.size));
  assert.ok(puz.size >= 4, String(puz.size));
});
test('descriptions are readable and mention the goal', () => {
  for (let d = 1; d <= 14; d++) {
    const x = dailyFor(`2026-11-${String(d).padStart(2, '0')}`);
    assert.ok(x.text.length > 20);
    if (x.kind === 'arcade') assert.ok(x.text.includes(x.diff.toUpperCase()) && x.text.includes(x.trackTitle));
  }
});
const A: ArcadeDaily = { kind: 'arcade', day: 'd', trackId: 't1', trackTitle: 'T', diff: 'normal', goal: { type: 'accuracy', min: 0.85 }, text: '' };
test('arcade goal: right track, difficulty and threshold, never on a custom chart', () => {
  const ok = { trackId: 't1', diff: 'normal' as const, custom: false, accuracy: 0.86, maxCombo: 5 };
  assert.ok(arcadeMet(A, ok));
  assert.ok(!arcadeMet(A, { ...ok, accuracy: 0.84 }));
  assert.ok(!arcadeMet(A, { ...ok, trackId: 't2' }));
  assert.ok(!arcadeMet(A, { ...ok, diff: 'easy' }));
  assert.ok(!arcadeMet(A, { ...ok, custom: true }));
  assert.ok(arcadeMet({ ...A, goal: { type: 'combo', min: 40 } }, { ...ok, accuracy: 0.1, maxCombo: 40 }));
  assert.ok(!arcadeMet({ ...A, goal: { type: 'combo', min: 40 } }, { ...ok, maxCombo: 39 }));
});
const P: PuzzleDaily = { kind: 'puzzle', day: 'd', photoId: 'miku-03', n: 3, maxSecs: 120, text: '' };
test('puzzle goal: same picture and size, sliding, fast enough', () => {
  const ok = { photoId: 'miku-03', n: 3, mode: 'slide', secs: 100 };
  assert.ok(puzzleMet(P, ok));
  assert.ok(puzzleMet(P, { ...ok, secs: 120 }));
  assert.ok(!puzzleMet(P, { ...ok, secs: 121 }));
  assert.ok(!puzzleMet(P, { ...ok, n: 4 }));
  assert.ok(!puzzleMet(P, { ...ok, mode: 'swap' }));
  assert.ok(!puzzleMet(P, { ...ok, photoId: 'miku-04' }));
});
test('streaks: consecutive days grow, a gap resets, repeats do not double count', () => {
  let s = newDailyState();
  let r = complete(s, '2026-12-01'); s = r.state; assert.ok(r.fresh); assert.equal(s.streak, 1);
  r = complete(s, '2026-12-01'); assert.ok(!r.fresh); assert.equal(r.state.streak, 1);
  r = complete(s, '2026-12-02'); s = r.state; assert.equal(s.streak, 2);
  r = complete(s, '2026-12-03'); s = r.state; assert.equal(s.streak, 3); assert.equal(s.best, 3);
  r = complete(s, '2026-12-06'); s = r.state; assert.equal(s.streak, 1); assert.equal(s.best, 3); assert.equal(s.total, 4);
});
test('live streak lapses after a missed day but survives until the end of tomorrow', () => {
  const s = { lastDone: '2026-12-01', streak: 4, best: 4, total: 4 };
  assert.equal(liveStreak(s, '2026-12-01'), 4);
  assert.equal(liveStreak(s, '2026-12-02'), 4);
  assert.equal(liveStreak(s, '2026-12-03'), 0);
  assert.equal(liveStreak(newDailyState(), '2026-12-03'), 0);
  assert.ok(doneToday(s, '2026-12-01') && !doneToday(s, '2026-12-02'));
});
test('sanitize', () => {
  assert.deepEqual(sanitizeDaily({ lastDone: 'junk', streak: -3, best: 'x', total: 2.7 }), { lastDone: '', streak: 0, best: 0, total: 2 });
  assert.deepEqual(sanitizeDaily(null), newDailyState());
});
