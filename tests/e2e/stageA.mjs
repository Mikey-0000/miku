// Stage A: command palette, notification centre + Do Not Disturb, theme builder.
import { launch, toDesktop, reporter } from './helpers.mjs';
const { check, done } = reporter();
const t = await launch();
const { page, url, problems } = t;
await toDesktop(page, url);

const openPalette = async () => { await page.keyboard.press('Control+k'); await page.waitForSelector('.palette input:focus', { timeout: 3000 }); };

// ── Command palette
await openPalette();
check('Ctrl+K opens the palette', await page.locator('[data-testid=palette]').count() === 1);
check('palette input is focused', await page.evaluate(() => document.activeElement?.getAttribute('aria-label') === 'Command palette search'));
await page.keyboard.type('settings');
check('typing ranks "Settings" first', (await page.textContent('#pal-0')).includes('Settings'));
await page.keyboard.press('Enter');
await page.waitForSelector('.win[data-app=settings]', { timeout: 4000 }).then(() => check('Enter launches the app', true), () => check('Enter launches the app', false));
await page.waitForTimeout(300);
await openPalette();
await page.keyboard.type('snap left');
check('palette offers an Assistant command for natural language', (await page.textContent('#pal-0')).includes('Ask Assistant'));
await page.keyboard.press('Escape');
await page.waitForTimeout(200);
check('Esc closes the palette', await page.locator('[data-testid=palette]').count() === 0);
await openPalette();
await page.keyboard.type('shopping');
const fileHit = await page.locator('#palette-list li:has(.g-File)').count();
check('palette finds files', fileHit >= 1, `${fileHit} file results`);
await page.keyboard.press('Escape');

// ── Do Not Disturb via palette, then trigger an unlock notification
await openPalette();
await page.keyboard.type('do not disturb');
await page.keyboard.press('Enter');
await page.waitForTimeout(300);
const dnd = await page.evaluate(() => JSON.parse(localStorage.getItem('miku-os:v1')).settings.dnd);
check('palette toggles Do Not Disturb', dnd === true);
await page.waitForTimeout(5500);              // let earlier toasts expire
await page.keyboard.press('Alt+c');           // Stage Fright achievement → notification
await page.waitForSelector('[data-testid=stage]');
await page.keyboard.press('Escape');
await page.waitForTimeout(600);
check('DND suppresses pop-up toasts', await page.locator('.toast').count() === 0);
check('bell shows the DND moon', await page.locator('[data-testid=bell] .moon').count() === 1);

// ── Notification centre
await page.click('[data-testid=bell]');
await page.waitForSelector('[data-testid=notif-center]');
const items = await page.locator('[data-testid=notif-item]').count();
check('muted notifications still collect in the centre', items >= 1, `${items} items`);
check('centre says DND is on', (await page.textContent('[data-testid=notif-center]')).includes('Do Not Disturb is on'));
await page.click('[data-testid=notif-item] .nc-x');
check('a single notification can be dismissed', (await page.locator('[data-testid=notif-item]').count()) === items - 1);
await page.click('[data-testid=dnd-toggle]');
const dnd2 = await page.evaluate(() => JSON.parse(localStorage.getItem('miku-os:v1')).settings.dnd);
check('DND toggle in the centre turns it off', dnd2 === false);
await page.keyboard.press('Escape');

// ── Theme builder
await page.keyboard.press('Alt+,');
await page.waitForSelector('[data-testid=theme-builder]');
await page.locator('[data-testid=theme-builder]').scrollIntoViewIfNeeded();
await page.fill('[data-testid=tb-accent]', '#ff8800');
await page.waitForTimeout(250);
const th = await page.evaluate(() => ({ theme: document.documentElement.dataset.theme, accent: document.documentElement.style.getPropertyValue('--accent') }));
check('custom accent restyles the desktop live', th.theme === 'custom' && th.accent === '#ff8800', JSON.stringify(th));
await page.fill('[data-testid=tb-bg]', '#000000');
await page.fill('[data-testid=tb-text]', '#111111');
await page.waitForTimeout(250);
const txt = await page.evaluate(() => document.documentElement.style.getPropertyValue('--text'));
check('unreadable text colour is auto-corrected', txt === '#ffffff', txt);
const code = await page.inputValue('[data-testid=tb-code]');
check('share code generated', /^MKT1\./.test(code), code);
await page.click('[data-testid=tb-save]');
await page.click('[data-app=settings] [data-theme-id=sakura]');
await page.waitForTimeout(250);
check('built-in theme clears custom variables', (await page.evaluate(() => document.documentElement.style.getPropertyValue('--accent'))) === '');
await page.fill('[data-testid=tb-import]', code);
await page.click('[data-testid=tb-import-btn]');
await page.waitForTimeout(250);
check('importing a code re-applies the theme', (await page.evaluate(() => document.documentElement.style.getPropertyValue('--accent'))) === '#ff8800');
await page.fill('[data-testid=tb-import]', 'MKT1.garbage.zz');
await page.click('[data-testid=tb-import-btn]');
check('invalid codes are rejected', (await page.textContent('[data-testid=theme-builder]')).includes('not valid'));
await page.reload();
await page.waitForSelector('[data-screen=poweroff]');
await toDesktop(page, url);
check('custom theme persists across reload', (await page.evaluate(() => document.documentElement.style.getPropertyValue('--accent'))) === '#ff8800');

check('no console errors', problems.filter((p) => !/favicon|autoplay/i.test(p)).length === 0, problems.slice(0, 2).join(' | '));
await t.close();
process.exit(done());
