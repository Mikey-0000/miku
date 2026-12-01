import test from 'node:test';
import assert from 'node:assert/strict';
import { tick, newWalker, hopOnto, perchesFrom, bodyRect, overlaps, SLEEP_AFTER_MS, type Env, type Perch } from '../../src/services/walkerLogic';

const env = (o: Partial<Env> = {}): Env => ({ w: 1280, floorY: 756, perches: [], dragging: null, draggingId: null, playing: false, now: 0, idleSince: 0, rnd: () => 0.5, ...o });
const run = (s: ReturnType<typeof newWalker>, e: Env, secs: number, step = 0.05) => {
  let cur = s;
  for (let t = 0; t < secs; t += step) cur = tick(cur, { ...e, now: e.now + t * 1000 }, step);
  return cur;
};
const perch: Perch = { id: 'w1', x1: 200, x2: 500, y: 120 };

test('idle walker strolls to a target along the floor and stays on it', () => {
  let s = newWalker(100, 756, 0);
  s = tick(s, env({ now: 2000, idleSince: 1900 }), 0.05); // idle expired → picks a destination
  assert.equal(s.pose, 'walk');
  assert.ok(s.target !== null && s.target >= 32 && s.target <= 1248);
  const end = run(s, env({ now: 2000, idleSince: 1900 }), 30);
  assert.equal(end.y, 756);
  assert.ok(end.x >= 32 && end.x <= 1248);
});

test('hops onto a title bar, sits, rides the window, and hops down when time is up', () => {
  let s = hopOnto(newWalker(100, 756), perch, { now: 1000, rnd: () => 0.5 });
  assert.equal(s.pose, 'sit');
  assert.equal(s.perch, 'w1');
  assert.equal(s.y, 120);
  assert.ok(s.x >= 200 && s.x <= 500);
  // the window moves: she moves with it
  const moved: Perch = { id: 'w1', x1: 600, x2: 900, y: 300 };
  s = tick(s, env({ perches: [moved], now: 2000 }), 0.05);
  assert.equal(s.y, 300);
  assert.ok(s.x >= 600 && s.x <= 900);
  // time up → falls then lands idle
  s = tick(s, env({ perches: [moved], now: s.until + 1 }), 0.05);
  assert.equal(s.pose, 'fall');
  s = run(s, env({ perches: [], now: s.until + 100 }), 2);
  assert.deepEqual([s.pose, s.y, s.perch], ['idle', 756, null]);
});

test('closing the window she sits on makes her fall to the floor', () => {
  let s = hopOnto(newWalker(100, 756), perch, { now: 0, rnd: () => 0.5 });
  s = tick(s, env({ perches: [], now: 100 }), 0.05);
  assert.equal(s.pose, 'fall');
  assert.equal(s.perch, null);
  s = run(s, env({ now: 200 }), 2);
  assert.equal(s.y, 756);
});

test('a window dragged into her makes her startle and flee away from it', () => {
  const s0 = newWalker(400, 756, 0);
  const dragging = { x: 380, y: 700, w: 300, h: 200 }; // overlaps her body, centre is to her right
  const s1 = tick(s0, env({ dragging, draggingId: 'w9', now: 100 }), 0.05);
  assert.equal(s1.pose, 'startle');
  assert.equal(s1.dir, -1, 'flees left, away from the window centre');
  assert.ok(s1.say.length > 0);
  const s2 = run(s1, env({ now: 100 }), 0.5);
  assert.ok(s2.x < 400, 'ran away');
  // far-away window does not bother her
  assert.equal(tick(s0, env({ dragging: { x: 900, y: 100, w: 200, h: 100 }, draggingId: 'w9', now: 100 }), 0.05).pose, 'idle');
});

test('she is not startled by the window she is sitting on', () => {
  const s = hopOnto(newWalker(100, 756), perch, { now: 0, rnd: () => 0.5 });
  const t = tick(s, env({ perches: [perch], dragging: { x: 190, y: 100, w: 330, h: 300 }, draggingId: 'w1', now: 100 }), 0.05);
  assert.equal(t.pose, 'sit');
});

test('dances when music plays, sleeps when the user is away, wakes on input', () => {
  const idle = newWalker(300, 756, 0);
  assert.equal(tick(idle, env({ now: 2000, playing: true, idleSince: 1900, rnd: () => 0.1 }), 0.05).pose, 'dance');
  const sleepy = tick(idle, env({ now: SLEEP_AFTER_MS + 5000, idleSince: 0 }), 0.05);
  assert.equal(sleepy.pose, 'sleep');
  const awake = tick(sleepy, env({ now: SLEEP_AFTER_MS + 6000, idleSince: SLEEP_AFTER_MS + 5500 }), 0.05);
  assert.equal(awake.pose, 'idle');
  assert.ok(awake.say.length > 0);
});

test('perch extraction keeps usable title bars only', () => {
  const ps = perchesFrom([
    { id: 'a', left: 100, right: 700, top: 150 },
    { id: 'narrow', left: 0, right: 100, top: 200 },
    { id: 'offscreen', left: 0, right: 800, top: 900 },
    { id: 'maximised', left: 0, right: 1280, top: 0 },
  ], 800);
  assert.deepEqual(ps.map((p) => p.id), ['a']);
  assert.equal(ps[0].y, 150);
  assert.ok(overlaps(bodyRect({ x: 50, y: 100 }), { x: 40, y: 60, w: 10, h: 10 }));
});

test('she does not hop onto windows while one is being dragged', () => {
  const s0 = newWalker(100, 756, 0);
  const far = { x: 900, y: 100, w: 200, h: 100 };
  const t = tick(s0, env({ now: 2000, idleSince: 1900, perches: [perch], dragging: far, draggingId: 'other', rnd: () => 0.5 }), 0.05);
  assert.notEqual(t.pose, 'sit');
  const u = tick(s0, env({ now: 2000, idleSince: 1900, perches: [perch], rnd: () => 0.5 }), 0.05);
  assert.equal(u.pose, 'sit', 'but she will when nothing is being dragged');
});
