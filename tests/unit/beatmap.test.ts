import test from 'node:test';
import assert from 'node:assert/strict';
import { addMap, decodeBeatmap, encodeBeatmap, fitsTrack, quantize, shift, tidy, toGameNotes, MAX_NOTES, type Beatmap } from '../../src/services/beatmapLogic';

const notes = [{ t: 1.0, l: 0 }, { t: 1.5, l: 1 }, { t: 2.03, l: 3 }, { t: 2.5, l: 2 }] as Beatmap['notes'];

test('quantize snaps to the beat grid', () => {
  const q = quantize([{ t: 0.52, l: 0 }, { t: 0.98, l: 1 }, { t: 1.27, l: 2 }], 120, 2); // grid = 0.25s
  assert.deepEqual(q.map((n) => n.t), [0.5, 1, 1.25]);
  assert.deepEqual(quantize(notes, 120, 0), notes); // off = untouched copy
});
test('tidy sorts, merges too-close taps in one lane and drops junk', () => {
  const t = tidy([{ t: 2, l: 1 }, { t: 1, l: 0 }, { t: 1.01, l: 0 }, { t: -1, l: 2 }, { t: 1.01, l: 3 }, { t: NaN, l: 1 }]);
  assert.deepEqual(t, [{ t: 1, l: 0 }, { t: 1.01, l: 3 }, { t: 2, l: 1 }]);
});
test('tidy caps the number of notes', () => {
  const many = Array.from({ length: MAX_NOTES + 50 }, (_, i) => ({ t: i * 0.1, l: (i % 4) as 0 }));
  assert.equal(tidy(many).length, MAX_NOTES);
});
test('share code round-trips (times to 10 ms)', () => {
  const code = encodeBeatmap({ name: 'Neon Run', bpm: 128.5, dur: 187, notes });
  assert.match(code, /^MKB1\.[A-Za-z0-9_-]+\.[0-9a-z]{3}$/);
  const d = decodeBeatmap(code)!;
  assert.equal(d.name, 'Neon Run');
  assert.equal(d.bpm, 128.5);
  assert.equal(d.dur, 187);
  assert.deepEqual(d.notes.map((n) => [n.t, n.l]), [[1, 0], [1.5, 1], [2.03, 3], [2.5, 2]]);
});
test('unicode names survive; separators are stripped', () => {
  const d = decodeBeatmap(encodeBeatmap({ name: '初音ミク | v1.0', bpm: 120, dur: 10, notes }))!;
  assert.equal(d.name, '初音ミク v1 0');
});
test('codes are compact: 300 notes fit in about 1 KB', () => {
  const big = Array.from({ length: 300 }, (_, i) => ({ t: 2 + i * 0.4, l: (i * 7 % 4) as 0 }));
  assert.ok(encodeBeatmap({ name: 'x', bpm: 120, dur: 130, notes: big }).length < 1000);
});
test('tampered, truncated and foreign codes are rejected', () => {
  const code = encodeBeatmap({ name: 'a', bpm: 120, dur: 30, notes });
  assert.equal(decodeBeatmap(code.replace(/\.[^.]+$/, '.zzz')), null);
  const [h, p, c] = code.split('.');
  assert.equal(decodeBeatmap(`${h}.${p.slice(0, -4)}.${c}`), null);
  assert.equal(decodeBeatmap('MKT1.abc.def'), null);
  assert.equal(decodeBeatmap(''), null);
  assert.equal(decodeBeatmap('MKB1..000'), null);
});
test('game notes are sequential ids', () => {
  const g = toGameNotes({ id: 'x', name: 'n', bpm: 120, dur: 5, notes });
  assert.deepEqual(g.map((n) => n.id), [0, 1, 2, 3]);
  assert.equal(g[2].lane, 3);
});
test('shift moves everything and clamps at zero', () => assert.deepEqual(shift([{ t: 0.05, l: 0 }, { t: 1, l: 1 }], -0.1), [{ t: 0, l: 0 }, { t: 0.9, l: 1 }]));
test('track fit: within 3 seconds, or unknown', () => {
  assert.ok(fitsTrack(180, 182) && fitsTrack(0, 50) && fitsTrack(50, 0));
  assert.ok(!fitsTrack(180, 200));
});
test('library keeps newest first, replaces by id and is capped', () => {
  const mk = (id: string): Beatmap => ({ id, name: id, bpm: 120, dur: 1, notes: [] });
  let l: Beatmap[] = [];
  l = addMap(l, mk('a')); l = addMap(l, mk('b')); l = addMap(l, mk('a'));
  assert.deepEqual(l.map((m) => m.id), ['a', 'b']);
  for (let i = 0; i < 60; i++) l = addMap(l, mk('m' + i));
  assert.equal(l.length, 40);
});
