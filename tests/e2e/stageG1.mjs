// Stage G (part 1): Arcade chart editor — record, tidy, save, share code, import, play.
import { launch, toDesktop, reporter } from './helpers.mjs';
const { check, done } = reporter();
const t = await launch();
const { page, url, problems } = t;
await toDesktop(page, url);
await page.keyboard.press('Alt+,'); await page.keyboard.press('Escape');
await page.keyboard.press('Control+k'); await page.keyboard.type('arcade');
await page.locator('[role=option]', { hasText: 'Arcade' }).first().click();
await page.waitForSelector('.win[data-app=arcade] [data-testid=arcade-start]');
await page.click('[data-track=demo-circuit]');

check('menu lists the Auto chart and the editor button', (await page.locator('[data-chart=auto]').count()) === 1 && (await page.locator('[data-testid=editor-open]').count()) === 1);
await page.click('[data-testid=editor-open]');
await page.waitForSelector('[data-testid=beatmap-editor]');
await page.click('[data-testid=record-start]');
await page.waitForSelector('[data-testid=record-status]');
check('recording starts and shows live status', true);
await page.waitForTimeout(600);
const seq = ['KeyD', 'KeyF', 'KeyJ', 'KeyK', 'KeyD', 'KeyJ', 'KeyF', 'KeyK'];
for (const k of seq) { await page.keyboard.press(k); await page.waitForTimeout(430); }
await page.click('.be-pad[data-lane="1"]'); // touch pad also records
await page.waitForTimeout(100);
const status = await page.textContent('[data-testid=record-status]');
check('keys and lane pads record notes', /Recording… 9 notes/.test(status), status);
await page.click('[data-testid=record-stop]');
await page.waitForSelector('[data-testid=review-count]');
check('review shows the recorded count', /9 notes recorded/.test(await page.textContent('[data-testid=review-count]')));
await page.fill('[data-testid=map-name]', 'My Test | Chart.v1');
await page.selectOption('[data-testid=map-snap]', '2');
check('quantise keeps the notes', /→ 9 after/.test(await page.textContent('[data-testid=review-count]')));
await page.click('[data-testid=map-save]');
await page.waitForSelector('[data-testid=chart-list] [data-chart^=map_]');
check('saved chart appears in the list (name cleaned of separators)', (await page.textContent('[data-testid=chart-list] [data-chart^=map_]')).includes('My Test Chart v1'));
check('…with its note count', (await page.textContent('[data-testid=chart-list] [data-chart^=map_]')).includes('9 notes'));
const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('miku-os:beatmaps:v1')));
check('chart persisted to localStorage', stored.length === 1 && stored[0].notes.length === 9);
const grid = 60 / 120 / 2;
const snapped = stored[0].notes.every((n) => Math.abs(n.t / grid - Math.round(n.t / grid)) < 0.01 || Math.abs(n.t / (60 / (stored[0].bpm) / 2) - Math.round(n.t / (60 / stored[0].bpm / 2))) < 0.01);
check('notes were snapped to the beat grid', snapped);

// Share → delete → import round trip
await page.click('[data-testid=map-share]');
const code = await page.inputValue('[data-testid=map-code]');
check('share produces an MKB1 code', /^MKB1\.[\w-]+\.[0-9a-z]{3}$/.test(code), code.slice(0, 30) + '…' + ` (${code.length} chars)`);
await page.click('.ac-map [aria-label^="Delete"]');
check('chart can be deleted', (await page.locator('[data-chart^=map_]').count()) === 0);
await page.fill('[data-testid=map-import-input]', code.slice(0, -1) + (code.endsWith('a') ? 'b' : 'a'));
await page.click('[data-testid=map-import]');
check('a tampered code is refused', (await page.textContent('[data-testid=map-msg]')).includes('not valid') && (await page.locator('[data-chart^=map_]').count()) === 0);
await page.fill('[data-testid=map-import-input]', code);
await page.click('[data-testid=map-import]');
await page.waitForSelector('[data-chart^=map_]');
const back = await page.evaluate(() => JSON.parse(localStorage.getItem('miku-os:beatmaps:v1'))[0]);
check('importing the code restores the chart', back.notes.length === 9 && back.name === 'My Test Chart v1', back.name);
check('…and selects it', (await page.getAttribute('.ac-map', 'class')).includes('on'));

// Play the custom chart with a bot
await page.click('[data-testid=arcade-start]');
await page.evaluate(() => {
  const codes = ['KeyD', 'KeyF', 'KeyJ', 'KeyK'];
  const loop = () => { const h = window.__mikuArcade; const n = h?.nextNote(); if (n && h.now() >= n.time) { window.dispatchEvent(new KeyboardEvent('keydown', { code: codes[n.lane], key: codes[n.lane], bubbles: true })); window.dispatchEvent(new KeyboardEvent('keyup', { code: codes[n.lane], bubbles: true })); } setTimeout(loop, 2); };
  loop();
});
await page.waitForSelector('[data-testid=arcade-results]', { timeout: 60000 });
const res = (await page.textContent('[data-testid=arcade-results]')).replace(/\s+/g, '');
check('the custom chart plays through exactly its own notes', /Perfect9/i.test(res) || /Perfect.*9/.test(res), res.slice(0, 80));
const board = await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('miku-os:arcade-board:v1') || '{}')));
check('its scores are kept on a separate leaderboard', board.some((k) => k.includes(':c-map_')), board.join(','));
check('no unexpected console errors', problems.filter((p) => !/favicon|autoplay|Failed to load resource|net::ERR|open-meteo/i.test(p)).length === 0, problems.slice(0, 3).join(' | '));
await t.close();
process.exit(done());
