import test from 'node:test';
import assert from 'node:assert/strict';
import { NEUTRAL, filterCss, isNeutral, withPreset, cropForAspect, resizeRect, outputSize, rotatedSize, rotateRight, hitSticker, PRESETS, FULL, type Sticker } from '../../src/services/photoLogic';

test('filters: neutral is "none"; settings compose in a stable order', () => {
  assert.equal(filterCss(NEUTRAL), 'none');
  assert.equal(isNeutral(withPreset('original')), true);
  assert.equal(filterCss({ ...NEUTRAL, brightness: 110, gray: 100 }), 'brightness(110%) grayscale(100%)');
  assert.equal(filterCss({ ...NEUTRAL, blur: 2 }, 0.5), 'blur(1.00px)');
  assert.ok(withPreset('noir').gray === 100);
  assert.equal(withPreset('nope').gray, 0, 'unknown preset = original');
  for (const p of PRESETS) assert.ok(typeof filterCss(withPreset(p.id)) === 'string');
});

test('aspect crops are centred, maximal and have the requested pixel aspect', () => {
  const sq = cropForAspect(2102, 1558, 1);
  assert.ok(Math.abs(sq.w * 2102 - sq.h * 1558) < 1e-6);
  assert.equal(sq.h, 1);
  assert.ok(Math.abs(sq.x + sq.w / 2 - 0.5) < 1e-9);
  const tall = cropForAspect(1000, 1000, 9 / 16);
  assert.ok(Math.abs((tall.w * 1000) / (tall.h * 1000) - 9 / 16) < 1e-9);
  assert.deepEqual(cropForAspect(800, 600, null), FULL);
  const wide = cropForAspect(1000, 1000, 16 / 9);
  assert.equal(wide.w, 1);
  assert.ok(wide.y > 0);
});

test('resizing keeps the rectangle inside the image, honours aspect and minimum size', () => {
  const r = { x: 0.2, y: 0.2, w: 0.4, h: 0.4 };
  const moved = resizeRect(r, 'move', 2, -2, null, 1000, 1000);
  assert.deepEqual([moved.x, moved.y], [0.6, 0]);
  const grown = resizeRect(r, 'se', 0.3, 0.1, null, 1000, 1000);
  assert.ok(Math.abs(grown.w - 0.7) < 1e-9 && Math.abs(grown.h - 0.5) < 1e-9);
  const sq = resizeRect(r, 'se', 0.3, 0.1, 1, 1000, 1000);
  assert.ok(Math.abs(sq.w - sq.h) < 1e-9, 'square stays square');
  const nw = resizeRect(r, 'nw', -0.5, -0.5, null, 1000, 1000);
  assert.deepEqual([nw.x, nw.y], [0, 0]);
  assert.ok(Math.abs(nw.w - 0.6) < 1e-9, 'opposite corner stays fixed');
  assert.deepEqual(resizeRect(r, 'se', -0.39, -0.39, null, 1000, 1000), r, 'too small → unchanged');
  const wide = resizeRect({ x: 0, y: 0, w: 0.5, h: 0.5 }, 'se', 5, 5, 16 / 9, 1600, 900);
  assert.ok(wide.x + wide.w <= 1 + 1e-9 && wide.y + wide.h <= 1 + 1e-9);
  assert.ok(Math.abs((wide.w * 1600) / (wide.h * 900) - 16 / 9) < 1e-6);
});

test('output size follows the crop and is capped', () => {
  assert.deepEqual(outputSize(2000, 1000, { x: 0, y: 0, w: 0.5, h: 1 }), { w: 1000, h: 1000 });
  assert.deepEqual(outputSize(8000, 4000, FULL, 2048), { w: 2048, h: 1024 });
  assert.deepEqual(rotatedSize(300, 200, 90), { w: 200, h: 300 });
  assert.equal(rotateRight(270), 0);
  assert.equal(rotateRight(0), 90);
});

test('sticker hit-testing picks the topmost, respects rotation', () => {
  const a: Sticker = { id: 'a', glyph: '♥', x: 0.5, y: 0.5, size: 0.2, rot: 0 };
  const b: Sticker = { id: 'b', glyph: '★', x: 0.52, y: 0.5, size: 0.2, rot: 0 };
  assert.equal(hitSticker([a, b], 0.51, 0.5, 1000, 1000)?.id, 'b', 'later = on top');
  assert.equal(hitSticker([a], 0.9, 0.9, 1000, 1000), null);
  const rotated: Sticker = { id: 'r', glyph: '01', x: 0.5, y: 0.5, size: 0.2, rot: 90 };
  assert.equal(hitSticker([rotated], 0.5, 0.62, 1000, 1000)?.id, 'r', 'a wide label rotated 90° is tall now');
  assert.equal(hitSticker([rotated], 0.62, 0.5, 1000, 1000), null);
});
