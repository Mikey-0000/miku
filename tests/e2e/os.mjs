// OS-depth tests: widgets, drag-and-drop, window snapping, task view, virtual desktops.
import { launch, toDesktop, reporter } from './helpers.mjs';
const { check, done } = reporter();
const t = await launch();
const { page, url } = t;
await toDesktop(page, url);

// Widgets: default clock, add note / mood / visualiser via context menu, drag, persist
check('default clock widget shown', (await page.locator('[data-widget=clock]').count()) === 1);
const addWidget = async (label) => {
  await page.mouse.click(700, 500, { button: 'right' });
  await page.click(`.ctx button:has-text("${label}")`);
};
await addWidget('Mood');
await addWidget('Visualiser');
await addWidget('Sticky note');
check('mood, visualiser and note widgets added', (await page.locator('[data-widget]').count()) === 4);
await page.fill('.wg-note', 'remember the leeks');
const hd = await page.locator('[data-widget=clock] header').boundingBox();
const before = await page.locator('[data-widget=clock]').boundingBox();
await page.mouse.move(hd.x + 40, hd.y + 6);
await page.mouse.down();
await page.mouse.move(hd.x + 240, hd.y + 106, { steps: 6 });
await page.mouse.up();
const after = await page.locator('[data-widget=clock]').boundingBox();
check('widgets drag', Math.abs(after.x - before.x - 200) < 8 && Math.abs(after.y - before.y - 100) < 8);
const mood = await page.textContent('.wg-mood');
check('mood widget shows a reading', /\d+°/.test(mood), mood.replace(/\s+/g, ' '));
await page.reload();
await page.waitForSelector('[data-screen=poweroff]');
const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('miku-os:widgets:v1')).widgets);
check('widgets persist', saved.length === 4 && saved.some((w) => w.text === 'remember the leeks'));
await toDesktop(page, url);

// Drag & drop an image onto the desktop → wallpaper
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const dt = await page.evaluateHandle((b64) => {
  const bin = atob(b64); const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  const d = new DataTransfer(); d.items.add(new File([u8], 'dropped.png', { type: 'image/png' })); return d;
}, png.toString('base64'));
await page.dispatchEvent('[data-testid=desktop]', 'dragover', { dataTransfer: dt });
check('desktop shows a drop hint while dragging', (await page.locator('.drop-hint').count()) === 1);
await page.dispatchEvent('[data-testid=desktop]', 'drop', { dataTransfer: dt });
await page.waitForTimeout(600);
const wp = await page.evaluate(() => JSON.parse(localStorage.getItem('miku-os:v1')).settings.wallpaper);
check('dropped image becomes the wallpaper', wp.startsWith('img:'), wp);

// Snapping
await page.dblclick('[data-icon=terminal]');
await page.waitForSelector('.win[data-app=terminal]');
await page.waitForTimeout(400);
const tb = await page.locator('.win[data-app=terminal] .titlebar').boundingBox();
const orig = await page.locator('.win[data-app=terminal]').boundingBox();
await page.mouse.move(tb.x + 150, tb.y + 10);
await page.mouse.down();
await page.mouse.move(300, 100, { steps: 5 });
await page.mouse.move(2, 300, { steps: 5 });
check('snap preview appears near the edge', (await page.locator('.snap-preview').count()) === 1);
await page.mouse.up();
await page.waitForTimeout(500);
let box = await page.locator('.win[data-app=terminal]').boundingBox();
check('drag to left edge snaps to the left half', Math.abs(box.x) < 2 && Math.abs(box.width - 640) < 3 && Math.abs(box.height - 756) < 3, JSON.stringify(box));
await page.keyboard.press('Alt+ArrowRight');
await page.waitForTimeout(500);
box = await page.locator('.win[data-app=terminal]').boundingBox();
check('Alt+→ snaps to the right half', Math.abs(box.x - 640) < 3);
const tb2 = await page.locator('.win[data-app=terminal] .titlebar').boundingBox();
await page.mouse.move(tb2.x + 200, tb2.y + 10);
await page.mouse.down();
await page.mouse.move(tb2.x + 120, tb2.y + 120, { steps: 6 });
await page.mouse.up();
await page.waitForTimeout(400);
box = await page.locator('.win[data-app=terminal]').boundingBox();
check('dragging a snapped window restores its size', Math.abs(box.width - orig.width) < 4, `${Math.round(box.width)} vs ${Math.round(orig.width)}`);
const tb3 = await page.locator('.win[data-app=terminal] .titlebar').boundingBox();
await page.mouse.move(tb3.x + 150, tb3.y + 10);
await page.mouse.down();
await page.mouse.move(600, 2, { steps: 6 });
await page.mouse.up();
await page.waitForTimeout(500);
box = await page.locator('.win[data-app=terminal]').boundingBox();
check('drag to the top edge maximises', box.width >= 1279 && box.height >= 755);
await page.keyboard.press('Alt+Enter');
await page.waitForTimeout(400);

// Virtual desktops
await page.keyboard.press('Alt+2');
await page.waitForTimeout(300);
check('Alt+2 switches desktop and hides desktop 1 windows', (await page.locator('.win.offdesk').count()) === 1 && (await page.locator('.task-btn').count()) === 0);
await page.keyboard.press('Alt+n');
await page.waitForSelector('.win[data-app=notepad]:not(.offdesk)');
check('new windows open on the current desktop', (await page.locator('.win:not(.offdesk)').count()) === 1);
await page.click('[data-desk="0"]');
await page.waitForTimeout(200);
check('switching back shows the original window', (await page.locator('.win[data-app=terminal]:not(.offdesk)').count()) === 1 && (await page.locator('.win[data-app=notepad].offdesk').count()) === 1);
await page.keyboard.press('Alt+Shift+3');
await page.waitForTimeout(200);
check('Alt+Shift+3 moves the active window to desktop 3', (await page.locator('.win[data-app=terminal].offdesk').count()) === 1);
// per-desktop wallpaper
await page.keyboard.press('Alt+3');
await page.waitForTimeout(200);
await page.mouse.click(700, 500, { button: 'right' });
await page.click('.ctx button:has-text("Miku Slideshow wallpaper")');
await page.waitForTimeout(300);
check('desktop 3 has its own wallpaper', (await page.locator('.slideshow').count()) === 1);
await page.keyboard.press('Alt+1');
await page.waitForTimeout(300);
check('desktop 1 keeps its wallpaper', (await page.locator('.slideshow').count()) === 0);

// Task view
await page.keyboard.press('Alt+3');
await page.keyboard.press('Alt+v');
await page.waitForSelector('[data-testid=taskview]');
check('task view lists the windows on this desktop', (await page.locator('.tv-card').count()) === 1);
await page.screenshot({ path: new URL('./shots/07-taskview.png', import.meta.url).pathname });
await page.click('.tv-card [title="Move to Desktop 1"]');
await page.waitForTimeout(200);
check('task view can move a window to another desktop', (await page.locator('.tv-card').count()) === 0);
await page.keyboard.press('Escape');
check('Escape closes task view', (await page.locator('[data-testid=taskview]').count()) === 0);

check('no console errors', t.problems.length === 0, t.problems.slice(0, 2).join(' | '));
await t.close();
process.exit(done());
