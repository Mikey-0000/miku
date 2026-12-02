import test from 'node:test';
import assert from 'node:assert/strict';
import { artBox, coverRect, frameSize, moveSticker, newCard, placeSticker, removeSticker, safeFileName, sanitizeCard, statsFor, wrapText, MAX_STICKERS } from '../../src/services/cardLogic';

test('sanitize clamps and falls back', () => {
  const c = sanitizeCard({ frame: 'nope' as never, title: 'x'.repeat(99), zoom: 9, panX: -5, rarity: 'ZZ' as never, stickers: [{ glyph: '★', x: 3, y: -1, size: 5 }, { glyph: '', x: 0, y: 0, size: 0.1 }] });
  assert.equal(c.frame, 'classic');
  assert.equal(c.title.length, 28);
  assert.equal(c.zoom, 3);
  assert.equal(c.panX, -1);
  assert.equal(c.rarity, 'SR');
  assert.deepEqual(c.stickers, [{ glyph: '★', x: 1, y: 0, size: 0.3 }]);
});
test('frame sizes and art boxes fit inside the card', () => {
  for (const f of ['classic', 'holo', 'polaroid', 'sticker'] as const) {
    const { w, h } = frameSize(f);
    const b = artBox(f);
    assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.w <= w && b.y + b.h <= h, f);
  }
});
test('coverRect fills the box without distortion', () => {
  const r = coverRect(1000, 500, 400, 400);
  assert.equal(Math.round((r.sw / r.sh) * 100), 100); // square crop
  assert.equal(r.sh, 500);
  const z = coverRect(1000, 500, 400, 400, 2);
  assert.ok(z.sw < r.sw && z.sh < r.sh);
  const p = coverRect(1000, 500, 400, 400, 1, 1, 0);
  assert.ok(p.sx > r.sx);
  assert.ok(p.sx + p.sw <= 1000.0001);
  const q = coverRect(1000, 500, 400, 400, 1, -1, 0);
  assert.equal(q.sx, 0);
});
test('stats are stable, bounded and rarity-scaled', () => {
  const a = statsFor('Miku', 'N');
  assert.deepEqual(a, statsFor('  miku ', 'N'));
  for (const v of Object.values(statsFor('anything', 'UR'))) assert.ok(v >= 40 && v <= 99);
  assert.ok(statsFor('Miku', 'UR').vocal >= a.vocal);
});
test('stickers: place, move, remove, limit', () => {
  let l = placeSticker([], '★');
  assert.equal(l.length, 1);
  assert.equal(placeSticker(l, 'not-a-sticker'), l);
  l = moveSticker(l, 0, 2, -2);
  assert.deepEqual([l[0].x, l[0].y], [1, 0]);
  assert.equal(removeSticker(l, 0).length, 0);
  let m = l;
  for (let i = 0; i < 20; i++) m = placeSticker(m, '♪');
  assert.equal(m.length, MAX_STICKERS);
});
test('file names are safe', () => {
  assert.equal(safeFileName('Hatsune Miku!', 'holo'), 'miku-holo-hatsune-miku.png');
  assert.equal(safeFileName('???', 'classic'), 'miku-classic-card.png');
});
test('wrapText', () => {
  assert.deepEqual(wrapText('one two three four', 9), ['one two', 'three', 'four']);
  assert.deepEqual(wrapText('', 5), []);
  assert.equal(newCard().stickers.length, 0);
});
