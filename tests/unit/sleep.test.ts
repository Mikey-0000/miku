import test from 'node:test';
import assert from 'node:assert/strict';
import { FADE_MS, cleanPlaylistName, fadeGain, label, moveItem, sleepAtTrackEnd, sleepExpired, sleepIn, sleepOff } from '../../src/services/sleepLogic';

test('timer expires and fades only at the end', () => {
  const m = sleepIn(15, 0);
  assert.equal(m.kind === 'time' && m.endsAt, 15 * 60_000);
  assert.equal(fadeGain(m, 0), 1);
  assert.equal(fadeGain(m, 15 * 60_000 - FADE_MS), 1);
  const mid = fadeGain(m, 15 * 60_000 - FADE_MS / 2);
  assert.ok(mid > 0 && mid < 1);
  assert.equal(fadeGain(m, 15 * 60_000), 0);
  assert.ok(!sleepExpired(m, 15 * 60_000 - 1));
  assert.ok(sleepExpired(m, 15 * 60_000));
});
test('fade is monotonic', () => {
  const m = sleepIn(1, 0);
  let prev = 1;
  for (let t = 60_000 - FADE_MS; t <= 60_000; t += 500) { const g = fadeGain(m, t); assert.ok(g <= prev + 1e-9); prev = g; }
});
test('off and track modes never fade or expire', () => {
  for (const m of [sleepOff(), sleepAtTrackEnd()]) { assert.equal(fadeGain(m, 1e12), 1); assert.ok(!sleepExpired(m, 1e12)); }
});
test('minutes are clamped', () => {
  assert.equal(sleepIn(0, 0).kind === 'time' && (sleepIn(0, 0) as { endsAt: number }).endsAt, 60_000);
  assert.equal((sleepIn(9999, 0) as { endsAt: number }).endsAt, 240 * 60_000);
});
test('labels', () => {
  assert.equal(label(sleepOff(), 0), 'Sleep timer off');
  assert.equal(label(sleepAtTrackEnd(), 0), 'Stops after this track');
  assert.equal(label(sleepIn(1, 0), 1000), 'Stops in 0:59');
});
test('moveItem and names', () => {
  assert.deepEqual(moveItem([1, 2, 3], 0, 2), [2, 3, 1]);
  const l = [1, 2];
  assert.equal(moveItem(l, 0, 5), l);
  assert.equal(cleanPlaylistName('   '), 'Playlist');
  assert.equal(cleanPlaylistName('  a   b '), 'a b');
});
