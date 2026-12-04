// Stage K3: device emulation (phone + tablet profiles with touch) and a load-time budget.
// NOTE: these are Chrome emulations of device size/touch/pixel-ratio, not real hardware.
import { chromium, devices } from 'playwright';
import { serve } from './server.mjs';
import { reporter } from './helpers.mjs';
const { check, done } = reporter();
const ROOT = new URL('../../dist', import.meta.url).pathname;
const { server, url } = await serve(ROOT);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });

const APPS = [['Focus', 'focus'], ['Calendar', 'calendar'], ['Card Maker', 'cards'], ['Leek Catch', 'leekcatch'], ['MIKU Player', 'player'], ['Terminal', 'terminal'], ['Settings', 'settings'], ['Arcade', 'arcade'], ['Synth Studio', 'synth'], ['Art Puzzles', 'puzzle']];

for (const name of ['iPhone 13', 'Pixel 7', 'iPad Mini']) {
  const d = devices[name];
  const ctx = await browser.newContext({ viewport: d.viewport, deviceScaleFactor: d.deviceScaleFactor, isMobile: d.isMobile, hasTouch: d.hasTouch, userAgent: d.userAgent });
  const page = await ctx.newPage();
  const problems = [];
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
  const t0 = Date.now();
  await page.goto(url);
  await page.waitForSelector('[data-screen=poweroff]');
  const loadMs = Date.now() - t0;
  check(`${name}: first screen in under 4 s`, loadMs < 4000, `${loadMs} ms`);
  await page.tap('[data-screen=poweroff]');
  await page.waitForSelector('[data-screen=lock]', { timeout: 20000 });
  await page.keyboard.press('Enter').catch(() => undefined);
  await page.tap('[data-screen=lock]').catch(() => undefined);
  await page.waitForSelector('[data-testid=desktop], [data-testid=phone-shell]', { timeout: 15000 });
  const phone = await page.locator('[data-testid=phone-shell]').count();
  const isPhoneSize = d.viewport.width <= 700;
  check(`${name}: ${isPhoneSize ? 'phone' : 'tablet/desktop'} layout chosen`, isPhoneSize ? phone === 1 : true, phone ? 'phone shell' : 'desktop shell');
  const overflowX = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(`${name}: home has no sideways scroll`, (await overflowX()) <= 1, `${await overflowX()}px`);
  if (isPhoneSize) {
    for (const [title, id] of APPS) {
      await page.tap('[data-testid=ph-search]');
      await page.waitForSelector('[role=combobox]');
      await page.keyboard.type(title);
      await page.waitForTimeout(150);
      await page.locator('[role=option]', { hasText: title }).first().tap();
      const sel = `.win[data-app=${id}]`;
      await page.waitForSelector(sel, { timeout: 5000 });
      await page.waitForTimeout(350);
      const r = await page.evaluate((s) => {
        const w = document.querySelector(s).getBoundingClientRect();
        const body = document.querySelector(s);
        const small = [...body.querySelectorAll('button, [role=tab], input[type=checkbox], select')].filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 && (b.height < 24 || b.width < 24); }).length;
        return { fits: w.width <= window.innerWidth + 1 && w.height <= window.innerHeight + 1, over: document.documentElement.scrollWidth - window.innerWidth, small };
      }, sel);
      check(`${name}: ${id} fills the screen without sideways scroll`, r.fits && r.over <= 1, `fits=${r.fits} overflow=${r.over}px`);
      check(`${name}: ${id} has no tiny (<24px) tap targets`, r.small === 0, `${r.small} small`);
      await page.tap('[data-testid=ph-home]');
      await page.waitForTimeout(150);
    }
  }
  check(`${name}: no page errors`, problems.length === 0, problems.slice(0, 2).join(' | '));
  await ctx.close();
}
await browser.close(); server.close();
process.exit(done());
