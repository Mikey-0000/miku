// Stage H (part 1): seasonal events, bond/outfits, and leeks for Mini Miku.
import { launch, toDesktop, reporter } from './helpers.mjs';
const { check, done } = reporter();
let code = 0;

// --- winter (auto, by date) ---
{
  const t = await launch();
  const { page, url, problems } = t;
  await page.clock.install({ time: new Date('2026-12-10T12:00:00') });
  await toDesktop(page, url);
  check('snow canvas on 10 Dec', (await page.getAttribute('[data-testid=season-canvas]', 'data-season')) === 'winter');
  check('tray chip shows a countdown', /Christmas|days|\d/.test((await page.textContent('[data-testid=season-chip]')) || ''));
  await page.keyboard.press('Control+k'); await page.keyboard.type('Seasonal events: follow');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Control+k'); await page.keyboard.type('Preview Sakura');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  check('palette preview switches to sakura', (await page.getAttribute('[data-testid=season-canvas]', 'data-season')) === 'spring');
  const ach = await page.evaluate(() => localStorage.getItem('miku-os:ach:v1') || '');
  check('previewing does not earn the sakura flag', !/"sakura":true/.test(ach));
  check('no page errors', problems.length === 0, problems.join(' | '));
  await t.close();
}
// --- birthday, once-a-day greeting ---
{
  const t = await launch();
  const { page, url } = t;
  await page.clock.install({ time: new Date('2026-08-31T12:00:00') });
  await toDesktop(page, url);
  check('birthday canvas on 31 Aug', (await page.getAttribute('[data-testid=season-canvas]', 'data-season')) === 'birthday');
  await page.waitForTimeout(2500);
  check('companion greets', /birthday/i.test((await page.textContent('[data-testid=companion]')) || ''));
  await t.close();
}
// --- no season in July; Off setting hides it ---
{
  const t = await launch();
  const { page, url } = t;
  await page.clock.install({ time: new Date('2026-07-10T12:00:00') });
  await toDesktop(page, url);
  check('no canvas in July', (await page.locator('[data-testid=season-canvas]').count()) === 0);
  await t.close();
}
// --- bond: unlocked crown, equip, shown on sprite ---
{
  const t = await launch({ storage: { 'miku-os:bond:v1': { points: 600, outfit: 'none', seasons: [], today: { day: '', by: {} }, visits: 9, lastVisit: '', leeks: 2, met: '2026-01-01' } } });
  const { page, url } = t;
  await toDesktop(page, url);
  await page.keyboard.press('Control+k'); await page.keyboard.type('Assistant');
  await page.locator('[role=option]', { hasText: /Assistant/ }).first().click();
  await page.waitForSelector('[data-testid=bond]');
  check('level 5 shown', /Lv 5/.test(await page.textContent('[data-testid=bond-level]')));
  check('outfits for other seasons stay locked', await page.isDisabled('[data-outfit-btn=party]'));
  await page.click('[data-outfit-btn=crown]');
  check('crown drawn on the sprite', (await page.locator('[data-outfit=crown]').count()) >= 1);
  const saved = await page.evaluate(() => localStorage.getItem('miku-os:bond:v1'));
  check('outfit persisted', /"outfit":"crown"/.test(saved));
  await t.close();
}
// --- leeks ---
{
  const t = await launch();
  const { page, url } = t;
  await toDesktop(page, url);
  await page.keyboard.press('Control+k'); await page.keyboard.type('Drop a leek');
  await page.keyboard.press('Enter');
  await page.waitForSelector('[data-toy=leek]');
  check('a leek is on the desktop', (await page.locator('[data-toy=leek]').count()) === 1);
  await page.waitForFunction(() => document.querySelector('[data-toy=leek]')?.getAttribute('data-state') === 'rest', null, { timeout: 8000 });
  check('it falls and rests on the taskbar', true);
  const b = await page.locator('[data-toy=leek]').boundingBox();
  await page.mouse.move(b.x + 20, b.y + 30); await page.mouse.down(); await page.mouse.move(300, 300, { steps: 5 });
  check('dragging holds it', (await page.getAttribute('[data-toy=leek]', 'data-state')) === 'held');
  await page.mouse.up();
  await page.waitForFunction(() => document.querySelector('[data-toy=leek]')?.getAttribute('data-state') === 'rest', null, { timeout: 8000 });
  await page.waitForFunction(() => document.querySelectorAll('[data-toy=leek]').length === 0, null, { timeout: 60000 }).catch(() => {});
  check('Mini Miku eventually eats it', (await page.locator('[data-toy=leek]').count()) === 0);
  const bond = await page.evaluate(() => localStorage.getItem('miku-os:bond:v1') || '');
  check('bond counts the leek', /"leeks":1/.test(bond), bond.slice(0, 120));
  await t.close();
}
code = done();
process.exit(code);
