import test from 'node:test';
import assert from 'node:assert/strict';
import { STEPS, buildEvents, countCells, demoPattern, emptyPattern, loopSeconds, midiName, midiToFreq, rowNotes, sanitize, stepSeconds, toggleCell, VOICES, voiceById } from '../../src/services/synthLogic';
import { encodeWav, fadeOut, normalize } from '../../src/services/wav';

test('A4 is 440 Hz and an octave doubles', () => {
  assert.equal(midiToFreq(69), 440);
  assert.ok(Math.abs(midiToFreq(81) - 880) < 1e-9);
  assert.equal(midiName(60), 'C4');
  assert.equal(midiName(61), 'C#4');
});
test('rows walk up the scale and across octaves', () => {
  const n = rowNotes({ root: 0, octave: 4, scale: 'pent' });
  assert.equal(n.length, 8);
  assert.deepEqual(n.slice(0, 5), [60, 63, 65, 67, 70]);
  assert.equal(n[5], 72); // wraps into the next octave
  for (let i = 1; i < n.length; i++) assert.ok(n[i] > n[i - 1]);
});
test('timing: 128 bpm → 16 steps is one 1.875 s bar', () => {
  assert.ok(Math.abs(stepSeconds(128) - 0.1171875) < 1e-9);
  assert.ok(Math.abs(loopSeconds({ bpm: 128 }) - 1.875) < 1e-9);
});
test('empty pattern makes no events; toggling adds and removes one', () => {
  const p = emptyPattern();
  assert.equal(buildEvents(p).length, 0);
  const a = toggleCell(p, 'melody', 2, 3);
  assert.equal(countCells(a), 1);
  assert.equal(countCells(p), 0); // immutable
  assert.equal(countCells(toggleCell(a, 'melody', 2, 3)), 0);
  assert.equal(countCells(toggleCell(p, 'kick', 0, 0)), 1);
});
test('adjacent steps in one row are tied into a single longer note', () => {
  let p = emptyPattern();
  for (const s of [2, 3, 4]) p = toggleCell(p, 'melody', 0, s);
  const ev = buildEvents(p).filter((e) => e.kind === 'note');
  assert.equal(ev.length, 1);
  assert.ok(Math.abs((ev[0] as { dur: number }).dur - 3 * stepSeconds(p.bpm) * 0.95) < 1e-9);
});
test('loops repeat on the bar and events are time-sorted', () => {
  const p = demoPattern();
  const one = buildEvents(p, 1);
  const two = buildEvents(p, 2);
  assert.equal(two.length, one.length * 2);
  assert.ok(two.every((e, i) => i === 0 || e.time >= two[i - 1].time));
  assert.ok(two.some((e) => e.time >= loopSeconds(p)));
  assert.ok(one.every((e) => e.time < loopSeconds(p)));
});
test('swing delays only the odd steps', () => {
  let p = { ...emptyPattern(), swing: 0.4 };
  p = toggleCell(p, 'kick', 0, 0); p = toggleCell(p, 'kick', 0, 1);
  const [a, b] = buildEvents(p);
  assert.equal(a.time, 0);
  assert.ok(Math.abs(b.time - stepSeconds(p.bpm) * 1.4) < 1e-9);
});
test('sanitize repairs garbage and clamps ranges', () => {
  const s = sanitize({ bpm: 9999, root: 50, octave: 0, scale: 'nope', voice: 'x', swing: 9, melody: [[true]], drums: null });
  assert.equal(s.bpm, 200); assert.equal(s.root, 11); assert.equal(s.octave, 2);
  assert.equal(s.scale, 'miku'); assert.equal(s.voice, 'diva'); assert.equal(s.swing, 0.5);
  assert.equal(s.melody.length, 8); assert.equal(s.melody[0].length, STEPS); assert.equal(s.melody[0][0], true);
  assert.ok(countCells(sanitize(undefined)) > 0); // falls back to the demo
});
test('presets are valid and fall back to the first', () => {
  assert.ok(VOICES.length >= 5);
  for (const v of VOICES) assert.ok(v.attack > 0 && v.release > 0 && v.gain > 0 && v.cutoff > 200);
  assert.equal(voiceById('zzz').id, VOICES[0].id);
});
test('WAV header and samples are correct', () => {
  const w = encodeWav([Float32Array.from([0, 1, -1, 0.5]), Float32Array.from([0, 0, 0, 0])], 44100);
  const dv = new DataView(w.buffer);
  assert.equal(String.fromCharCode(...w.slice(0, 4)), 'RIFF');
  assert.equal(String.fromCharCode(...w.slice(8, 12)), 'WAVE');
  assert.equal(dv.getUint16(22, true), 2);
  assert.equal(dv.getUint32(24, true), 44100);
  assert.equal(dv.getUint32(40, true), 16);
  assert.equal(w.length, 44 + 16);
  assert.equal(dv.getInt16(44 + 4, true), 32767); // L[1] = +1 → max (interleaved: L0,R0,L1,R1…)
  assert.equal(dv.getInt16(44 + 8, true), -32768);
});
test('normalize scales to peak but never boosts silence; fadeOut ends at zero', () => {
  const n = normalize([Float32Array.from([0.5, -0.45])], 0.9);
  assert.ok(Math.abs(Math.max(...n[0].map(Math.abs)) - 0.9) < 1e-6);
  assert.equal(normalize([Float32Array.from([0, 0])])[0][0], 0);
  const quiet = normalize([Float32Array.from([0.001])])[0][0];
  assert.ok(Math.abs(quiet - 0.004) < 1e-6);
  const f = fadeOut([new Float32Array(100).fill(1)], 100, 0.2)[0];
  assert.equal(f[99], 0);
  assert.equal(f[0], 1);
});

import { stepEvents } from '../../src/services/synthLogic';
test('step scheduler yields exactly the events of a loop (ties only start once)', () => {
  const p = demoPattern();
  let n = 0;
  for (let s = 0; s < STEPS; s++) n += stepEvents(p, s).length;
  assert.equal(n, buildEvents(p, 1).length);
  let tied = emptyPattern();
  for (const s of [2, 3]) tied = toggleCell(tied, 'melody', 0, s);
  assert.equal(stepEvents(tied, 2).length, 1);
  assert.equal(stepEvents(tied, 3).length, 0);
});
