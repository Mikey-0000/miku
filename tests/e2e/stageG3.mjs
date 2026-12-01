// Stage G (part 3): lyrics editor — write, tap-to-sync, nudge, save, show in Player and on the lock screen.
import { launch, toDesktop, reporter } from './helpers.mjs';
const { check, done } = reporter();
const t = await launch();
const { page, url, problems } = t;
await toDesktop(page, url);
await page.keyboard.press('Control+k'); await page.keyboard.type('MIKU Player');
await page.locator('[role=option]', { hasText: 'MIKU Player' }).first().click();
await page.waitForSelector('.win[data-app=player]');
await page.click('[data-track=demo-circuit]'); // plays the track
await page.click('[data-testid=lyrics-tab]');
check('demo lyrics still show first', (await page.locator('.kl').count()) > 3);
await page.click('[data-testid=lyrics-edit]');
await page.waitForSelector('[data-testid=lyrics-editor]');
check('the editor opens with the existing lyrics as text', (await page.inputValue('[data-testid=lyrics-text]')).includes('Teal lines'));
await page.fill('[data-testid=lyrics-text]', 'First line\n\n  Second line  \n[00:09.00]Third line\nFourth');
await page.click('[data-testid=lyrics-begin]');
await page.waitForSelector('[data-testid=lyrics-sync]');
check('blank lines dropped and old timestamps stripped (4 lines)', (await page.locator('.ly-list li').count()) === 4);
check('the first line is highlighted as the next to tap', (await page.getAttribute('.ly-list li[data-line="0"]', 'class')).includes('cur'));
await page.click('[data-testid=sync-restart]');
await page.waitForTimeout(500);
await page.click('[data-testid=sync-tap]');
await page.waitForTimeout(400);
await page.keyboard.press('Space');
check('the TAP button and the Space key both stamp lines', (await page.locator('.ly-list li.done').count()) === 2);
const t0 = await page.textContent('.ly-list li[data-line="0"] .ly-t');
const t1 = await page.textContent('.ly-list li[data-line="1"] .ly-t');
check('stamps follow the song clock and are in order', /^\[00:0\d\.\d\d\]$/.test(t0) && t1 > t0, `${t0} ${t1}`);
await page.keyboard.press('Backspace');
check('Backspace undoes the last stamp', (await page.locator('.ly-list li.done').count()) === 1 && (await page.textContent('.ly-list li[data-line="1"] .ly-t')) === '—');
await page.waitForTimeout(300);
await page.keyboard.press('Space');
await page.waitForTimeout(250); await page.keyboard.press('Space');
await page.waitForTimeout(250); await page.keyboard.press('Space');
check('stamping the last line completes the sync', /All lines stamped/.test(await page.textContent('[data-testid=lyrics-sync]')) && (await page.isDisabled('[data-testid=sync-tap]')));
const before = await page.textContent('.ly-list li[data-line="2"] .ly-t');
await page.click('[aria-label="Line 3 later"]');
await page.click('[aria-label="Line 3 later"]');
const after = await page.textContent('.ly-list li[data-line="2"] .ly-t');
check('±0.1 s nudge moves a single line', after > before, `${before} → ${after}`);
await page.click('[data-testid=sync-save]');
await page.waitForSelector('[data-testid=lyrics] .kara');
check('saving returns to the karaoke view with the new lines', (await page.locator('.kl').count()) === 4 && (await page.textContent('.kara')).includes('Third line'));
const lrc = await page.evaluate(async () => { const db = await new Promise((res) => { const r = indexedDB.open('miku-os', 1); r.onsuccess = () => res(r.result); }); return new Promise((res) => { const q = db.transaction('kv').objectStore('kv').get('lrc:demo-circuit'); q.onsuccess = () => res(q.result); }); });
check('an .lrc is stored on the device with [mm:ss.xx] stamps', /^\[\d\d:\d\d\.\d\d\]First line\n\[\d\d:\d\d\.\d\d\]Second line\n/.test(lrc || ''), String(lrc).slice(0, 60));
check('the Player now labels them as your lyrics', (await page.textContent('.pl-lrc-bar')).includes('Imported'));

// Editing text keeps timing of unchanged lines
await page.click('[data-testid=lyrics-edit]');
await page.fill('[data-testid=lyrics-text]', 'First line\nSecond line\nThird line!\nFourth');
await page.click('[data-testid=lyrics-begin]');
await page.waitForSelector('[data-testid=lyrics-sync]');
check('unchanged lines keep their timing; only the edited one needs re-tapping', (await page.locator('.ly-list li.done').count()) === 3 && (await page.getAttribute('.ly-list li[data-line="2"]', 'class')).includes('cur'));
await page.click('.ly-edit button:has-text("Cancel")');
await page.waitForSelector('[data-testid=lyrics] .kara');
check('Cancel leaves saved lyrics untouched', (await page.textContent('.kara')).includes('Third line') && !(await page.textContent('.kara')).includes('Third line!'));

// Lock screen shows the current line
await page.keyboard.press('Alt+l');
await page.waitForSelector('[data-screen=lock] [data-testid=lock-widgets]');
const pid = await page.evaluate(() => 1);
await page.waitForTimeout(300);
const seen = await page.evaluate(async () => {
  const el = document.querySelector('[data-testid=lock-widgets]');
  const start = Date.now();
  while (Date.now() - start < 8000) { const l = document.querySelector('[data-testid=lw-lyric]'); if (l) return l.textContent; await new Promise((r) => setTimeout(r, 100)); }
  return '';
});
check('the lock screen now-playing card shows the current lyric', /♪ (First line|Second line|Third line|Fourth)/.test(seen), seen);
check('no unexpected console errors', problems.filter((p) => !/favicon|autoplay|Failed to load resource|net::ERR|open-meteo/i.test(p)).length === 0, problems.slice(0, 3).join(' | '));
await t.close();
process.exit(done());
