import test from 'node:test';
import assert from 'node:assert/strict';
import { readMp4Tags } from '../../src/services/mp4Tags';

const enc = new TextEncoder();
const box = (type: string, ...parts: Uint8Array[]): Uint8Array => {
  const body = parts.reduce((a, p) => { const o = new Uint8Array(a.length + p.length); o.set(a); o.set(p, a.length); return o; }, new Uint8Array(0));
  const out = new Uint8Array(8 + body.length);
  new DataView(out.buffer).setUint32(0, out.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(body, 8);
  return out;
};
const data = (kind: number, payload: Uint8Array) => { const h = new Uint8Array(8); new DataView(h.buffer).setUint32(0, kind); return box('data', h, payload); };
const item = (type: string, kind: number, payload: Uint8Array) => box(type, data(kind, payload));
const file = (items: Uint8Array[]) => box('ftyp', enc.encode('M4A \0\0\0\0')) ;
const make = (items: Uint8Array[]) => { const f = file(items); const m = box('moov', box('udta', box('meta', new Uint8Array(4), box('ilst', ...items)))); const o = new Uint8Array(f.length + m.length); o.set(f); o.set(m, f.length); return o; };

test('reads title, artist, album (incl. Japanese) and cover', () => {
  const cover = new Uint8Array(40).fill(7);
  const t = readMp4Tags(make([item('\xa9nam', 1, enc.encode('バゥムクゥヘン')), item('\xa9ART', 1, enc.encode('雨良 / Amala')), item('\xa9alb', 1, enc.encode('Album')), item('covr', 13, cover)]));
  assert.equal(t.title, 'バゥムクゥヘン');
  assert.equal(t.artist, '雨良 / Amala');
  assert.equal(t.album, 'Album');
  assert.equal(t.picture?.mime, 'image/jpeg');
  assert.equal(t.picture?.data.length, 40);
});
test('png covers are recognised', () => assert.equal(readMp4Tags(make([item('covr', 14, new Uint8Array(40))])).picture?.mime, 'image/png'));
test('junk and truncated input never throw', () => {
  assert.deepEqual(readMp4Tags(new Uint8Array(0)), {});
  assert.deepEqual(readMp4Tags(enc.encode('not an mp4 file at all')), {});
  const ok = make([item('\xa9nam', 1, enc.encode('x'))]);
  for (const n of [5, 20, ok.length - 3]) readMp4Tags(ok.slice(0, n));
  assert.deepEqual(readMp4Tags(make([])), {});
});
