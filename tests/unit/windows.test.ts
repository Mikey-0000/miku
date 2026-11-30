import test from 'node:test';
import assert from 'node:assert/strict';
import * as W from '../../src/store/windowLogic';

const vp = { w: 1280, h: 800, taskbar: 44 };
const spec = (appId: string, extra: Partial<W.OpenSpec> = {}): W.OpenSpec => ({ appId, title: appId, w: 600, h: 400, ...extra });

test('opening windows focuses the newest and stacks z-order', () => {
  let s = W.emptyState();
  const a = W.openWindow(s, spec('a'), vp);
  const b = W.openWindow(a.state, spec('b'), vp);
  assert.equal(b.state.activeId, b.id);
  const za = b.state.windows.find((w) => w.id === a.id)!.z;
  const zb = b.state.windows.find((w) => w.id === b.id)!.z;
  assert.ok(zb > za);
  s = W.focusWindow(b.state, a.id);
  assert.equal(s.activeId, a.id);
  assert.ok(s.windows.find((w) => w.id === a.id)!.z > zb);
});

test('single-instance apps are focused instead of duplicated', () => {
  const a = W.openWindow(W.emptyState(), spec('player', { single: true }), vp);
  const b = W.openWindow(a.state, spec('player', { single: true }), vp);
  assert.equal(b.state.windows.length, 1);
  assert.equal(b.id, a.id);
});

test('minimise / restore / taskbar toggle', () => {
  const a = W.openWindow(W.emptyState(), spec('a'), vp);
  let s = W.minimizeWindow(a.state, a.id);
  assert.equal(s.windows[0].minimized, true);
  assert.equal(s.activeId, null);
  s = W.toggleFromTaskbar(s, a.id);
  assert.equal(s.windows[0].minimized, false);
  assert.equal(s.activeId, a.id);
  s = W.toggleFromTaskbar(s, a.id); // active → minimise
  assert.equal(s.windows[0].minimized, true);
});

test('closing the active window focuses the top remaining window', () => {
  let s = W.emptyState();
  const a = W.openWindow(s, spec('a'), vp);
  const b = W.openWindow(a.state, spec('b'), vp);
  const c = W.openWindow(b.state, spec('c'), vp);
  s = W.closeWindow(c.state, c.id);
  assert.equal(s.activeId, b.id);
});

test('maximise stores and restores the previous rect', () => {
  const a = W.openWindow(W.emptyState(), spec('a'), vp);
  const before = { ...a.state.windows[0] };
  let s = W.toggleMaximize(a.state, a.id, vp);
  assert.deepEqual([s.windows[0].x, s.windows[0].y, s.windows[0].w, s.windows[0].h], [0, 0, 1280, 756]);
  s = W.toggleMaximize(s, a.id, vp);
  assert.deepEqual([s.windows[0].x, s.windows[0].y, s.windows[0].w, s.windows[0].h], [before.x, before.y, before.w, before.h]);
});

test('move keeps the title bar reachable; resize enforces minimum size', () => {
  const a = W.openWindow(W.emptyState(), spec('a'), vp);
  let s = W.moveWindow(a.state, a.id, -5000, 5000, vp);
  const w = s.windows[0];
  assert.ok(w.x > -w.w);
  assert.ok(w.y <= vp.h - vp.taskbar - W.TITLEBAR_H);
  s = W.resizeWindow(s, a.id, { x: 10, y: 10, w: 50, h: 50 }, vp);
  assert.equal(s.windows[0].w, W.MIN_W);
  assert.equal(s.windows[0].h, W.MIN_H);
});

test('cycle walks through windows and wraps', () => {
  let s = W.emptyState();
  const ids: string[] = [];
  for (const n of ['a', 'b', 'c']) {
    const r = W.openWindow(s, spec(n), vp);
    s = r.state;
    ids.push(r.id);
  }
  s = W.focusWindow(s, ids[0]);
  assert.equal(W.cycleTarget(s, 1), ids[1]);
  assert.equal(W.cycleTarget(s, -1), ids[2]);
});

test('fitToViewport re-clamps windows after the screen shrinks', () => {
  const a = W.openWindow(W.emptyState(), spec('a', { w: 1000, h: 700 }), vp);
  const s = W.fitToViewport(a.state, { w: 600, h: 500, taskbar: 44 });
  assert.ok(s.windows[0].w <= 600);
  assert.ok(s.windows[0].h <= 456);
});

test('minimiseAll hides everything', () => {
  let s = W.openWindow(W.emptyState(), spec('a'), vp).state;
  s = W.openWindow(s, spec('b'), vp).state;
  s = W.minimizeAll(s);
  assert.ok(s.windows.every((w) => w.minimized));
  assert.equal(s.activeId, null);
});

// ── snapping & virtual desktops ──
test('snap zones: edges halve, corners quarter, top maximises', () => {
  assert.equal(W.snapZoneAt(2, 300, vp), 'left');
  assert.equal(W.snapZoneAt(1278, 300, vp), 'right');
  assert.equal(W.snapZoneAt(600, 2, vp), 'max');
  assert.equal(W.snapZoneAt(2, 2, vp), 'tl');
  assert.equal(W.snapZoneAt(1278, 2, vp), 'tr');
  assert.equal(W.snapZoneAt(2, 750, vp), 'bl');
  assert.equal(W.snapZoneAt(640, 400, vp), null);
  assert.deepEqual(W.snapRect('left', vp), { x: 0, y: 0, w: 640, h: 756 });
  assert.deepEqual(W.snapRect('br', vp), { x: 640, y: 378, w: 640, h: 378 });
});

test('snap stores the original rect and unsnap restores size under the pointer', () => {
  const a = W.openWindow(W.emptyState(), spec('a'), vp);
  const orig = a.state.windows[0];
  let s = W.snapWindow(a.state, a.id, 'left', vp);
  assert.equal(s.windows[0].snapped, true);
  assert.equal(s.windows[0].w, 640);
  s = W.snapWindow(s, a.id, 'right', vp); // re-snapping keeps the *original* restore rect
  assert.deepEqual(s.windows[0].restore, { x: orig.x, y: orig.y, w: orig.w, h: orig.h });
  s = W.unsnapWindow(s, a.id, 900, 10, vp);
  assert.equal(s.windows[0].w, orig.w);
  assert.equal(s.windows[0].snapped, false);
  assert.ok(s.windows[0].x < 900 && s.windows[0].x + s.windows[0].w > 900);
});

test('maximise toggle also un-snaps', () => {
  const a = W.openWindow(W.emptyState(), spec('a'), vp);
  let s = W.snapWindow(a.state, a.id, 'tl', vp);
  s = W.toggleMaximize(s, a.id, vp);
  assert.equal(s.windows[0].snapped, false);
  assert.equal(s.windows[0].w, a.state.windows[0].w);
});

test('windows belong to the desktop they were opened on; switching changes focus', () => {
  const a = W.openWindow(W.emptyState(), spec('a'), vp);
  let s = W.switchDesk(a.state, 1);
  assert.equal(s.desk, 1);
  assert.equal(s.activeId, null);
  const b = W.openWindow(s, spec('b'), vp);
  assert.equal(b.state.windows.find((w) => w.id === b.id)!.desk, 1);
  s = W.switchDesk(b.state, 0);
  assert.equal(s.activeId, a.id);
  assert.equal(W.cycleTarget(s, 1), a.id); // cycling ignores other desktops
});

test('single-instance windows on another desktop are pulled to the current one', () => {
  const a = W.openWindow(W.emptyState(), spec('player', { single: true }), vp);
  const s = W.switchDesk(a.state, 2);
  const b = W.openWindow(s, spec('player', { single: true }), vp);
  assert.equal(b.id, a.id);
  assert.equal(b.state.windows[0].desk, 2);
  assert.equal(b.state.windows.length, 1);
});

test('moveToDesk, closing and minimise-all respect desktops', () => {
  let s = W.openWindow(W.emptyState(), spec('a'), vp).state;
  const b = W.openWindow(s, spec('b'), vp);
  s = W.moveToDesk(b.state, b.id, 3);
  assert.equal(s.windows.find((w) => w.id === b.id)!.desk, 3);
  assert.notEqual(s.activeId, b.id);
  s = W.switchDesk(s, 3);
  s = W.minimizeAll(s);
  assert.equal(s.windows.find((w) => w.desk === 0)!.minimized, false);
  assert.equal(s.windows.find((w) => w.desk === 3)!.minimized, true);
  assert.equal(W.moveToDesk(s, b.id, 99).windows.find((w) => w.id === b.id)!.desk, W.DESK_COUNT - 1);
});
