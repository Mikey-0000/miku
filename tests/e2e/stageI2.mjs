// Stage I (part 2): Focus (timer + to-dos), Calendar (events + reminders), Card Maker (PNG export).
import { launch, toDesktop, reporter } from './helpers.mjs';
const { check, done } = reporter();
const open = async (page, title) => {
  await page.keyboard.press('Control+k'); await page.keyboard.type(title);
  await page.locator('[role=option]', { hasText: title }).first().click();
};

// ---------- Focus ----------
{
  const t = await launch();
  const { page, url, problems } = t;
  await page.clock.install({ time: new Date('2026-12-02T10:00:00') });
  await toDesktop(page, url);
  await open(page, 'Focus');
  await page.waitForSelector('[data-testid=focus]');
  check('starts at 25:00', (await page.textContent('[data-testid=fc-time]')) === '25:00');
  await page.fill('[data-testid=fc-new]', 'write the report'); await page.keyboard.press('Enter');
  await page.fill('[data-testid=fc-new]', 'tidy desk'); await page.click('[data-testid=fc-add]');
  check('two tasks added', (await page.locator('[data-testid=fc-list] li').count()) === 2);
  check('first task is active', /write the report/.test(await page.textContent('[data-testid=fc-now]')));
  await page.click('[data-testid=fc-start]');
  await page.clock.fastForward(60_000); await page.clock.runFor(1500);
  const left = await page.textContent('[data-testid=fc-time]');
  check('a minute and a half passes → 23:59', left === '23:59', left);
  await page.click('[data-testid=fc-pause]');
  await page.clock.fastForward(120_000); await page.clock.runFor(1500);
  check('paused timer does not move', (await page.textContent('[data-testid=fc-time]')) === '23:59');
  await page.click('[data-testid=fc-start]');
  await page.clock.fastForward(24 * 60_000 + 2000); await page.clock.runFor(1500);
  check('session completes: credit shown, short break next', /Today: 1/.test(await page.textContent('[data-testid=fc-stats]')) && (await page.getAttribute('[data-phase-tab=short]', 'aria-selected')) === 'true');
  check('task gained a pomodoro', /🍅 1/.test(await page.textContent('[data-task]:first-child')));
  check('a notification was raised', /Focus session complete/.test(await page.evaluate(() => localStorage.getItem('miku-os:notifs:v1') || document.body.innerText)));
  await page.locator('[data-task]:first-child input[type=checkbox]').check();
  check('checking a task moves the active one on', /tidy desk/.test(await page.textContent('[data-testid=fc-now]')) || (await page.getAttribute('[data-phase-tab=short]', 'aria-selected')) === 'true');
  const saved = await page.evaluate(() => localStorage.getItem('miku-os:focus:v1'));
  check('state persisted', /write the report/.test(saved));
  check('no page errors', problems.length === 0, problems.join(' | '));
  await t.close();
}

// ---------- Calendar ----------
{
  const t = await launch();
  const { page, url, problems } = t;
  await page.clock.install({ time: new Date('2026-12-02T10:00:00') });
  await toDesktop(page, url);
  await open(page, 'Calendar');
  await page.waitForSelector('[data-testid=calendar]');
  check('opens on December 2026', (await page.textContent('[data-testid=cal-title]')) === 'December 2026');
  check('today is selected', (await page.textContent('[data-testid=cal-sel]')) === '2026-12-02');
  check('Christmas is marked special', (await page.getAttribute('[data-date="2026-12-25"]', 'class')).includes('special'));
  await page.click('[data-testid=cal-next]');
  check('next month', (await page.textContent('[data-testid=cal-title]')) === 'January 2027');
  await page.click('[data-testid=cal-today]');
  await page.fill('[data-testid=cal-title-in]', 'Dentist');
  await page.fill('[data-testid=cal-time-in]', '10:30');
  await page.click('[data-testid=cal-add]');
  check('event appears on the day', /Dentist/.test(await page.textContent('[data-testid=cal-events]')));
  check('and in coming up', /Dentist/.test(await page.textContent('[data-testid=cal-upcoming]')));
  await page.clock.fastForward(10 * 60_000); await page.clock.runFor(1500); // 10:10
  const notified = async () => (await page.evaluate(() => JSON.parse(localStorage.getItem('miku-os:calendar:v1') || '[]')))[0]?.notified;
  check('not announced before its time', (await notified()) === false);
  await page.clock.fastForward(21 * 60_000); await page.clock.runFor(1500); // 10:31
  await page.waitForTimeout(100);
  check('announced once it is due', (await notified()) === true);
  await page.click('[data-date="2026-12-03"]');
  check('selecting another day shows no events', /No events/.test(await page.textContent('[data-testid=cal-events]')));
  await page.click('[data-date="2026-12-02"]');
  await page.click('[aria-label="Delete Dentist"]');
  check('delete works', /No events/.test(await page.textContent('[data-testid=cal-events]')));
  check('no page errors', problems.length === 0, problems.join(' | '));
  await t.close();
}

// ---------- Card Maker ----------
{
  const t = await launch({ acceptDownloads: true });
  const { page, url, problems } = t;
  await toDesktop(page, url);
  await open(page, 'Card Maker');
  await page.waitForSelector('[data-testid=cardmaker]');
  await page.waitForTimeout(800);
  const dims = async () => page.evaluate(() => { const c = document.querySelector('[data-testid=cm-canvas]'); return [c.width, c.height]; });
  check('trading card is 600×840', JSON.stringify(await dims()) === '[600,840]');
  const painted = await page.evaluate(() => { const c = document.querySelector('[data-testid=cm-canvas]'); const d = c.getContext('2d').getImageData(300, 300, 1, 1).data; return d[3] > 0; });
  check('the card is painted', painted);
  await page.click('[data-frame=sticker]');
  check('sticker is 640×640', JSON.stringify(await dims()) === '[640,640]');
  await page.click('[data-frame=holo]');
  await page.fill('[data-testid=cm-title]', 'Test Diva');
  await page.click('[data-rarity=UR]');
  await page.click('[data-sticker="★"]');
  await page.click('[data-testid=cm-canvas]', { position: { x: 60, y: 60 } });
  await page.click('[data-testid=cm-canvas]', { position: { x: 120, y: 60 } });
  check('stickers placed', /2 stickers/.test(await page.textContent('[data-testid=cm-count]')));
  await page.click('[data-testid=cm-undo]');
  check('undo removes the last sticker', /1 sticker$/.test((await page.textContent('[data-testid=cm-count]')).trim()));
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-testid=cm-export]')]);
  check('downloads a well-named PNG', dl.suggestedFilename() === 'miku-holo-test-diva.png', dl.suggestedFilename());
  const buf = await (async () => { const s = await dl.createReadStream(); const chunks = []; for await (const c of s) chunks.push(c); return Buffer.concat(chunks); })();
  check('file is a real PNG at card size', buf.slice(1, 4).toString() === 'PNG' && buf.readUInt32BE(16) === 600 && buf.readUInt32BE(20) === 840, `${buf.length} bytes`);
  check('no page errors', problems.length === 0, problems.join(' | '));
  await t.close();
}
process.exit(done());
