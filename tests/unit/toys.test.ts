import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_TOYS, clampToys, dropToy, holdToy, isResting, nearestResting, removeToy, restingToys, spawnToy, stepToys, type Toy } from '../../src/services/toysLogic';
import { newWalker, tick, type Env, type Walker } from '../../src/services/walkerLogic';

const FLOOR = 700;
test('spawn clamps to the screen and keeps at most MAX_TOYS (oldest dropped)', () => {
  let t: Toy[] = [];
  for (let i = 0; i < 8; i++) t = spawnToy(t, 'a' + i, -50, 10, 500);
  assert.equal(t.length, MAX_TOYS);
  assert.equal(t[0].id, 'a3');
  assert.equal(t[0].x, 16);
  assert.equal(spawnToy([], 'x', 9999, 0, 500)[0].x, 484);
});
test('toys fall under gravity and settle on the floor', () => {
  let t = spawnToy([], 'a', 100, 100, 800);
  const y0 = t[0].y;
  t = stepToys(t, FLOOR, 0.1);
  assert.ok(t[0].y > y0 && t[0].vy > 0);
  for (let i = 0; i < 200; i++) t = stepToys(t, FLOOR, 0.05);
  assert.equal(t[0].y, FLOOR);
  assert.equal(t[0].vy, 0);
  assert.ok(isResting(t[0], FLOOR));
});
test('a resting toy leaves the array untouched (no needless re-render)', () => {
  const t: Toy[] = [{ id: 'a', kind: 'leek', x: 5, y: FLOOR, vy: 0, held: false }];
  assert.equal(stepToys(t, FLOOR, 0.016), t);
});
test('held toys do not fall; releasing lets them fall again', () => {
  let t = spawnToy([], 'a', 100, 100, 800);
  t = holdToy(t, 'a', 300, 200, 800, FLOOR);
  const same = stepToys(t, FLOOR, 0.5);
  assert.equal(same[0].y, 200);
  t = dropToy(t, 'a');
  assert.ok(stepToys(t, FLOOR, 0.1)[0].y > 200);
  assert.equal(holdToy(t, 'a', 0, 9999, 800, FLOOR)[0].y, FLOOR); // cannot be held below the floor
});
test('nearest resting toy ignores falling and held ones', () => {
  const t: Toy[] = [
    { id: 'far', kind: 'leek', x: 600, y: FLOOR, vy: 0, held: false },
    { id: 'air', kind: 'leek', x: 110, y: 300, vy: 50, held: false },
    { id: 'held', kind: 'leek', x: 105, y: FLOOR, vy: 0, held: true },
    { id: 'near', kind: 'leek', x: 200, y: FLOOR, vy: 0, held: false },
  ];
  assert.equal(restingToys(t, FLOOR).length, 2);
  assert.equal(nearestResting(t, 100, FLOOR)?.id, 'near');
  assert.equal(nearestResting([], 0, FLOOR), null);
  assert.deepEqual(removeToy(t, 'far').map((x) => x.id), ['air', 'held', 'near']);
});
test('clamp keeps toys inside a smaller window', () => {
  const t = clampToys([{ id: 'a', kind: 'leek', x: 900, y: 650, vy: 0, held: false }], 400, 500);
  assert.equal(t[0].x, 388);
  assert.equal(t[0].y, 500);
});

// ── walker ↔ leek
const env = (over: Partial<Env> = {}): Env => ({ w: 1000, floorY: FLOOR, perches: [], dragging: null, draggingId: null, playing: false, now: 10_000, idleSince: 9_000, rnd: () => 0.5, ...over });
test('an idle walker heads for a leek on the floor', () => {
  const w = { ...newWalker(100, FLOOR, 0), until: 0 };
  const n = tick(w, env({ leekX: 400 }), 0.016);
  assert.equal(n.pose, 'walk');
  assert.equal(n.target, 400);
  assert.equal(n.dir, 1);
});
test('arriving at the leek starts eating, then finishing bumps `ate` once', () => {
  let w: Walker = { ...newWalker(398, FLOOR, 0), pose: 'walk', target: 400 };
  for (let i = 0; i < 20 && w.pose !== 'eat'; i++) w = tick(w, env({ leekX: 400 }), 0.1);
  assert.equal(w.pose, 'eat');
  assert.equal(w.ate, 0);
  assert.match(w.say, /Leek/);
  const done = tick(w, env({ leekX: 400, now: w.until + 1 }), 0.016);
  assert.equal(done.pose, 'idle');
  assert.equal(done.ate, 1);
});
test('a walker already on her way re-targets to a newly dropped leek', () => {
  const w = { ...newWalker(100, FLOOR, 0), pose: 'walk' as const, target: 900 };
  const n = tick(w, env({ leekX: 150 }), 0.1);
  assert.equal(n.target, 150);
});
test('a sleeping walker is not woken by a leek, and a startle still wins', () => {
  const asleep = { ...newWalker(100, FLOOR, 0), pose: 'sleep' as const, until: 99_999_999, since: 9_500 };
  assert.equal(tick(asleep, env({ leekX: 400, idleSince: 9_000 }), 0.016).pose, 'sleep');
  const w = { ...newWalker(100, FLOOR, 0), pose: 'walk' as const, target: 400 };
  const hit = tick(w, env({ leekX: 400, dragging: { x: 80, y: FLOOR - 80, w: 100, h: 100 }, draggingId: 'w' }), 0.016);
  assert.equal(hit.pose, 'startle');
});
test('without a leek behaviour is unchanged (walker still wanders)', () => {
  const w = { ...newWalker(100, FLOOR, 0), until: 0 };
  const n = tick(w, env(), 0.016);
  assert.equal(n.pose, 'walk');
  assert.notEqual(n.target, 400);
});
