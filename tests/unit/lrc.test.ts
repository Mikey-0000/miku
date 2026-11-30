import test from 'node:test';
import assert from 'node:assert/strict';
import { activeLine, parseLrc } from '../../src/services/lrc';
import { demoLyrics } from '../../src/services/lyrics';
import { bandEnergy } from '../../src/hooks/useReactive';
import { DEMO_TRACKS } from '../../src/services/synth';

test('parseLrc handles timestamps, multiple stamps, offset and metadata', () => {
  const lines = parseLrc('[ti:Song]\n[offset:500]\n[00:01.50]one\n[00:10.00][00:20.25]chorus\n\nplain line\n');
  assert.deepEqual(lines.map((l) => [l.t, l.text]), [[2, 'one'], [10.5, 'chorus'], [20.75, 'chorus']]);
});

test('parseLrc supports mm:ss and 3-digit fractions, returns sorted', () => {
  const lines = parseLrc('[01:00]b\n[00:05.123]a');
  assert.equal(lines[0].text, 'a');
  assert.ok(Math.abs(lines[0].t - 5.123) < 1e-9);
  assert.equal(lines[1].t, 60);
});

test('activeLine finds the current line', () => {
  const lines = parseLrc('[00:05]a\n[00:10]b\n[00:15]c');
  assert.equal(activeLine(lines, 0), -1);
  assert.equal(activeLine(lines, 5), 0);
  assert.equal(activeLine(lines, 12), 1);
  assert.equal(activeLine(lines, 999), 2);
  assert.equal(activeLine([], 3), -1);
});

test('demo tracks have original lyrics that fit inside the track', () => {
  for (const d of DEMO_TRACKS) {
    const l = demoLyrics(d.id)!;
    assert.ok(l.length >= 8, d.id);
    const dur = d.bars * 4 * (60 / d.bpm);
    assert.ok(l[l.length - 1].t < dur, `${d.id} last cue inside track`);
    for (let i = 1; i < l.length; i++) assert.ok(l[i].t > l[i - 1].t);
  }
  assert.equal(demoLyrics('nope'), null);
});

test('bandEnergy averages a slice of the spectrum', () => {
  const f = new Uint8Array([0, 255, 255, 0, 0]);
  assert.equal(bandEnergy(f, 1, 3), 1);
  assert.equal(bandEnergy(f, 3, 5), 0);
  assert.equal(bandEnergy(f, 4, 99), 0);
});
