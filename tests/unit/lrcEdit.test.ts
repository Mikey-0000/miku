import test from 'node:test';
import assert from 'node:assert/strict';
import { nudgeStamp, parseLrc, plainLines, stamp, startSync, syncComplete, syncedLines, tapStamp, toLrc, undoStamp } from '../../src/services/lrc';

test('stamps are [mm:ss.xx]', () => {
  assert.equal(stamp(0), '[00:00.00]');
  assert.equal(stamp(65.5), '[01:05.50]');
  assert.equal(stamp(599.999), '[10:00.00]');
  assert.equal(stamp(-3), '[00:00.00]');
});
test('toLrc output parses back to the same lines', () => {
  const lines = [{ t: 12.34, text: 'Hello' }, { t: 3, text: 'Intro' }];
  const back = parseLrc(toLrc(lines));
  assert.deepEqual(back, [{ t: 3, text: 'Intro' }, { t: 12.34, text: 'Hello' }]);
  assert.equal(toLrc([]), '');
});
test('plain text becomes clean lines (blanks and old timestamps removed)', () => {
  assert.deepEqual(plainLines('  one \n\n[00:01.00]two\r\n   \nthree'), ['one', 'two', 'three']);
});
test('tapping stamps lines in order and finishes', () => {
  let s = startSync(['a', 'b', 'c']);
  assert.equal(s.cursor, 0);
  s = tapStamp(s, 1.234); s = tapStamp(s, 4); 
  assert.deepEqual(s.stamps, [1.23, 4, null]);
  assert.ok(!syncComplete(s));
  s = tapStamp(s, 7);
  assert.ok(syncComplete(s));
  assert.equal(tapStamp(s, 9), s); // nothing left to stamp
  assert.deepEqual(syncedLines(s).map((l) => l.text), ['a', 'b', 'c']);
});
test('a tap earlier than the previous stamp is held at the previous stamp', () => {
  let s = startSync(['a', 'b']);
  s = tapStamp(s, 10); s = tapStamp(s, 4);
  assert.deepEqual(s.stamps, [10, 10]);
});
test('undo removes the last stamp and re-opens that line', () => {
  let s = startSync(['a', 'b']);
  s = tapStamp(s, 1); s = tapStamp(s, 2); s = undoStamp(s);
  assert.deepEqual(s.stamps, [1, null]);
  assert.equal(s.cursor, 1);
  assert.equal(undoStamp(undoStamp(undoStamp(s))).cursor, 0);
});
test('nudge shifts one line but never past its neighbours', () => {
  let s = startSync(['a', 'b', 'c']);
  s = tapStamp(tapStamp(tapStamp(s, 1), 2), 3);
  assert.equal(nudgeStamp(s, 1, 0.1).stamps[1], 2.1);
  assert.equal(nudgeStamp(s, 1, 5).stamps[1], 3);
  assert.equal(nudgeStamp(s, 1, -5).stamps[1], 1);
  assert.equal(nudgeStamp(s, 0, -5).stamps[0], 0);
  assert.equal(nudgeStamp(startSync(['a']), 0, 1).stamps[0], null);
});
test('editing text keeps the timing of unchanged lines', () => {
  const s = startSync(['a', 'B2', 'c'], [{ t: 1, text: 'a' }, { t: 2, text: 'b' }, { t: 3, text: 'c' }]);
  assert.deepEqual(s.stamps, [1, null, 3]);
  assert.equal(s.cursor, 1);
});
