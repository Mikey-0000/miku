// Stage K1: sleep timer, playlist rename/reorder, beatmap packs.
import { launch, toDesktop, reporter } from './helpers.mjs';
const { check, done } = reporter();
const open = async (page, title) => { await page.keyboard.press('Control+k'); await page.keyboard.type(title); await page.locator('[role=option]', { hasText: title }).first().click(); };
{
  const t = await launch();
  const { page, url, problems } = t;
  await page.clock.install({ time: new Date('2026-12-02T10:00:00') });
  await toDesktop(page, url);
  await open(page, 'MIKU Player');
  await page.waitForSelector('[data-testid=sleep-select]');
  await page.click('[data-testid=play]');
  await page.waitForTimeout(300);
  await page.selectOption('[data-testid=sleep-select]', '15');
  check('label shows a countdown', /Stops in 1[45]:\d\d/.test(await page.textContent('[data-testid=sleep-label]')));
  await page.clock.fastForward(15 * 60_000 + 2000); await page.clock.runFor(2500);
  check('timer stopped the music', (await page.getAttribute('[data-testid=play]', 'aria-label')) === 'Play');
  check('and switched itself off', (await page.locator('[data-testid=sleep-label]').count()) === 0);
  await page.selectOption('[data-testid=sleep-select]', 'track');
  check('end-of-track mode label', /after this track/.test(await page.textContent('[data-testid=sleep-label]')));
  await page.selectOption('[data-testid=sleep-select]', 'off');
  check('can be cancelled', (await page.locator('[data-testid=sleep-label]').count()) === 0);
  // playlists
  await page.evaluate(() => { window.prompt = (m) => (m.startsWith('Rename') ? 'Chill mix' : 'Mix'); });
  await page.click('.pl-tabs button:has-text("Playlists")');
  await page.click('.pl-pls button:has-text("New")');
  await page.click('.pl-tabs button:has-text("Library")');
  const rows = page.locator('[data-track]');
  for (let i = 0; i < 2; i++) { await rows.nth(i).click({ button: 'right' }); await page.locator('[role=menuitem]', { hasText: 'Mix' }).first().click(); }
  await page.click('.pl-tabs button:has-text("Playlists")');
  const first = await page.locator('[data-track]').first().getAttribute('data-track');
  await page.locator('[data-track]').first().click({ button: 'right' });
  await page.locator('[role=menuitem]', { hasText: 'Move down' }).click();
  check('Move down reorders the playlist', (await page.locator('[data-track]').nth(1).getAttribute('data-track')) === first);
  await page.click('[data-testid=pl-rename]');
  check('rename works', /Chill mix/.test(await page.textContent('.pl-pls')));
  check('no page errors', problems.length === 0, problems.join(' | '));
  await t.close();
}
// ---------- beatmap packs ----------
{
  const maps = [
    { id: 'm1', name: 'Alpha', bpm: 120, dur: 60, notes: [{ t: 1, l: 0 }, { t: 2, l: 2 }] },
    { id: 'm2', name: 'Beta', bpm: 100, dur: 60, notes: [{ t: 1.5, l: 1 }] },
  ];
  const a = await launch({ storage: { 'miku-os:beatmaps:v1': maps } });
  await toDesktop(a.page, a.url);
  await open(a.page, 'Arcade');
  await a.page.waitForSelector('[data-testid=pack-share]');
  await a.page.click('[data-testid=pack-share]');
  const code = await a.page.inputValue('[data-testid=map-code]');
  check('pack code is MKP1', code.startsWith('MKP1.'), code.slice(0, 12));
  await a.close();
  const b = await launch();
  await toDesktop(b.page, b.url);
  await open(b.page, 'Arcade');
  await b.page.waitForSelector('[data-testid=map-import-input]');
  await b.page.fill('[data-testid=map-import-input]', code + 'x');
  await b.page.click('[data-testid=map-import]');
  check('tampered pack is refused', /not valid/.test(await b.page.textContent('[data-testid=map-msg]')));
  await b.page.fill('[data-testid=map-import-input]', code);
  await b.page.click('[data-testid=map-import]');
  check('pack imports both charts', /Imported 2 charts/.test(await b.page.textContent('[data-testid=map-msg]')));
  check('both appear in the chart list', (await b.page.locator('[data-testid=chart-list] [data-chart]:not([data-chart=auto])').count()) === 2);
  await b.page.reload(); await toDesktop(b.page, b.url); await open(b.page, 'Arcade');
  await b.page.waitForSelector('[data-testid=chart-list]');
  check('they survive a reload', (await b.page.locator('[data-testid=chart-list] [data-chart]:not([data-chart=auto])').count()) === 2);
  await b.close();
}
process.exit(done());
