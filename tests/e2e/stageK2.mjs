// Stage K2: sticky-note colours, Leek Catch, photo booth (with Chrome's fake camera).
import { chromium } from 'playwright';
import { launch, toDesktop, reporter } from './helpers.mjs';
import { serve } from './server.mjs';
const { check, done } = reporter();
const open = async (page, title) => { await page.keyboard.press('Control+k'); await page.keyboard.type(title); await page.locator('[role=option]', { hasText: title }).first().click(); };

// ---------- sticky notes ----------
{
  const t = await launch();
  const { page, url, problems } = t;
  await toDesktop(page, url);
  await page.keyboard.press('Control+k'); await page.keyboard.type('sticky note');
  await page.keyboard.press('Enter');
  const note = page.locator('[data-widget=notes]').first();
  await note.waitFor();
  const c0 = await note.getAttribute('data-color');
  await note.locator('[data-testid=note-colour]').click();
  const c1 = await note.getAttribute('data-color');
  check('colour button cycles the note colour', !!c0 && c0 !== c1, `${c0} → ${c1}`);
  await note.locator('textarea').fill('buy leeks');
  await page.reload(); await toDesktop(page, url);
  check('note text and colour survive a reload', (await page.locator('[data-widget=notes] textarea').inputValue()) === 'buy leeks' && (await page.locator('[data-widget=notes]').getAttribute('data-color')) === c1);
  for (let i = 0; i < 14; i++) { await page.keyboard.press('Control+k'); await page.keyboard.type('Add sticky note'); await page.waitForTimeout(120); await page.keyboard.press('Enter'); await page.waitForTimeout(120); }
  const nn = await page.locator('[data-widget=notes]').count(); check('notes are capped at 12', nn === 12, String(nn));
  check('no page errors', problems.length === 0, problems.join(' | '));
  await t.close();
}

// ---------- Leek Catch ----------
{
  const t = await launch();
  const { page, url, problems } = t;
  await toDesktop(page, url);
  await open(page, 'Leek Catch');
  await page.waitForSelector('[data-testid=lc-menu]');
  await page.click('[data-testid=lc-start]');
  check('menu hides while playing', (await page.locator('[data-testid=lc-menu]').count()) === 0);
  // sweep the basket across the field so some things get caught; then stand still to lose
  const box = await page.locator('[data-testid=lc-canvas]').boundingBox();
  for (let k = 0; k < 40; k++) { await page.mouse.move(box.x + ((k * 53) % box.width), box.y + box.height - 20); await page.waitForTimeout(40); }
  await page.keyboard.press('ArrowLeft');
  check('HUD shows lives', /♥/.test(await page.textContent('[data-testid=lc-lives]')));
  await page.waitForSelector('[data-testid=lc-menu]', { timeout: 60000 });
  check('game ends with a Game over screen', /Game over/.test(await page.textContent('[data-testid=lc-menu]')));
  const stats = await page.evaluate(() => JSON.parse(localStorage.getItem('miku-os:leekcatch:v1') || '{}'));
  check('plays are counted', stats.plays === 1, JSON.stringify(stats));
  await page.click('[data-testid=lc-start]');
  check('can play again', (await page.locator('[data-testid=lc-menu]').count()) === 0);
  check('no page errors', problems.length === 0, problems.join(' | '));
  await t.close();
}

// ---------- Photo booth ----------
{
  const ROOT = new URL('../../dist', import.meta.url).pathname;
  const { server, url } = await serve(ROOT);
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, permissions: ['camera'] });
  const page = await ctx.newPage();
  const problems = [];
  page.on('pageerror', (e) => problems.push(e.message));
  await toDesktop(page, url);
  await open(page, 'Card Maker');
  await page.waitForSelector('[data-testid=booth-open]');
  await page.click('[data-testid=booth-open]');
  await page.waitForSelector('[data-testid=booth-video]');
  await page.waitForFunction(() => document.querySelector('[data-testid=booth-video]')?.videoWidth > 0, null, { timeout: 8000 });
  check('camera preview is live', true);
  const before = await page.locator('.cm-pic').count();
  await page.click('[data-testid=booth-snap]');
  await page.waitForFunction(() => /Saved to your images/.test(document.querySelector('[data-testid=booth-msg]')?.textContent || ''), null, { timeout: 10000 });
  check('a photo was saved', true);
  await page.waitForTimeout(500);
  check('it appears as a picture choice and is selected', (await page.locator('.cm-pic').count()) === before + 1 && (await page.locator('.cm-pic.on').getAttribute('data-src')).startsWith('img_'));
  const stored = await page.evaluate(() => new Promise((res) => { const r = indexedDB.open('miku-os'); r.onsuccess = () => { try { const tx = r.result.transaction('images'); const a = tx.objectStore('images').getAll(); a.onsuccess = () => res(a.result.map((x) => (x.value || x).name)); } catch (e) { res([String(e)]); } }; r.onerror = () => res(['err']); }));
  check('stored in the images library as a booth JPEG', stored.some((n) => /^booth-\d{8}-\d{6}\.jpg$/.test(n)), JSON.stringify(stored).slice(0, 80));
  await page.click('[data-testid=booth-close]');
  check('camera closes', (await page.locator('[data-testid=booth-video]').count()) === 0);
  check('no page errors', problems.length === 0, problems.join(' | '));
  await browser.close(); server.close();
}

// ---------- camera denied ----------
{
  const t = await launch();
  const { page, url } = t;
  await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(Object.assign(new Error('x'), { name: 'NotAllowedError' })); });
  await toDesktop(page, url);
  await open(page, 'Card Maker');
  await page.click('[data-testid=booth-open]');
  await page.waitForSelector('[data-testid=booth-msg]');
  check('a blocked camera explains itself', /blocked/.test(await page.textContent('[data-testid=booth-msg]')));
  check('and the button comes back', (await page.locator('[data-testid=booth-open]').count()) === 1);
  await t.close();
}
process.exit(done());
