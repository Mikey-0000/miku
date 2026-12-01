// Stage E (part 3): phone mode — launcher, full-screen apps, Back/Home/Recents, notifications, desktop unaffected.
import { launch, toDesktop, reporter } from './helpers.mjs';
const { check, done } = reporter();
const phoneCtx = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 };
const t = await launch(phoneCtx);
const { page, url, problems } = t;
await page.goto(url);
await page.waitForSelector('[data-screen=poweroff]');
await page.tap('[data-screen=poweroff]');
await page.keyboard.press('Space');
await page.waitForSelector('[data-screen=lock]');
await page.keyboard.press('Enter');
await page.waitForSelector('[data-testid=phone-shell]');
await page.waitForTimeout(500);

check('phone layout is chosen automatically on a 390px touch screen', (await page.getAttribute('html', 'data-phone')) === 'true');
check('no desktop taskbar in phone mode', (await page.locator('.taskbar').count()) === 0);
check('no Mini Miku / big companion in phone mode', (await page.locator('.mini-miku, .companion').count()) === 0);
const apps = await page.locator('.ph-grid .ph-app').count();
check('home screen shows a launcher grid of every app', apps >= 13, String(apps));
check('home screen has a dock, search box and clock', (await page.locator('.ph-dock .ph-app').count()) === 4 && (await page.locator('[data-testid=ph-search]').count()) === 1 && (await page.locator('.ph-big').count()) === 1);
const noScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
check('no horizontal overflow on home', await noScroll());
const small = await page.evaluate(() => [...document.querySelectorAll('.ph-app, .ph-nav button, .ph-search, .ph-shade-btn')].filter((e) => { const r = e.getBoundingClientRect(); return r.width < 40 || r.height < 40; }).length);
check('launcher and nav controls are touch-sized (≥ 40px)', small === 0, String(small));
const toastTop = await page.evaluate(() => { const t = document.querySelector('.toast'); return t ? t.getBoundingClientRect().top : 9999; });
check('toasts sit above the nav bar, not over the status bar', toastTop > 400, String(Math.round(toastTop)));
await page.screenshot({ path: '/tmp/phone-home.png' });

// Launch an app: it fills the screen
await page.tap('.ph-grid [data-icon=notepad]');
await page.waitForSelector('.win[data-app=notepad].active');
check('tapping an app opens it', true);
check('home screen hides while an app is open', (await page.getAttribute('[data-testid=phone-shell]', 'data-view')) === 'app');
const box = await page.locator('.win[data-app=notepad]').boundingBox();
check('the app fills the width of the screen', Math.abs(box.width - 390) <= 1 && box.x === 0, JSON.stringify(box));
check('the app sits between the status bar and nav bar', box.y >= 29 && box.y + box.height <= 844 - 55, `${box.y}+${box.height}`);
check('only close is offered on the title bar (no minimise/maximise)', (await page.locator('.win[data-app=notepad] .wbtn:visible').count()) === 1);
check('no horizontal overflow inside the app', await noScroll());
await page.screenshot({ path: '/tmp/phone-app.png' });

// Home keeps the app running; Recents lists it; tapping the card returns
await page.tap('[data-testid=ph-home]');
await page.waitForSelector('[data-testid=phone-shell][data-view=home]');
check('Home returns to the launcher', true);
await page.tap('.ph-grid [data-icon=terminal]');
await page.waitForSelector('.win[data-app=terminal].active');
await page.tap('[data-testid=ph-recents-btn]');
await page.waitForSelector('[data-testid=ph-recents]');
const cards = await page.locator('.ph-card').allTextContents();
check('Recents lists both open apps, newest first', cards.length === 2 && /Terminal/.test(cards[0]) && /Notepad/.test(cards[1]), cards.join(' | '));
await page.tap('[data-card=notepad] .ph-card-open');
await page.waitForSelector('.win[data-app=notepad].active');
check('tapping a recent card switches to that app', (await page.locator('[data-testid=ph-recents]').count()) === 0);

// Back leaves the app for Home (it stays in Recents); Back on home does nothing harmful
await page.tap('[data-testid=ph-back]');
await page.waitForSelector('[data-testid=phone-shell][data-view=home]');
check('Back leaves the open app for the home screen', true);
check('…and the app is still running (in Recents)', (await page.locator('.win[data-app=notepad]').count()) === 1);
await page.tap('[data-testid=ph-back]');
check('Back on the home screen is harmless', (await page.getAttribute('[data-testid=phone-shell]', 'data-view')) === 'home');

// Recents: close a card and Close all
await page.tap('[data-testid=ph-recents-btn]');
await page.tap('[data-card=terminal] .ph-card-x');
await page.waitForTimeout(400);
check('closing a card from Recents closes that app', (await page.locator('.ph-card').count()) === 1);
await page.tap('text=CLOSE ALL');
await page.waitForTimeout(400);
check('CLOSE ALL empties Recents', (await page.locator('.ph-card').count()) === 0 && (await page.locator('.win').count()) === 0);
await page.tap('[data-testid=ph-back]');
check('Back closes the Recents overlay first', (await page.locator('[data-testid=ph-recents]').count()) === 0);

// Notifications shade
await page.evaluate(() => window.dispatchEvent(new Event('noop')));
await page.tap('[data-testid=ph-notif]');
await page.waitForSelector('[data-testid=ph-shade] [data-testid=notif-center]');
check('status-bar bell opens the notification shade', true);
check('shade has the DND toggle', (await page.locator('[data-testid=ph-shade] [data-testid=dnd-toggle]').count()) === 1);
await page.tap('[data-testid=ph-back]');
check('Back closes the shade', (await page.locator('[data-testid=ph-shade]').count()) === 0);

// Search opens the palette; launching from it works
await page.tap('[data-testid=ph-search]');
await page.waitForSelector('[role=combobox]');
await page.keyboard.type('puzzles');
await page.locator('[role=option]', { hasText: 'Art Puzzles' }).first().tap();
await page.waitForSelector('.win[data-app=puzzle].active');
check('the search box opens the palette and launches an app full-screen', true);
check('puzzle app has no horizontal overflow', await noScroll());
await page.tap('[data-testid=ph-home]');

// Settings can force the desktop layout back on, and it restores
await page.tap('.ph-grid [data-icon=settings]');
await page.waitForSelector('.win[data-app=settings].active');
await page.tap('.win[data-app=settings] [role=tab]:has-text("System")');
await page.tap('[data-phone-mode=off]');
await page.waitForSelector('[data-testid=desktop]');
check('Settings → Phone layout OFF switches to the desktop layout', (await page.getAttribute('html', 'data-phone')) === 'false' && (await page.locator('.taskbar').count()) === 1);
check('no unexpected console errors (phone)', problems.filter((p) => !/favicon|autoplay|Failed to load resource|net::ERR|open-meteo/i.test(p)).length === 0, problems.slice(0, 3).join(' | '));
await t.close();

// Desktop viewport is unaffected
const d = await launch();
await toDesktop(d.page, d.url);
check('desktop viewport keeps the desktop layout', (await d.page.getAttribute('html', 'data-phone')) === 'false' && (await d.page.locator('.taskbar').count()) === 1 && (await d.page.locator('[data-testid=phone-shell]').count()) === 0);
// …and the palette can switch it into phone layout on demand
await d.page.keyboard.press('Control+k');
await d.page.keyboard.type('phone layout');
await d.page.keyboard.press('Enter');
await d.page.waitForSelector('[data-testid=phone-shell]');
check('palette can force the phone layout on a desktop screen', (await d.page.locator('.taskbar').count()) === 0);
await d.close();
process.exit(done());
