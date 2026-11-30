import test from 'node:test';
import assert from 'node:assert/strict';
import { create } from '../../src/store/createStore';
import { useSystem } from '../../src/store/systemStore';
import { DISCOVERIES, WALLPAPERS } from '../../src/data/catalog';
import { loadJSON, saveJSON } from '../../src/services/storage';
import { rng, hashString, fmtTime } from '../../src/services/util';

test('createStore supports set/get/subscribe like zustand', () => {
  const s = create<{ n: number; inc: () => void }>()((set, get) => ({ n: 0, inc: () => set({ n: get().n + 1 }) }));
  let calls = 0;
  const off = s.subscribe(() => calls++);
  s.getState().inc();
  s.getState().inc();
  assert.equal(s.getState().n, 2);
  assert.equal(calls, 2);
  off();
  s.getState().inc();
  assert.equal(calls, 2);
});

test('unlocking wallpapers is idempotent and gated', () => {
  const sys = useSystem.getState();
  assert.equal(sys.isUnlocked('circuit'), true);
  assert.equal(sys.isUnlocked('concert'), false);
  assert.equal(sys.unlock('concert', true), true);
  assert.equal(sys.unlock('concert', true), false);
  assert.equal(useSystem.getState().isUnlocked('concert'), true);
  assert.ok(WALLPAPERS.filter((w) => w.locked).length >= 6);
});

test('discoveries count up and notify once', () => {
  const sys = useSystem.getState();
  assert.equal(sys.discover('echo'), true);
  assert.equal(useSystem.getState().discover('echo'), false);
  assert.equal(useSystem.getState().discover('nope'), false);
  assert.equal(useSystem.getState().discoveries.length, 1);
  assert.equal(DISCOVERIES.length, 4);
});

test('themes carry their default wallpaper unless the user chose another', () => {
  useSystem.getState().setTheme('sakura');
  assert.equal(useSystem.getState().settings.wallpaper, 'sakura');
  useSystem.getState().setSetting('wallpaper', 'leek');
  useSystem.getState().setTheme('snow');
  assert.equal(useSystem.getState().settings.wallpaper, 'leek');
});

test('high scores only update when beaten', () => {
  const sys = useSystem.getState();
  assert.equal(sys.recordScore('t:normal', { score: 100, grade: 'B', accuracy: 0.8, combo: 5 }), true);
  assert.equal(useSystem.getState().recordScore('t:normal', { score: 50, grade: 'C', accuracy: 0.6, combo: 2 }), false);
  assert.equal(useSystem.getState().highScores['t:normal'].score, 100);
});

test('storage falls back to memory and merges defaults', () => {
  saveJSON('k', { a: 1 });
  assert.deepEqual(loadJSON('k', { a: 0, b: 2 }), { a: 1, b: 2 });
  assert.deepEqual(loadJSON('missing', { z: 1 }), { z: 1 });
});

test('util helpers', () => {
  const r = rng(1);
  const r2 = rng(1);
  assert.equal(r(), r2());
  assert.equal(hashString('a'), hashString('a'));
  assert.equal(fmtTime(75), '1:15');
  assert.equal(fmtTime(NaN), '0:00');
});
