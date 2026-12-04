import test from 'node:test';
import assert from 'node:assert/strict';
import { BASKET_W, BASKET_Y, H, W, comboBonus, intervalAt, moveTo, newGame, nudge, sanitizeBest, speedAt, step, type Game, type Item } from '../../src/services/leekGameLogic';

const with1 = (g: Game, it: Partial<Item>): Game => ({ ...g, spawnIn: 99, items: [{ id: 1, x: g.px, y: BASKET_Y - 4, kind: 'leek', vy: 100, ...it }] });

test('catching a leek scores and builds a combo', () => {
  let g = step(with1(newGame(), {}), 0.016, () => 0.5);
  assert.equal(g.score, 1);
  assert.equal(g.combo, 1);
  assert.equal(g.items.length, 0);
  assert.deepEqual(g.events, ['catch']);
});
test('gold is worth 5', () => assert.equal(step(with1(newGame(), { kind: 'gold' }), 0.016, () => 0.5).score, 5));
test('an onion costs a life and breaks the combo', () => {
  const g = step(with1({ ...newGame(), combo: 7 }, { kind: 'onion' }), 0.016, () => 0.5);
  assert.equal(g.lives, 2);
  assert.equal(g.combo, 0);
});
test('missing a leek costs a life; missing an onion is free', () => {
  const miss = step(with1(newGame(), { x: 10, y: H + 20 }), 0.016, () => 0.5);
  assert.equal(miss.lives, 2);
  const free = step(with1(newGame(), { kind: 'onion', x: 10, y: H + 20 }), 0.016, () => 0.5);
  assert.equal(free.lives, 3);
});
test('game ends at zero lives and then stops changing', () => {
  let g = step(with1({ ...newGame(), lives: 1 }, { x: 5, y: H + 20 }), 0.016, () => 0.5);
  assert.ok(g.over);
  assert.ok(g.events.includes('over'));
  assert.equal(step(g, 1, () => 0.5), g);
});
test('basket stays inside the field', () => {
  assert.equal(moveTo(newGame(), -50).px, BASKET_W / 2);
  assert.equal(moveTo(newGame(), 9999).px, W - BASKET_W / 2);
  assert.equal(nudge(newGame(), 0, 1).px, W / 2);
  assert.ok(nudge(newGame(), 1, 0.1).px > W / 2);
});
test('items spawn over time and difficulty rises', () => {
  let g = newGame();
  for (let i = 0; i < 100; i++) g = step(g, 0.016, () => 0.5);
  assert.ok(g.items.length + g.caught + (3 - g.lives) > 0);
  assert.ok(speedAt(60) > speedAt(0));
  assert.ok(intervalAt(60) < intervalAt(0));
  assert.equal(speedAt(1e6), 360);
  assert.equal(intervalAt(1e6), 0.32);
});
test('combo bonus is capped', () => {
  assert.equal(comboBonus(0), 1);
  assert.equal(comboBonus(10), 3);
  assert.equal(comboBonus(500), 5);
});
test('large time steps are clamped (no tunnelling)', () => {
  const g = step(with1(newGame(), { y: BASKET_Y - 60, vy: 100 }), 5, () => 0.5);
  assert.ok(g.items.length === 1 && g.items[0].y < BASKET_Y);
});
test('best-score storage is sanitised', () => {
  assert.deepEqual(sanitizeBest(null), { best: 0, plays: 0 });
  assert.deepEqual(sanitizeBest({ best: -3, plays: 'x' }), { best: 0, plays: 0 });
  assert.deepEqual(sanitizeBest({ best: 12.7, plays: 3 }), { best: 12, plays: 3 });
});
