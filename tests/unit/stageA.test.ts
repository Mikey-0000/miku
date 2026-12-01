import test from 'node:test';
import assert from 'node:assert/strict';
import { addNotif, unreadCount, markAllRead, dismissNotif, groupByDay, shouldToast, HISTORY_MAX, type Notif } from '../../src/services/notifLogic';
import { DEFAULT_CUSTOM, encodeTheme, decodeTheme, deriveVars, readableText, contrastRatio, mix } from '../../src/services/themeLogic';
import { rankEntries, scoreEntry } from '../../src/services/palette';

const n = (id: string, ts = Date.now()): Notif => ({ id, title: id, kind: 'info', ts });

test('notifications: newest first, capped, unread tracking and dismissal', () => {
  let h: Notif[] = [];
  for (let i = 0; i < HISTORY_MAX + 5; i++) h = addNotif(h, n('n' + i));
  assert.equal(h.length, HISTORY_MAX);
  assert.equal(h[0].id, 'n' + (HISTORY_MAX + 4));
  assert.equal(unreadCount(h), HISTORY_MAX);
  h = markAllRead(h);
  assert.equal(unreadCount(h), 0);
  assert.equal(dismissNotif(h, h[0].id).length, HISTORY_MAX - 1);
  assert.equal(shouldToast(true), false);
  assert.equal(shouldToast(false), true);
});

test('notifications group into Today and Earlier', () => {
  const now = new Date('2026-12-01T12:00:00').getTime();
  const g = groupByDay([n('a', now - 1000), n('b', now - 3 * 86400000)], now);
  assert.deepEqual(g.map((x) => [x.label, x.items.length]), [['Today', 1], ['Earlier', 1]]);
  assert.equal(groupByDay([], now).length, 0);
});

test('theme codes round-trip and reject tampering', () => {
  const t = { name: 'Neon Leek', accent: '#00ff88', accent2: '#ff00aa', bg: '#101820', text: '#e0ffe8' };
  const code = encodeTheme(t);
  assert.match(code, /^MKT1\.[\w-]+\.\w\w$/);
  assert.deepEqual(decodeTheme(code), t);
  assert.equal(decodeTheme(code.replace('MKT1', 'MKT2')), null);
  assert.equal(decodeTheme(code.slice(0, -1) + (code.endsWith('0') ? '1' : '0')), null);
  assert.equal(decodeTheme('nonsense'), null);
  assert.equal(decodeTheme(encodeTheme({ ...t, name: 'a|b.c' }))?.name, 'a b c');
});

test('theme vars derive from four colours and keep text readable', () => {
  const v = deriveVars(DEFAULT_CUSTOM);
  assert.equal(v['--accent-rgb'], '57, 197, 187');
  assert.ok(v['--glass'].startsWith('rgba(7, 25, 31'));
  assert.ok(contrastRatio(v['--text'], v['--bg']) >= 4.5);
  assert.equal(readableText('#101010', '#000000'), '#ffffff');
  assert.equal(readableText('#ffffff', '#000000'), '#ffffff');
  assert.equal(mix('#000000', '#ffffff', 0.5), '#808080');
  const bad = deriveVars({ ...DEFAULT_CUSTOM, text: '#0a2a30' });
  assert.ok(contrastRatio(bad['--text'], bad['--bg']) >= 4.5, 'illegible text is corrected');
});

test('palette ranking prefers exact, prefix, word-prefix, then fuzzy', () => {
  const es = [
    { label: 'Settings', keywords: 'preferences options' },
    { label: 'System Monitor', keywords: 'stats' },
    { label: 'Set theme: Snow Miku' },
    { label: 'Notepad' },
  ];
  assert.equal(rankEntries('settings', es)[0].label, 'Settings');
  assert.equal(rankEntries('set', es)[0].label, 'Settings');
  assert.ok(rankEntries('mon', es).some((e) => e.label === 'System Monitor'), 'word prefix');
  assert.equal(rankEntries('prefs', es).length, 0);
  assert.equal(rankEntries('pref', es)[0].label, 'Settings', 'keywords match');
  assert.ok(rankEntries('ntpd', es).some((e) => e.label === 'Notepad'), 'subsequence');
  assert.equal(rankEntries('zzz', es).length, 0);
  assert.equal(rankEntries('', es).length, 4, 'empty query lists everything');
  assert.equal(scoreEntry('Ｓettings', { label: 'settings' }) >= 0, true);
});
