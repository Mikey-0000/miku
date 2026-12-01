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

import { parseWeather, describeWeather, fmtTemp, isFresh, weatherUrl, upNext, coarse } from '../../src/services/weatherLogic';

test('weather: parse Open-Meteo, reject junk, coarse location', () => {
  const w = parseWeather({ current: { temperature_2m: 3.6, weather_code: 71, is_day: 0 } }, 1000);
  assert.deepEqual([w?.label, w?.icon, w?.isDay, fmtTemp(w!.tempC), fmtTemp(w!.tempC, true)], ['Snow', '❄', false, '4°C', '38°F']);
  assert.equal(parseWeather({}), null);
  assert.equal(parseWeather({ current: { temperature_2m: 'x', weather_code: 1 } }), null);
  assert.equal(parseWeather({ current: { temperature_2m: null, weather_code: 1 } }), null);
  assert.equal(describeWeather(0, true).icon, '☀');
  assert.equal(describeWeather(0, false).icon, '☾');
  assert.equal(describeWeather(123, true).label, 'Unknown');
  assert.equal(coarse(51.50735), 51.5);
  assert.match(weatherUrl(51.50735, -0.12776), /latitude=51\.5&longitude=-0\.1&/);
  assert.equal(isFresh(w, 1000 + 60_000), true);
  assert.equal(isFresh(w, 1000 + 31 * 60_000), false);
  assert.equal(isFresh(null), false);
});

test('up next wraps and needs two tracks', () => {
  assert.equal(upNext(['a', 'b', 'c'], 'a'), 'b');
  assert.equal(upNext(['a', 'b', 'c'], 'c'), 'a');
  assert.equal(upNext(['a'], 'a'), null);
  assert.equal(upNext(['a', 'b'], 'zzz'), 'a', 'unknown current starts from the top');
});

import { phaseAt, resolvePhase, msUntilNextPhase, photosFor, PHASES, PHASE_INFO } from '../../src/services/dayNight';
import { MIKU_PHOTOS } from '../../src/services/art';

test('day/night phases follow the hour', () => {
  const at = (h: number, m = 0) => new Date(2026, 11, 1, h, m);
  assert.deepEqual([0, 4, 5, 8, 9, 16, 17, 20, 21, 23].map((h) => phaseAt(at(h))), ['night', 'night', 'dawn', 'dawn', 'day', 'day', 'dusk', 'dusk', 'night', 'night']);
  assert.equal(resolvePhase('auto', at(12)), 'day');
  assert.equal(resolvePhase('dusk', at(12)), 'dusk');
});

test('time until the next phase boundary is exact and always positive', () => {
  assert.equal(msUntilNextPhase(new Date(2026, 11, 1, 8, 30)), 30 * 60_000);
  assert.equal(msUntilNextPhase(new Date(2026, 11, 1, 9, 0, 0)), 8 * 3_600_000, 'on the boundary → the next one');
  assert.equal(msUntilNextPhase(new Date(2026, 11, 1, 22, 0)), 7 * 3_600_000, 'wraps past midnight to 05:00');
  assert.equal(msUntilNextPhase(new Date(2026, 11, 1, 3, 15)), (1 * 60 + 45) * 60_000);
});

test('every phase has art, and night prefers the snowy picture', () => {
  for (const p of PHASES) assert.ok(photosFor(p, MIKU_PHOTOS).length >= 1, p);
  assert.ok(photosFor('night', MIKU_PHOTOS).some((x) => x.id === 'miku-08'));
  assert.equal(photosFor('night', [{ tags: ['zzz'] }]).length, 1, 'falls back to everything');
  assert.equal(PHASE_INFO.night.fx, 'snow');
});
