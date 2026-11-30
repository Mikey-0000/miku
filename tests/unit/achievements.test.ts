import test from 'node:test';
import assert from 'node:assert/strict';
import { ACHIEVEMENTS, CORE_APPS, EMPTY_EXTERNAL, EMPTY_STATS, evaluate, isSankuTime } from '../../src/data/achievements';
import { APPS } from '../../src/data/apps';
import { WALLPAPERS } from '../../src/data/catalog';
import { useAch } from '../../src/store/achStore';
import { useSystem } from '../../src/store/systemStore';

const snap = (stats = {}, ext = {}) => ({ stats: { ...EMPTY_STATS, ...stats }, ...EMPTY_EXTERNAL, ...ext });

test('nothing is earned from a blank profile', () => {
  assert.deepEqual(evaluate(snap()), []);
});

test('threshold achievements trigger exactly at their targets', () => {
  assert.ok(!evaluate(snap({ appsOpened: ['a', 'b'] })).includes('app-hopper'));
  assert.ok(evaluate(snap({ appsOpened: CORE_APPS.slice(0, 5) })).includes('app-hopper'));
  assert.ok(evaluate(snap({ appsOpened: CORE_APPS })).includes('completionist'));
  assert.ok(!evaluate(snap({ appsOpened: [...CORE_APPS.slice(0, 4), 'achievements'] })).includes('app-hopper'), 'the Achievements app itself does not count');
  assert.ok(evaluate(snap({ desks: [0, 1, 2, 3] })).includes('desk-hopper'));
  assert.ok(evaluate(snap({}, { favs: 3 })).includes('curator'));
  assert.ok(evaluate(snap({}, { sRanks: 1 })).includes('s-rank'));
  assert.ok(evaluate(snap({ sparkles: 25 })).includes('sparkle-fan'));
});

test('catalog is consistent: unique ids, valid rewards, core apps exist', () => {
  const ids = ACHIEVEMENTS.map((a) => a.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const a of ACHIEVEMENTS) if (a.reward) assert.ok(WALLPAPERS.some((w) => w.id === a.reward), `${a.id} reward`);
  for (const c of CORE_APPS) assert.ok(APPS.some((a) => a.id === c), c);
  assert.equal(CORE_APPS.length, 10);
});

test('3:39 detection covers AM and PM only', () => {
  assert.ok(isSankuTime(new Date(2026, 2, 9, 3, 39)));
  assert.ok(isSankuTime(new Date(2026, 2, 9, 15, 39, 30)));
  assert.ok(!isSankuTime(new Date(2026, 2, 9, 3, 38)));
  assert.ok(!isSankuTime(new Date(2026, 2, 9, 9, 39)));
});

test('store unlocks achievements once, notifies, and grants wallpaper rewards', () => {
  const before = useSystem.getState().history.length;
  useAch.getState().flag('stage');
  assert.ok(useAch.getState().unlocked.includes('stage-fright'));
  assert.equal(useSystem.getState().isUnlocked('concert'), true);
  const n = useSystem.getState().history.length;
  assert.ok(n > before);
  useAch.getState().flag('stage');
  assert.equal(useSystem.getState().history.length, n, 'no duplicate notification');
  useAch.getState().addTo('appsOpened', 'terminal');
  useAch.getState().addTo('appsOpened', 'terminal');
  assert.equal(useAch.getState().stats.appsOpened.length, 1);
  useAch.getState().setExternal({ sRanks: 1 });
  assert.equal(useSystem.getState().isUnlocked('gold'), true);
});
