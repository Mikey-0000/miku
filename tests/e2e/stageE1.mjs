// Stage E (part 1): WebP with JPEG fallback, web app manifest, service worker and offline use.
import { launch, toDesktop, reporter } from './helpers.mjs';
const { check, done } = reporter();

// ── WebP is used when supported…
{
  const t = await launch({ storage: { 'miku-os:v1': { settings: { wallpaper: 'daynight', dayPhase: 'night' } } } });
  const { page, url } = t;
  await toDesktop(page, url);
  const src = await page.locator('[data-testid=daynight] img.pw-main').first().getAttribute('src');
  check('Chromium gets the WebP version of the art', /\.webp$/.test(src), src);
  const ok = await page.evaluate(async (s) => (await fetch(s)).headers.get('content-type'), src);
  check('…and it is served as image/webp', ok === 'image/webp', ok);
  await t.close();
}
// …and JPEG when it is not
{
  const t = await launch({ storage: { 'miku-os:v1': { settings: { wallpaper: 'daynight', dayPhase: 'night' } } } });
  const { page, url } = t;
  await page.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.toDataURL;
    HTMLCanvasElement.prototype.toDataURL = function (type, ...r) { return type === 'image/webp' ? 'data:image/png;base64,AA==' : orig.call(this, type, ...r); };
  });
  await toDesktop(page, url);
  const src = await page.locator('[data-testid=daynight] img.pw-main').first().getAttribute('src');
  check('browsers without WebP fall back to JPEG', /\.jpg$/.test(src), src);
  await t.close();
}

// ── Manifest + service worker + offline
const t = await launch();
const { page, url, problems } = t;
await page.goto(url);
await page.waitForSelector('[data-screen=poweroff]');
const mhref = await page.getAttribute('link[rel=manifest]', 'href');
check('index links a web app manifest', !!mhref, mhref);
const mf = await page.evaluate(async (h) => (await fetch(h)).json(), mhref);
check('manifest has name, standalone display and start_url', mf.name?.includes('MIKU OS') && mf.display === 'standalone' && mf.start_url === './', JSON.stringify([mf.short_name, mf.display]));
const sizes = mf.icons.map((i) => i.sizes + ':' + i.purpose);
check('manifest has 192, 512 and maskable icons', sizes.includes('192x192:any') && sizes.includes('512x512:any') && sizes.includes('512x512:maskable'), sizes.join(' '));
const iconOk = await page.evaluate(async (icons) => Promise.all(icons.map(async (i) => { const r = await fetch(i.src); return r.ok && r.headers.get('content-type') === 'image/png'; })), mf.icons);
check('every manifest icon loads as a PNG', iconOk.every(Boolean));
check('apple-touch-icon is linked', (await page.locator('link[rel=apple-touch-icon]').count()) === 1);

await page.evaluate(() => navigator.serviceWorker.ready);
await page.waitForFunction(() => navigator.serviceWorker.controller || true);
const cacheNames = await page.evaluate(async () => (await caches.keys()));
check('service worker registered and shell precached', cacheNames.some((n) => /^miku-os-\d{14}$/.test(n)), cacheNames.join(','));
const swText = await page.evaluate(async () => (await fetch('./sw.js')).text());
check('service worker is stamped with a build version', !swText.includes('%BUILD_VERSION%'));
const cached = await page.evaluate(async () => { const c = await caches.open((await caches.keys())[0]); return (await c.keys()).map((r) => new URL(r.url).pathname.split('/').pop() || '/'); });
check('app shell is in the cache', ['miku-os.js', 'miku-os.css', 'manifest.webmanifest'].every((f) => cached.includes(f)), cached.join(','));
await page.reload(); // become controlled by the worker
await page.waitForSelector('[data-screen=poweroff]');
await page.waitForFunction(() => !!navigator.serviceWorker.controller);

await t.page.context().setOffline(true);
await page.reload();
await page.waitForSelector('[data-screen=poweroff]', { timeout: 8000 }).then(() => check('app loads with the network OFF (served by the service worker)', true), () => check('app loads with the network OFF', false));
await page.click('[data-screen=poweroff]');
await page.keyboard.press('Space');
await page.waitForSelector('[data-screen=lock]', { timeout: 10000 });
await page.keyboard.press('Enter');
await page.waitForSelector('[data-testid=desktop]', { timeout: 8000 }).then(() => check('offline: boots all the way to the desktop', true), () => check('offline: boots all the way to the desktop', false));
check('offline: the taskbar says OFFLINE', (await page.textContent('.tray .online')).includes('OFFLINE'));
await page.waitForTimeout(800);
const imgOk = await page.evaluate(() => [...document.images].every((i) => !i.src || i.complete));
check('offline: wallpaper art still loads from cache', imgOk);
await page.keyboard.press('Alt+,');
await page.waitForSelector('.win[data-app=settings]');
await page.click('.win[data-app=settings] [role=tab]:has-text("System")');
check('Settings → System offers "Install as an app"', (await page.locator('[data-testid=install-app]').count()) === 1);
check('install button is disabled when the browser offers no prompt', await page.locator('[data-testid=install-app]').isDisabled());
await t.page.context().setOffline(false);
check('no unexpected console errors', problems.filter((p) => !/favicon|autoplay|Failed to load resource|net::ERR|open-meteo/i.test(p)).length === 0, problems.slice(0, 3).join(' | '));
await t.close();
process.exit(done());
