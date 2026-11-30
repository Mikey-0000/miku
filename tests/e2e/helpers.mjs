import { chromium } from 'playwright';
import { serve } from './server.mjs';

export async function launch({ viewport = { width: 1280, height: 800 }, storage, ...ctxOpts } = {}) {
  const ROOT = new URL('../../dist', import.meta.url).pathname;
  const { server, url } = await serve(ROOT);
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport, ...ctxOpts });
  const page = await ctx.newPage();
  const problems = [];
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && problems.push(m.text()));
  page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
  page.on('dialog', (d) => d.accept(d.type() === 'prompt' ? 'test' : undefined));
  if (storage) {
    await page.goto(url);
    await page.evaluate((s) => Object.entries(s).forEach(([k, v]) => localStorage.setItem(k, JSON.stringify(v))), storage);
  }
  return { page, url, problems, close: async () => { await browser.close(); server.close(); } };
}

/** Boot → lock → desktop. */
export async function toDesktop(page, url) {
  await page.goto(url);
  await page.waitForSelector('[data-screen=poweroff]');
  await page.click('[data-screen=poweroff]');
  await page.keyboard.press('Space');
  await page.waitForSelector('[data-screen=lock]');
  await page.keyboard.press('Enter');
  await page.waitForSelector('[data-testid=desktop]');
  await page.waitForTimeout(400);
}

export function reporter() {
  const results = [];
  return {
    check(name, ok, extra = '') {
      results.push(ok);
      console.log(`${ok ? '✔' : '✘'} ${name}${extra ? ' — ' + extra : ''}`);
    },
    done() {
      const failed = results.filter((r) => !r).length;
      console.log(`\n${results.length - failed}/${results.length} checks passed`);
      return failed ? 1 : 0;
    },
  };
}
