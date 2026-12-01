import test from 'node:test';
import assert from 'node:assert/strict';
import { applyPack, isPack, JINGLES, PACKS, patternLength, type Tone } from '../../src/services/soundPacks';

const base: Tone[] = [{ f: 520, t: 0, d: 0.07, type: 'triangle', v: 0.1 }, { f: 780, t: 0.05, d: 0.3, type: 'triangle', v: 0.1 }];

test('classic is an untouched copy', () => {
  const c = applyPack('classic', base);
  assert.deepEqual(c, base);
  assert.notEqual(c[0], base[0]);
});
test('every pack changes the character and stays within safe limits', () => {
  for (const p of PACKS.filter((x) => x.id !== 'classic')) {
    const out = applyPack(p.id, base);
    assert.notDeepEqual(out, base, p.id);
    for (const t of out) {
      assert.ok(t.f > 20 && t.f < 12000, `${p.id} freq ${t.f}`);
      assert.ok(t.d > 0 && t.t >= 0, `${p.id} timing`);
      assert.ok((t.v ?? 0) > 0 && (t.v ?? 0) <= 0.15, `${p.id} volume ${t.v}`);
    }
    assert.ok(patternLength(out) < 2.5, `${p.id} stays short`);
  }
});
test('packs are deterministic (same input → same sound)', () => {
  for (const p of PACKS) assert.deepEqual(applyPack(p.id, base), applyPack(p.id, base));
});
test('chiptune uses square waves, sakura uses sines, glitch adds bursts', () => {
  assert.ok(applyPack('chiptune', base).every((t) => t.type === 'square'));
  assert.ok(applyPack('sakura', base).every((t) => t.type === 'sine'));
  assert.ok(applyPack('glitch', base).length > base.length);
});
test('each pack has a boot jingle of sensible length', () => {
  for (const p of PACKS) {
    const j = JINGLES[p.id];
    assert.ok(j.length >= 4);
    const len = patternLength(j);
    assert.ok(len > 0.5 && len < 3, `${p.id} ${len}`);
  }
});
test('isPack guards unknown ids', () => { assert.ok(isPack('glitch')); assert.ok(!isPack('nope')); assert.ok(!isPack(undefined)); });
