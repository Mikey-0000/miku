// Stage F (part 2): guided tour — auto first run, spotlight, keyboard, skip/finish persistence, phone variant.
import { launch, toDesktop, reporter } from './helpers.mjs';
const { check, done } = reporter();

// Automated browsers never get an uninvited tour
{
  const t = await launch();
  await toDesktop(t.page, t.url);
  await t.page.waitForTimeout(2200);
  check('no uninvited tour for automated browsers', (await t.page.locator('[data-testid=tour]').count()) === 0);
  // Open from the palette
  await t.page.keyboard.press('Control+k');
  await t.page.keyboard.type('guided tour');
  await t.page.locator('[role=option]', { hasText: 'Take the guided tour' }).first().click();
  await t.page.waitForSelector('[data-testid=tour]');
  check('the palette starts the tour', true);
  check('tour is a labelled modal dialog', (await t.page.getAttribute('[data-testid=tour]', 'aria-modal')) === 'true' && (await t.page.textContent('#tour-title')).includes('Welcome'));
  check('first step is a centred card with no spotlight', (await t.page.locator('.tour-spot').count()) === 0);
  await t.page.click('[data-testid=tour-next]');
  await t.page.waitForSelector('.tour-card[data-step=icons]');
  await t.page.waitForTimeout(900); // the spotlight animates between steps
  const spot = await t.page.locator('.tour-spot').boundingBox();
  const icons = await t.page.locator('.icons').boundingBox();
  check('step 2 spotlights the desktop icons', !!spot && spot.x <= icons.x && spot.y <= icons.y && spot.x + spot.width >= icons.x + icons.width - 1);
  const c = await t.page.locator('.tour-card').boundingBox();
  check('the card stays inside the screen', c.x >= 0 && c.y >= 0 && c.x + c.width <= 1280 && c.y + c.height <= 800);
  await t.page.keyboard.press('ArrowRight');
  await t.page.waitForSelector('.tour-card[data-step=start]');
  check('→ key moves to the next step (Start button)', true);
  await t.page.waitForTimeout(900); // the spotlight animates between steps
  const sb = await t.page.locator('.start-btn').boundingBox();
  const sp = await t.page.locator('.tour-spot').boundingBox();
  check('spotlight follows to the Start button', Math.abs(sp.x + sp.width / 2 - (sb.x + sb.width / 2)) < 3);
  await t.page.keyboard.press('ArrowLeft');
  await t.page.waitForSelector('.tour-card[data-step=icons]');
  check('← key goes back', true);
  for (let k = 0; k < 8; k++) { await t.page.keyboard.press('Tab'); }
  check('Tab keeps focus inside the tour', await t.page.evaluate(() => !!document.activeElement?.closest('.tour')));
  await t.page.keyboard.press('Escape');
  await t.page.waitForSelector('[data-testid=tour]', { state: 'detached' });
  check('Esc skips the tour', true);
  check('skipping remembers it was seen', JSON.stringify(await t.page.evaluate(() => localStorage.getItem('miku-os:v1'))).includes('tourDone\\":true'));
  // Run it to the end from Settings
  await t.page.keyboard.press('Alt+,');
  await t.page.waitForSelector('.win[data-app=settings]');
  await t.page.click('.win[data-app=settings] [role=tab]:has-text("System")');
  await t.page.click('[data-testid=start-tour]');
  for (let k = 0; k < 5; k++) await t.page.click('[data-testid=tour-next]');
  check('last step says Done', (await t.page.textContent('[data-testid=tour-next]')) === 'Done');
  await t.page.click('[data-testid=tour-next]');
  await t.page.waitForSelector('[data-testid=tour]', { state: 'detached' });
  check('Settings can replay the tour, and Done closes it', true);
  check('no unexpected console errors', t.problems.filter((p) => !/favicon|autoplay|Failed to load resource|net::ERR|open-meteo/i.test(p)).length === 0, t.problems.slice(0, 3).join(' | '));
  await t.close();
}

// A genuine first visit (not automated) starts the tour by itself, once
{
  const t = await launch();
  await t.page.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }));
  await toDesktop(t.page, t.url);
  await t.page.waitForSelector('[data-testid=tour]', { timeout: 5000 }).then(() => check('first visit: the tour starts by itself', true), () => check('first visit: the tour starts by itself', false));
  await t.page.click('[data-testid=tour-skip]');
  await t.page.reload();
  await t.page.waitForSelector('[data-screen=poweroff]');
  await t.page.click('[data-screen=poweroff]'); await t.page.keyboard.press('Space'); await t.page.waitForSelector('[data-screen=lock]'); await t.page.keyboard.press('Enter');
  await t.page.waitForSelector('[data-testid=desktop]');
  await t.page.waitForTimeout(2300);
  check('second visit: it does not start again', (await t.page.locator('[data-testid=tour]').count()) === 0);
  await t.close();
}

// Phone variant targets the phone UI
{
  const t = await launch({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const p = t.page;
  await p.goto(t.url); await p.waitForSelector('[data-screen=poweroff]'); await p.tap('[data-screen=poweroff]'); await p.keyboard.press('Space'); await p.waitForSelector('[data-screen=lock]'); await p.keyboard.press('Enter');
  await p.waitForSelector('[data-testid=phone-shell]');
  await p.evaluate(() => document.querySelector('[data-testid=ph-search]') && 0);
  await p.keyboard.press('Control+k'); await p.keyboard.type('guided tour'); await p.locator('[role=option]', { hasText: 'Take the guided tour' }).first().tap();
  await p.waitForSelector('[data-testid=tour]');
  await p.tap('[data-testid=tour-next]');
  await p.waitForSelector('.tour-card[data-step=grid]');
  check('phone tour has phone steps (app grid)', true);
  await p.tap('[data-testid=tour-next]'); await p.tap('[data-testid=tour-next]');
  await p.waitForSelector('.tour-card[data-step=nav]');
  const cb = await p.locator('.tour-card').boundingBox();
  check('phone: card fits the 390px screen', cb.x >= 0 && cb.x + cb.width <= 390 && cb.y >= 0 && cb.y + cb.height <= 844);
  await p.keyboard.press('Escape');
  await p.waitForSelector('[data-testid=tour]', { state: 'detached' });
  check('phone: Esc closes the tour without leaving the home screen', (await p.locator('[data-testid=phone-shell]').count()) === 1);
  await t.close();
}
process.exit(done());
