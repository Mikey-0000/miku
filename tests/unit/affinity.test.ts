import test from 'node:test';
import assert from 'node:assert/strict';
import { BOND_LINES, LEVELS, OUTFITS, RULES, gain, isUnlocked, knownLines, levelOf, newBond, progress, sanitizeBond, unlockedOutfits, visit } from '../../src/services/affinityLogic';

test('levels follow the thresholds', () => {
  assert.equal(levelOf(0), 0); assert.equal(levelOf(19), 0); assert.equal(levelOf(20), 1);
  assert.equal(levelOf(139), 2); assert.equal(levelOf(140), 3); assert.equal(levelOf(100000), 5);
});
test('progress within a level, and full at the top', () => {
  assert.deepEqual(progress(30), { level: 1, into: 10, need: 40, ratio: 0.25 });
  assert.equal(progress(500).ratio, 1);
  assert.equal(progress(0).ratio, 0);
});
test('gain adds points and enforces the daily cap per source', () => {
  let b = newBond('d1');
  for (let i = 0; i < 20; i++) b = gain(b, 'poke', 'd1').bond;
  assert.equal(b.points, RULES.poke.cap);
  assert.equal(gain(b, 'poke', 'd1').gained, 0);
  const other = gain(b, 'music', 'd1');
  assert.equal(other.gained, RULES.music.pts); // other sources still count
});
test('caps reset on a new day', () => {
  let b = newBond('d1');
  for (let i = 0; i < 20; i++) b = gain(b, 'poke', 'd1').bond;
  const n = gain(b, 'poke', 'd2');
  assert.equal(n.gained, 1);
  assert.equal(n.bond.today.day, 'd2');
});
test('a partial cap grants only what is left', () => {
  let b = newBond('d');
  b = gain(b, 'arcade', 'd', 4).bond; // 12
  assert.equal(gain(b, 'arcade', 'd', 4).gained, RULES.arcade.cap - 12);
});
test('level-ups unlock outfits', () => {
  let b = newBond('d');
  b = { ...b, points: 18 };
  const r = gain(b, 'music', 'd');
  assert.ok(r.leveledUp);
  assert.deepEqual(r.unlocked.map((o) => o.id), ['headphones']);
  assert.ok(isUnlocked(r.bond, OUTFITS[1]));
  assert.ok(!isUnlocked(r.bond, OUTFITS[2]));
});
test('visit counts once per day, records seasons and unlocks the seasonal outfit once', () => {
  let b = newBond();
  const v1 = visit(b, '2026-12-01', 'winter');
  assert.ok(v1.newDay && v1.bond.visits === 1 && v1.bond.points === RULES.visit.pts);
  assert.deepEqual(v1.unlocked.map((o) => o.id), ['santa']);
  assert.equal(v1.bond.met, '2026-12-01');
  const again = visit(v1.bond, '2026-12-01', 'winter');
  assert.ok(!again.newDay && again.gained === 0);
  const next = visit(v1.bond, '2026-12-02', 'winter');
  assert.deepEqual(next.unlocked, []); // already have it
  assert.equal(next.bond.visits, 2);
  assert.ok(unlockedOutfits(v1.bond).some((o) => o.id === 'santa'));
});
test('sanitize repairs bad data and un-equips outfits you do not own', () => {
  const s = sanitizeBond({ points: -5, outfit: 'crown', visits: 'x', seasons: [1, 'winter'] });
  assert.equal(s.points, 0); assert.equal(s.outfit, 'none'); assert.equal(s.visits, 0); assert.deepEqual(s.seasons, ['winter']);
  assert.equal(sanitizeBond(null).points, 0);
  assert.equal(sanitizeBond({ points: 600, outfit: 'crown' }).outfit, 'crown');
  assert.equal(sanitizeBond({ points: 0, outfit: 'santa', seasons: ['winter'] }).outfit, 'santa');
});
test('dialogue is unlocked by level', () => {
  assert.equal(BOND_LINES.length, LEVELS.length);
  assert.ok(knownLines(0).length < knownLines(3).length);
  assert.equal(knownLines(99).length, BOND_LINES.flat().length);
});
