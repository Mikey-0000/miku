import test from 'node:test';
import assert from 'node:assert/strict';
import { DEMO_TRACKS, SAMPLE_RATE, encodeWav, renderTrack, trackDuration } from '../../src/services/synth';
import { readId3 } from '../../src/services/id3';

test('demo tracks render deterministic, audible, bounded audio', () => {
  const spec = { ...DEMO_TRACKS[0], bars: 4 };
  const a = renderTrack(spec);
  const b = renderTrack(spec);
  assert.equal(a.length, b.length);
  assert.deepEqual(a.slice(1000, 1010), b.slice(1000, 1010));
  let peak = 0;
  let energy = 0;
  for (const v of a) {
    peak = Math.max(peak, Math.abs(v));
    energy += v * v;
  }
  assert.ok(peak > 0.3 && peak <= 1, `peak ${peak}`);
  assert.ok(energy / a.length > 0.001);
  assert.ok(a.length >= Math.floor(4 * 4 * (60 / spec.bpm) * SAMPLE_RATE));
});

test('every bundled demo track is described with a sane duration', () => {
  for (const d of DEMO_TRACKS) {
    assert.ok(trackDuration(d) > 20 && trackDuration(d) < 90, d.id);
    assert.ok(d.chartStartBeat >= 4);
  }
});

test('WAV encoder writes a valid RIFF header', () => {
  const wav = encodeWav(new Float32Array([0, 0.5, -0.5, 1]));
  const view = new DataView(wav.buffer);
  assert.equal(String.fromCharCode(...wav.slice(0, 4)), 'RIFF');
  assert.equal(String.fromCharCode(...wav.slice(8, 12)), 'WAVE');
  assert.equal(view.getUint32(40, true), 8);
  assert.equal(view.getInt16(46, true), 16383);
  assert.equal(wav.length, 44 + 8);
});

test('ID3v2.3 reader extracts title/artist/album and cover art', () => {
  const frame = (id: string, body: number[]) => [...id].map((c) => c.charCodeAt(0)).concat([0, 0, 0, body.length, 0, 0], body);
  const text = (s: string) => [3, ...new TextEncoder().encode(s)];
  const pic = [0, ...new TextEncoder().encode('image/png'), 0, 3, 0, 1, 2, 3, 4];
  const frames = [...frame('TIT2', text('Song')), ...frame('TPE1', text('Artist')), ...frame('TALB', text('Album')), ...frame('APIC', pic)];
  const size = frames.length;
  const header = [0x49, 0x44, 0x33, 3, 0, 0, (size >> 21) & 127, (size >> 14) & 127, (size >> 7) & 127, size & 127];
  const tags = readId3(new Uint8Array([...header, ...frames]));
  assert.equal(tags.title, 'Song');
  assert.equal(tags.artist, 'Artist');
  assert.equal(tags.album, 'Album');
  assert.equal(tags.picture?.mime, 'image/png');
  assert.deepEqual([...(tags.picture?.data ?? [])], [1, 2, 3, 4]);
  assert.deepEqual(readId3(new Uint8Array([1, 2, 3])), {});
});
