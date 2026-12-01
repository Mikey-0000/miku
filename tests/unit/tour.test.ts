import test from 'node:test';
import assert from 'node:assert/strict';
import { DESKTOP_TOUR, PHONE_TOUR, padBox, placeCard, step, stepsFor } from '../../src/services/tourLogic';

test('stepping: back stops at the first step, next past the end finishes', () => {
  assert.equal(step(0, -1, 5), 0);
  assert.equal(step(1, 1, 5), 2);
  assert.equal(step(4, 1, 5), -1);
});
test('tour content: unique ids, every step has text, phone and desktop differ', () => {
  for (const t of [DESKTOP_TOUR, PHONE_TOUR]) {
    assert.equal(new Set(t.map((s) => s.id)).size, t.length);
    assert.ok(t.every((s) => s.title && s.body.length > 10));
  }
  assert.notEqual(stepsFor(true), stepsFor(false));
});
test('card goes below a target when it fits, above when it does not', () => {
  const vp = { w: 1000, h: 800 };
  const card = { w: 300, h: 150 };
  assert.deepEqual(placeCard({ x: 100, y: 100, w: 200, h: 40 }, card, vp), { x: 50, y: 154 });
  assert.equal(placeCard({ x: 100, y: 740, w: 200, h: 40 }, card, vp).y, 740 - 14 - 150);
});
test('card is always inside the viewport and centred with no target', () => {
  const vp = { w: 390, h: 800 };
  const card = { w: 300, h: 150 };
  const p = placeCard({ x: 350, y: 10, w: 40, h: 30 }, card, vp);
  assert.ok(p.x >= 8 && p.x + card.w <= vp.w - 8);
  assert.deepEqual(placeCard(null, card, vp), { x: 45, y: 325 });
});
test('padBox grows evenly', () => assert.deepEqual(padBox({ x: 10, y: 10, w: 20, h: 20 }, 4), { x: 6, y: 6, w: 28, h: 28 }));
