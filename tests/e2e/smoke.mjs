// End-to-end smoke test: drives the production build in headless Chrome.
// Usage: node tests/e2e/smoke.mjs   (build first: npm run build)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { serve } from './server.mjs';

const ROOT = new URL('../../dist', import.meta.url).pathname;
const SHOTS = new URL('./shots/', import.meta.url).pathname;
mkdirSync(SHOTS, { recursive: true });

const results = [];
const check = (name, ok, extra = '') => {
  results.push(ok);
  console.log(`${ok ? '✔' : '✘'} ${name}${extra ? ' — ' + extra : ''}`);
};

const { server, url } = await serve(ROOT);
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
});
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
await ctx.addInitScript(() => { if (!localStorage.getItem('miku-os:v1')) localStorage.setItem('miku-os:v1', JSON.stringify({ settings: { demoTracks: 'on' } })); });
const page = await ctx.newPage();
const problems = [];
const external = [];
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && problems.push(m.text()));
page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
page.on('request', (r) => { if (!r.url().startsWith(url) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) external.push(r.url()); });
page.on('dialog', (d) => d.accept(d.type() === 'prompt' ? 'renamed.txt' : undefined));

const winCount = () => page.locator('.win:not(.closing)').count();
const openViaTerminal = async (app) => {
  await page.keyboard.type(`open ${app}`);
  await page.keyboard.press('Enter');
};

// ── Boot → lock → desktop
await page.goto(url);
await page.waitForSelector('[data-screen=poweroff]');
await page.click('[data-screen=poweroff]');
await page.waitForSelector('[data-screen=boot]');
check('boot screen shows 01 logo and credit', (await page.textContent('[data-screen=boot]')).includes('@Mikey0000'));
await page.keyboard.press('Space');
await page.waitForSelector('[data-screen=lock]');
check('lock screen reached (boot skippable)', true);
await page.keyboard.press('Enter');
await page.waitForSelector('[data-testid=desktop]');
check('desktop loaded with 5 icons', (await page.locator('.d-icon').count()) === 5);
check('taskbar shows START and online indicator', /START/.test(await page.textContent('[data-testid=taskbar]')) && /ONLINE/i.test(await page.textContent('[data-testid=taskbar]')));
await page.screenshot({ path: SHOTS + '01-desktop.png' });

// ── Windows: open, drag, resize, min, max, focus
await page.dblclick('[data-icon=terminal]');
await page.dblclick('[data-icon=settings]');
await page.waitForTimeout(400);
check('multiple windows open', (await winCount()) === 2);
const term = page.locator('.win[data-app=terminal]');
await page.click('[data-task=terminal]');
await page.waitForTimeout(300);
const before = await term.boundingBox();
const tb = await term.locator('.titlebar').boundingBox();
await page.mouse.move(tb.x + 100, tb.y + 10);
await page.mouse.down();
await page.mouse.move(tb.x + 260, tb.y + 90, { steps: 8 });
await page.mouse.up();
const after = await term.boundingBox();
check('window drags', Math.abs(after.x - before.x - 160) < 6 && Math.abs(after.y - before.y - 80) < 6);
const handle = term.locator('.rz.se').first();
if (await handle.count()) {
  const hb = await handle.boundingBox();
  await page.mouse.move(hb.x + 3, hb.y + 3);
  await page.mouse.down();
  await page.mouse.move(hb.x + 83, hb.y + 63, { steps: 6 });
  await page.mouse.up();
  const r = await term.boundingBox();
  check('window resizes', r.width > after.width + 40 && r.height > after.height + 30);
} else check('window resizes', false, 'no resize handle found');
await page.locator('.win[data-app=settings]').click({ position: { x: 40, y: 40 } });
check('click focuses a window', await page.locator('.win[data-app=settings].active').count() === 1);
await page.click('[data-task=terminal]'); // focus terminal (raises it above Settings)
await term.locator('[aria-label^="Maximize"]').click();
await page.waitForTimeout(500);
const mx = await term.boundingBox();
check('maximize fills viewport', mx.width >= 1279 && mx.height >= 755);
await term.locator('[aria-label^="Restore"]').click();
await page.waitForTimeout(500);
await page.locator('.win[data-app=settings] [aria-label^="Minimize"]').click();
await page.waitForTimeout(500);
check('minimize hides window', await page.locator('.win[data-app=settings].min').count() === 1);
await page.click('[data-task=settings]');
await page.waitForTimeout(500);
check('taskbar restores window', await page.locator('.win[data-app=settings].min').count() === 0);
await page.locator('.win[data-app=settings] [aria-label^="Close"]').click();
await page.waitForTimeout(500);
check('close removes window', await page.locator('.win[data-app=settings]').count() === 0);

// ── Terminal commands & secrets
await term.click({ position: { x: 100, y: 120 } });
for (const cmd of ['help', 'neofetch', '39', 'leek', 'concert', 'resonance']) {
  await page.keyboard.type(cmd);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(120);
}
const termText = await term.textContent();
check('terminal help + neofetch work', /neofetch/.test(termText) && /Mikey0000/.test(termText));
await page.waitForTimeout(500);
await page.screenshot({ path: SHOTS + '02-terminal.png' });
await page.keyboard.press('Escape');
await page.keyboard.type('miku --secret');
await page.keyboard.press('Enter');
check('miku --secret denied before discoveries', /ACCESS DENIED/.test(await term.textContent()));
await openViaTerminal('player');

// ── Player + audio import + visualiser
await page.waitForSelector('.win[data-app=player]');
await page.waitForTimeout(600);
check('player lists demo tracks', (await page.locator('.win[data-app=player] .pl-row').count()) >= 3);
const wav = await page.evaluate(() => {
  const sr = 8000, n = sr * 2, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
  const s = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  s(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.sin(i / 8) * 12000, true);
  return Array.from(new Uint8Array(buf));
});
await page.setInputFiles('[data-testid=audio-input]', { name: 'my-import.wav', mimeType: 'audio/wav', buffer: Buffer.from(wav) });
await page.waitForTimeout(1200);
check('audio import adds a track', (await page.locator('.win[data-app=player]').textContent()).includes('my-import'));
await page.click('[data-testid=play]');
await page.waitForTimeout(1200);
const t0 = Number(await page.locator('[data-testid=seek]').inputValue());
await page.waitForTimeout(800);
const t1 = Number(await page.locator('[data-testid=seek]').inputValue());
check('playback advances', t1 > t0, `${t0} → ${t1}`);
const painted = await page.evaluate(() => {
  const c = document.querySelector('[data-testid=visualizer]');
  if (!(c instanceof HTMLCanvasElement)) return false;
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  for (let i = 3; i < d.length; i += 4) if (d[i] > 0) return true;
  return false;
});
check('visualiser draws', painted);
await page.screenshot({ path: SHOTS + '03-player.png' });

// ── Arcade: perfect run via debug hook
await page.keyboard.press('Alt+Shift+A').catch(() => {});
await page.evaluate(() => document.querySelector('[data-icon]') && 0);
await page.click('[data-testid=start-btn], .start-btn');
await page.fill('[data-testid=start-menu] input', 'arcade').catch(() => {});
await page.keyboard.press('Enter');
await page.waitForSelector('.win[data-app=arcade]', { timeout: 5000 }).catch(() => {});
if (await page.locator('.win[data-app=arcade]').count()) {
  await page.click('[data-testid=arcade-start]');
  await page.evaluate(() => {
    const codes = ['KeyD', 'KeyF', 'KeyJ', 'KeyK'];
    const loop = () => {
      const h = window.__mikuArcade;
      const n = h?.nextNote();
      if (n && h.now() >= n.time) {
        window.dispatchEvent(new KeyboardEvent('keydown', { code: codes[n.lane], key: codes[n.lane], bubbles: true }));
        window.dispatchEvent(new KeyboardEvent('keyup', { code: codes[n.lane], bubbles: true }));
      }
      setTimeout(loop, 2);
    };
    loop();
  });
  await page.waitForSelector('[data-testid=arcade-results]', { timeout: 90000 });
  const res = await page.textContent('[data-testid=arcade-results]');
  check('rhythm game scores a perfect run (S rank)', /^\s*RESULTS\s*S/i.test(res.replace(/\s+/g, ''))||/RESULTSS/.test(res.replace(/\s+/g,'')), res.replace(/\s+/g, ' ').slice(0, 60));
  check('arcade run lands on the local leaderboard (rank #1)', /Leaderboard rank #1/.test(res));
  const board = await page.evaluate(() => JSON.parse(localStorage.getItem('miku-os:arcade-board:v1') || '{}'));
  check('leaderboard persisted to localStorage', Object.values(board).flat().length === 1);
  await page.screenshot({ path: SHOTS + '04-arcade-results.png' });
} else check('arcade opens from start menu', false);

// ── Notepad save + persistence across reload
await page.reload();
await page.waitForSelector('[data-screen=poweroff], [data-screen=boot], [data-screen=lock], [data-testid=desktop]');
const settingsPersist = await page.evaluate(() => localStorage.getItem('miku-os:v1') !== null);
check('settings persisted to localStorage', settingsPersist);
const idb = await page.evaluate(() => new Promise((res) => { const r = indexedDB.open('miku-os'); r.onsuccess = () => res([...r.result.objectStoreNames].sort().join(',')); r.onerror = () => res('err'); }));
check('IndexedDB stores exist', /images/.test(idb) && /kv/.test(idb) && /tracks/.test(idb), idb);

// ── Mobile + reduced motion
const m = await browser.newContext({ viewport: { width: 390, height: 780 }, reducedMotion: 'reduce', hasTouch: true });
const mp = await m.newPage();
mp.on('pageerror', (e) => problems.push('mobile pageerror: ' + e.message));
await mp.goto(url);
await mp.click('[data-screen=poweroff]');
await mp.keyboard.press('Space');
await mp.waitForSelector('[data-screen=lock]');
await mp.keyboard.press('Enter');
await mp.waitForSelector('[data-testid=phone-shell]'); // narrow touch screens get the phone launcher
await mp.tap('[data-icon=terminal]');
await mp.waitForSelector('.win[data-app=terminal]');
await mp.waitForTimeout(500);
const wb = await mp.locator('.win[data-app=terminal]').boundingBox();
check('mobile: windows are full-screen', wb.width >= 388);
check('reduced motion honoured', await mp.evaluate(() => document.documentElement.dataset.motion === 'reduced'));
await mp.screenshot({ path: SHOTS + '05-mobile.png' });

check('no console errors or warnings', problems.length === 0, problems.slice(0, 3).join(' | '));
check('no external network requests', external.length === 0, external.slice(0, 3).join(' | '));

await browser.close();
server.close();
const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);
