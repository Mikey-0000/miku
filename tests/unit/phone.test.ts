import test from 'node:test';
import assert from 'node:assert/strict';
import { backAction, foregroundId, isPhoneEnv, recents } from '../../src/services/phoneLogic';

test('auto mode: narrow screens and small touch screens get the phone layout', () => {
  assert.equal(isPhoneEnv('auto', { width: 390, coarse: true }), true);
  assert.equal(isPhoneEnv('auto', { width: 700, coarse: false }), true);
  assert.equal(isPhoneEnv('auto', { width: 820, coarse: true }), true);
  assert.equal(isPhoneEnv('auto', { width: 820, coarse: false }), false);
  assert.equal(isPhoneEnv('auto', { width: 1280, coarse: true }), false);
  assert.equal(isPhoneEnv('auto', { width: 1280, coarse: false }), false);
});
test('on / off override the screen size', () => {
  assert.equal(isPhoneEnv('on', { width: 1920, coarse: false }), true);
  assert.equal(isPhoneEnv('off', { width: 320, coarse: true }), false);
});
test('foreground is the active, unminimised window on this desk', () => {
  const w = [{ id: 'a', minimized: false, desk: 0 }, { id: 'b', minimized: true, desk: 0 }, { id: 'c', minimized: false, desk: 1 }];
  assert.equal(foregroundId(w, 'a', 0), 'a');
  assert.equal(foregroundId(w, 'b', 0), null);
  assert.equal(foregroundId(w, 'c', 0), null);
  assert.equal(foregroundId(w, null, 0), null);
  assert.equal(foregroundId(w, 'zzz', 0), null);
});
test('recents are this desk only, newest first', () => {
  const r = recents([{ id: 'a', desk: 0, z: 1 }, { id: 'b', desk: 0, z: 5 }, { id: 'c', desk: 1, z: 9 }, { id: 'd', desk: 0, z: 3 }], 0);
  assert.deepEqual(r.map((x) => x.id), ['b', 'd', 'a']);
});
test('back: overlay first, then the app, then nothing', () => {
  assert.equal(backAction({ overlay: true, foreground: true }), 'close-overlay');
  assert.equal(backAction({ overlay: false, foreground: true }), 'go-home');
  assert.equal(backAction({ overlay: false, foreground: false }), 'none');
});
