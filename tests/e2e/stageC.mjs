// Stage C: Day/Night wallpaper and the pose-reactive Mini Miku.
import { launch, toDesktop, reporter } from './helpers.mjs';
const { check, done } = reporter();

// ── Day/Night wallpaper follows the clock
for (const [time, expected, art] of [['2026-12-01T06:10:00', 'dawn', null], ['2026-12-01T13:00:00', 'day', null], ['2026-12-01T18:30:00', 'dusk', null], ['2026-12-01T23:30:00', 'night', 'miku-08']]) {
  const t = await launch({ storage: { 'miku-os:v1': { settings: { wallpaper: 'daynight' } } } });
  await t.page.clock.install({ time: new Date(time) });
  await toDesktop(t.page, t.url);
  const phase = await t.page.getAttribute('[data-testid=daynight]', 'data-phase');
  const srcs = await t.page.locator('[data-testid=daynight] img.pw-main').evaluateAll((els) => els.map((e) => e.getAttribute('src')));
  check(`${time.slice(11, 16)} → ${expected} scene`, phase === expected, `${phase}, ${srcs.length} images`);
  if (art) check('snowy night uses the Snow Night illustration', srcs.some((s) => s.includes(art)), srcs.join(','));
  check(`${expected}: ambient layer present`, (await t.page.locator('[data-testid=daynight] canvas.dn-fx').count()) === 1);
  await t.close();
}
{
  const t = await launch({ storage: { 'miku-os:v1': { settings: { wallpaper: 'daynight', dayPhase: 'night' } } } });
  const { page, url, problems } = t;
  await page.clock.install({ time: new Date('2026-12-01T12:00:00') });
  await toDesktop(page, url);
  check('manual phase override beats the clock', (await page.getAttribute('[data-testid=daynight]', 'data-phase')) === 'night');
  await page.keyboard.press('Alt+,');
  await page.click('.win[data-app=settings] [role=tab]:has-text("Wallpaper")');
  await page.waitForSelector('[data-phase-btn=dawn]');
  await page.click('[data-phase-btn=dawn]');
  await page.waitForTimeout(300);
  check('Settings switches the phase live', (await page.getAttribute('[data-testid=daynight]', 'data-phase')) === 'dawn');
  await page.click('[data-phase-btn=auto]');
  await page.waitForTimeout(300);
  check('"Follow my clock" returns to automatic', (await page.getAttribute('[data-testid=daynight]', 'data-phase')) === 'day');
  // Assistant command
  await page.keyboard.press('Control+k');
  await page.waitForSelector('.palette input:focus');
  await page.keyboard.type('day night');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  check('palette entry selects the Day/Night wallpaper', (await page.locator('[data-testid=daynight]').count()) === 1);
  check('no console errors (day/night)', problems.filter((p) => !/favicon|autoplay/i.test(p)).length === 0, problems.slice(0, 2).join(' | '));
  await t.close();
}

// ── Mini Miku
{
  const t = await launch();
  const { page, url, problems } = t;
  await toDesktop(page, url);
  await page.waitForSelector('[data-testid=mini-miku]');
  const floorTop = await page.evaluate(() => document.querySelector('.taskbar').getBoundingClientRect().top);
  const st0 = await page.evaluate(() => window.__mikuMini.state());
  check('Mini Miku stands on the taskbar', Math.abs(st0.y - floorTop) < 2, `y=${st0.y} taskbar=${floorTop}`);

  await page.dblclick('[data-icon=terminal]');
  await page.waitForSelector('.win[data-app=terminal]');
  await page.waitForTimeout(500);
  const hopped = await page.evaluate(() => window.__mikuMini.hop());
  check('she can find a title bar to sit on', hopped === true);
  await page.waitForTimeout(400);
  const sit = await page.evaluate(() => ({ s: window.__mikuMini.state(), tb: document.querySelector('.win[data-app=terminal] .titlebar').getBoundingClientRect().top }));
  check('she sits on the title bar', sit.s.pose === 'sit' && Math.abs(sit.s.y - sit.tb) < 3, `pose=${sit.s.pose} y=${sit.s.y} titlebar=${sit.tb}`);
  check('pose is reflected on the element', (await page.getAttribute('[data-testid=mini-miku]', 'data-pose')) === 'sit');

  // Move the window: she rides along
  const tb = await page.locator('.win[data-app=terminal] .titlebar').boundingBox();
  await page.mouse.move(tb.x + 300, tb.y + 10);
  await page.mouse.down();
  await page.mouse.move(tb.x + 300, tb.y + 150, { steps: 8 });
  await page.waitForTimeout(250);
  const ride = await page.evaluate(() => ({ y: window.__mikuMini.state().y, tb: document.querySelector('.win[data-app=terminal] .titlebar').getBoundingClientRect().top, pose: window.__mikuMini.state().pose }));
  await page.mouse.up();
  check('she rides the window while it is dragged', ride.pose === 'sit' && Math.abs(ride.y - ride.tb) < 3 && ride.y > sit.s.y + 100, JSON.stringify(ride));

  // Close the window: she falls to the floor
  await page.click('.win[data-app=terminal] [aria-label="Close"], .win[data-app=terminal] .wbtns button:last-child');
  await page.waitForTimeout(1600);
  const fell = await page.evaluate(() => window.__mikuMini.state());
  check('closing her window drops her back to the taskbar', Math.abs(fell.y - floorTop) < 2 && fell.perch === null, `pose=${fell.pose} y=${fell.y}`);

  // Drag a window into her: she startles
  await page.dblclick('[data-icon=explorer]');
  await page.waitForSelector('.win[data-app=explorer]');
  await page.waitForTimeout(500);
  await page.evaluate(() => window.__mikuMini.stay(20000));
  const me = await page.evaluate(() => window.__mikuMini.state());
  const tb2 = await page.locator('.win[data-app=explorer] .titlebar').boundingBox();
  await page.mouse.move(tb2.x + 100, tb2.y + 10);
  await page.mouse.down();
  let startled = false;
  for (let i = 1; i <= 24 && !startled; i++) {
    await page.mouse.move(me.x - 20 + (i / 24) * 40, tb2.y + 10 + (i / 24) * (floorTop - 160 - tb2.y), { steps: 2 });
    startled = (await page.evaluate(() => window.__mikuMini.state().pose)) === 'startle';
  }
  await page.waitForTimeout(150);
  const bubble = await page.locator('.mm-bubble').count();
  await page.mouse.up();
  check('dragging a window into her makes her startle', startled);
  check('she says something when startled', bubble === 1);

  // Setting off removes her
  await page.keyboard.press('Control+k');
  await page.waitForSelector('.palette input:focus');
  await page.keyboard.type('turn off mini miku');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  check('Mini Miku can be turned off from the palette', (await page.locator('[data-testid=mini-miku]').count()) === 0);

  // Hidden during Concert Mode
  await page.keyboard.press('Control+k');
  await page.waitForSelector('.palette input:focus');
  await page.keyboard.type('turn on mini miku');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  await page.keyboard.press('Alt+c');
  await page.waitForSelector('[data-testid=stage]');
  check('she steps out of Concert Mode', (await page.locator('[data-testid=mini-miku][data-hidden]').count()) === 1);
  await page.keyboard.press('Escape');
  check('no console errors (Mini Miku)', problems.filter((p) => !/favicon|autoplay/i.test(p)).length === 0, problems.slice(0, 2).join(' | '));
  await t.close();
}
process.exit(done());
