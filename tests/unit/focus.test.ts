import test from 'node:test';
import assert from 'node:assert/strict';
import { addTask, clearDone, fmt, finish, newFocus, pause, remaining, removeTask, sanitizeFocus, setCfg, setActive, skip, start, tick, toggleTask } from '../../src/services/focusLogic';

test('timer runs, pauses, resumes without drift', () => {
  let s = newFocus();
  assert.equal(remaining(s, 0), 25 * 60_000);
  s = start(s, 1000);
  assert.equal(remaining(s, 61_000), 24 * 60_000);
  s = pause(s, 61_000);
  assert.equal(s.endsAt, null);
  assert.equal(remaining(s, 999_999), 24 * 60_000);
  s = start(s, 100_000);
  assert.equal(s.endsAt, 100_000 + 24 * 60_000);
  assert.equal(start(s, 5), s); // already running
});
test('fmt rounds up so 00:00 only shows at zero', () => {
  assert.equal(fmt(1), '00:01');
  assert.equal(fmt(25 * 60_000), '25:00');
  assert.equal(fmt(0), '00:00');
});
test('finishing a focus session credits the task and chooses the break', () => {
  let s = addTask(newFocus(), 'write tests', 'a');
  s = start(s, 0);
  assert.equal(tick(s, 1000, 'd').finished, null);
  const r = tick(s, 25 * 60_000, '2026-12-02');
  assert.equal(r.finished, 'focus');
  assert.ok(r.credited);
  assert.equal(r.state.phase, 'short');
  assert.equal(r.state.tasks[0].pomos, 1);
  assert.equal(r.state.today.count, 1);
  assert.equal(r.state.endsAt, null);
});
test('long break after every 4th session, then the set restarts', () => {
  let s = newFocus();
  const phases: string[] = [];
  for (let i = 0; i < 5; i++) {
    s = finish({ ...s, phase: 'focus' }, 'd', true).state;
    phases.push(s.phase);
  }
  assert.deepEqual(phases, ['short', 'short', 'short', 'long', 'short']);
  assert.equal(s.total, 5);
  assert.equal(finish({ ...s, phase: 'long' }, 'd', true).state.phase, 'focus');
});
test('skip gives no credit; today resets on a new day', () => {
  const s = newFocus();
  const k = skip(s, 'd');
  assert.equal(k.total, 0);
  assert.equal(k.phase, 'short');
  let t = finish(s, 'mon', true).state;
  t = finish({ ...t, phase: 'focus' }, 'tue', true).state;
  assert.equal(t.today.count, 1);
});
test('tasks: add, activate, toggle, remove, limits', () => {
  let s = newFocus();
  s = addTask(s, '  one  ', 'a');
  s = addTask(s, 'two', 'b');
  assert.equal(addTask(s, '   ', 'c'), s);
  assert.equal(s.activeId, 'a');
  s = toggleTask(s, 'a');
  assert.equal(s.activeId, 'b');
  assert.equal(setActive(s, 'a'), s); // done tasks cannot be active
  s = removeTask(s, 'b');
  assert.equal(s.activeId, null);
  assert.equal(clearDone(s).tasks.length, 0);
});
test('config is clamped', () => {
  const s = setCfg(newFocus(), { focus: 9999, short: 0, every: 1 });
  assert.deepEqual([s.cfg.focus, s.cfg.short, s.cfg.every], [120, 1, 2]);
});
test('sanitize survives junk', () => {
  assert.equal(sanitizeFocus(null).tasks.length, 0);
  const s = sanitizeFocus({ tasks: [{ id: 'x', text: 'ok', done: 1, pomos: -4 }, 7], activeId: 'nope', phase: 'bogus', endsAt: 'x', cfg: { focus: 30 } });
  assert.equal(s.tasks.length, 1);
  assert.equal(s.tasks[0].pomos, 0);
  assert.equal(s.activeId, null);
  assert.equal(s.phase, 'focus');
  assert.equal(s.cfg.focus, 30);
});
