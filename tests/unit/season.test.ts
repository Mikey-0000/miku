import test from 'node:test';
import assert from 'node:assert/strict';
import { chipText, countdownTo, dayStamp, particleCount, resolveSeason, seasonCountdown, seasonOn, stepParticle } from '../../src/services/seasonLogic';

const D = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m - 1, d, h, min);

test('calendar rules', () => {
  assert.equal(seasonOn(D(2026, 8, 31)), 'birthday');
  assert.equal(seasonOn(D(2026, 8, 30)), null);
  assert.equal(seasonOn(D(2026, 12, 1)), 'winter');
  assert.equal(seasonOn(D(2026, 12, 31)), 'winter');
  assert.equal(seasonOn(D(2027, 1, 5)), 'winter');
  assert.equal(seasonOn(D(2027, 1, 6)), null);
  assert.equal(seasonOn(D(2026, 3, 19)), null);
  assert.equal(seasonOn(D(2026, 3, 20)), 'spring');
  assert.equal(seasonOn(D(2026, 4, 20)), 'spring');
  assert.equal(seasonOn(D(2026, 4, 21)), null);
  assert.equal(seasonOn(D(2026, 7, 4)), null);
});
test('settings: off, auto and forced', () => {
  assert.equal(resolveSeason('off', D(2026, 12, 1)), null);
  assert.equal(resolveSeason('auto', D(2026, 12, 1)), 'winter');
  assert.equal(resolveSeason('spring', D(2026, 12, 1)), 'spring');
  assert.equal(resolveSeason('auto', D(2026, 6, 1)), null);
});
test('countdown to Christmas', () => {
  const c = countdownTo(D(2026, 12, 1, 12, 0), 12, 25, 'Christmas');
  assert.equal(c.days, 23);
  assert.equal(c.hours, 12);
  assert.equal(c.minutes, 0);
  assert.ok(!c.done);
  assert.ok(countdownTo(D(2026, 12, 25, 9), 12, 25, 'Christmas').done);
});
test('countdown wraps to next year when the date has passed', () => {
  const c = countdownTo(D(2026, 12, 26), 12, 25, 'Christmas');
  assert.ok(c.days > 350);
});
test('winter countdown: Christmas, then New Year, then none', () => {
  assert.equal(seasonCountdown('winter', D(2026, 12, 10))?.label, 'Christmas');
  assert.equal(seasonCountdown('winter', D(2026, 12, 25))?.done, true);
  assert.equal(seasonCountdown('winter', D(2026, 12, 28))?.label, 'New Year');
  assert.equal(seasonCountdown('winter', D(2027, 1, 1))?.done, true);
  assert.equal(seasonCountdown('winter', D(2027, 1, 3)), null);
  assert.equal(seasonCountdown('spring', D(2026, 4, 1)), null);
});
test('chip text', () => {
  assert.equal(chipText('winter', D(2026, 12, 1, 12)), '❄ 23d 12h to Christmas');
  assert.match(chipText('winter', D(2026, 12, 25)), /Christmas/);
  assert.match(chipText('winter', D(2027, 1, 3)), /Snow Festival/);
  assert.match(chipText('birthday', D(2026, 8, 31)), /birthday/i);
  assert.equal(chipText(null, D(2026, 6, 1)), '');
});
test('day stamp is local and zero-padded', () => assert.equal(dayStamp(D(2026, 3, 5)), '2026-03-05'));
test('particle count scales with the screen and vanishes with reduced motion', () => {
  assert.equal(particleCount(1920, 1080, true), 0);
  assert.equal(particleCount(390, 844, false), 18);
  assert.equal(particleCount(1920, 1080, false), 90);
  assert.ok(particleCount(10, 10, false) >= 12);
});
test('particles fall, wrap and stay finite', () => {
  let p = { x: 50, y: 0, vx: 10, vy: 60, rot: 0 };
  for (let i = 0; i < 2000; i++) { p = stepParticle(p, 0.05, 300, 200); assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y)); assert.ok(p.y <= 212 && p.x >= 0); }
});
