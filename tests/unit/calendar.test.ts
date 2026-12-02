import test from 'node:test';
import assert from 'node:assert/strict';
import { addEvent, dateKey, dueEvents, eventsOn, markNotified, monthGrid, nextUp, prune, removeEvent, sanitizeEvents, shiftMonth, specialOn, validDate, validTime } from '../../src/services/calendarLogic';

test('month grid is 42 cells starting on Sunday', () => {
  const g = monthGrid(2026, 11); // Dec 2026; 1 Dec is a Tuesday
  assert.equal(g.length, 42);
  assert.equal(g[0].date, '2026-11-29');
  assert.equal(g[2].date, '2026-12-01');
  assert.ok(!g[0].inMonth && g[2].inMonth);
  assert.equal(g.filter((c) => c.inMonth).length, 31);
});
test('leap day and month shifting', () => {
  assert.ok(monthGrid(2028, 1).some((c) => c.date === '2028-02-29' && c.inMonth));
  assert.deepEqual(shiftMonth(2026, 11, 1), { year: 2027, month: 0 });
  assert.deepEqual(shiftMonth(2026, 0, -1), { year: 2025, month: 11 });
});
test('validation', () => {
  assert.ok(validDate('2028-02-29'));
  assert.ok(!validDate('2027-02-29'));
  assert.ok(!validDate('2026-13-01'));
  assert.ok(validTime('') && validTime('23:59'));
  assert.ok(!validTime('24:00') && !validTime('9:00'));
});
test('special days', () => {
  assert.match(specialOn('2030-03-09')!, /Miku Day/);
  assert.equal(specialOn('2026-07-01'), null);
});
test('add, sort and remove events', () => {
  let l = addEvent([], 'late', '2026-12-02', '18:00', 'b');
  l = addEvent(l, 'early', '2026-12-02', '09:00', 'a');
  l = addEvent(l, 'allday', '2026-12-02', '', 'c');
  assert.deepEqual(eventsOn(l, '2026-12-02').map((e) => e.id), ['c', 'a', 'b']);
  assert.equal(addEvent(l, '', '2026-12-02', '', 'd'), l);
  assert.equal(addEvent(l, 'x', 'nope', '', 'd'), l);
  assert.equal(removeEvent(l, 'a').length, 2);
});
test('due events respect time and are announced once', () => {
  let l = addEvent([], 'meeting', '2026-12-02', '10:30', 'm');
  l = addEvent(l, 'allday', '2026-12-02', '', 'd');
  l = addEvent(l, 'tomorrow', '2026-12-03', '08:00', 't');
  const at = (h: number, m: number) => new Date(2026, 11, 2, h, m);
  assert.deepEqual(dueEvents(l, at(10, 29)).map((e) => e.id), ['d']);
  assert.deepEqual(dueEvents(l, at(10, 30)).map((e) => e.id).sort(), ['d', 'm']);
  l = markNotified(l, ['d', 'm']);
  assert.equal(dueEvents(l, at(23, 0)).length, 0);
  assert.deepEqual(dueEvents(l, new Date(2026, 11, 3, 8, 0)).map((e) => e.id), ['t']);
});
test('prune and nextUp', () => {
  const now = new Date(2026, 11, 2);
  const l = [{ id: 'o', title: 'old', date: '2026-01-01', time: '', notified: true }, { id: 'n', title: 'new', date: '2026-12-05', time: '', notified: false }, { id: 'p', title: 'past', date: '2026-12-01', time: '', notified: true }];
  assert.deepEqual(prune(l, now).map((e) => e.id), ['n', 'p']);
  assert.deepEqual(nextUp(l, now).map((e) => e.id), ['n']);
  assert.equal(dateKey(now), '2026-12-02');
});
test('sanitize', () => {
  assert.deepEqual(sanitizeEvents('x'), []);
  const s = sanitizeEvents([{ id: 'a', title: 't', date: '2026-02-30' }, { id: 'b', title: 't', date: '2026-02-20', time: 'zz' }, null]);
  assert.equal(s.length, 1);
  assert.equal(s[0].time, '');
});
