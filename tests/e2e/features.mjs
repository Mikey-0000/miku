// Interactive-art and music feature tests (headless Chrome against dist/).
import { launch, toDesktop, reporter } from './helpers.mjs';
const { check, done } = reporter();

const base = { 'miku-os:v1': { settings: { wallpaper: 'slideshow', slideshowSecs: 3 } } };
const t = await launch({ storage: base });
const { page, url } = t;
await toDesktop(page, url);

// Slideshow + crossfade
const idx = () => page.evaluate(() => [...document.querySelectorAll('.slideshow .slide')].findIndex((s) => s.classList.contains('on')));
const a = await idx();
check('slideshow wallpaper active', (await page.locator('.slideshow .slide').count()) === 10 && a >= 0);
await page.waitForTimeout(3600);
check('slideshow advances on the timer', (await idx()) !== a);

// Parallax
await page.mouse.move(1200, 700);
await page.waitForTimeout(150);
const px = await page.evaluate(() => Number(document.querySelector('[data-testid=desktop]').style.getPropertyValue('--px')));
check('parallax follows the mouse', px > 0.5, `--px=${px}`);

// Click-to-react
await page.mouse.click(600, 300);
await page.waitForTimeout(100);
check('clicking wallpaper spawns particles', (await page.locator('.fx-particle').count()) >= 5);
await page.waitForTimeout(1800);
check('particles clean themselves up', (await page.locator('.fx-particle').count()) === 0);

// Mini player
const mp = page.locator('[data-testid=mini-play]');
check('taskbar mini player is present', await mp.count() === 1);
await mp.click();
await page.waitForTimeout(1200);
check('mini player starts playback', (await mp.getAttribute('aria-label')) === 'Pause');
check('mini player shows track title', /Teal Circuit|Sakura|Resonance/.test(await page.textContent('[data-testid=mini-title]')));
await page.locator('.mini-player [aria-label="Next track"]').click();
await page.waitForTimeout(800);
check('mini player skips tracks', /Sakura|Resonance/.test(await page.textContent('[data-testid=mini-title]')));

// Audio-reactive: variable exists and stays in range
await page.waitForTimeout(800);
const beat = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--beat').trim());
check('audio-reactive variable is published', beat !== '' && Number(beat) >= 0 && Number(beat) <= 1, `--beat=${beat}`);

// Karaoke
await page.dblclick('[data-icon=player]');
await page.waitForSelector('.win[data-app=player]');
await page.click('[data-testid=lyrics-tab]');
await page.waitForSelector('[data-testid=lyrics] .kl');
check('karaoke shows original demo lyrics', (await page.locator('.kl').count()) >= 8);
await page.waitForTimeout(1500);
check('karaoke highlights the current line', (await page.locator('.kl.now').count()) === 1);
const lrc = '[00:00.00]first line\n[00:02.00]second line\n[00:04.00]third line';
await page.setInputFiles('[data-testid=lrc-input]', { name: 'x.lrc', mimeType: 'text/plain', buffer: Buffer.from(lrc) });
await page.waitForTimeout(600);
check('imported .lrc replaces demo lyrics', (await page.locator('.kl').count()) === 3 && /first line/.test(await page.textContent('.kara')));
await page.screenshot({ path: new URL('./shots/06-karaoke.png', import.meta.url).pathname });

// Gallery: tags, favourites, zoom/pan, slideshow with music
await page.dblclick('[data-icon=gallery]');
await page.waitForSelector('.win[data-app=gallery] .gl-thumb');
check('gallery lists the collection with tag filters', (await page.locator('.win[data-app=gallery] .gl-thumb').count()) >= 10 && (await page.locator('.gl-tags .tag-chip').count()) > 5);
await page.click('.gl-tags [data-tag=snow]');
check('tag filter narrows results', (await page.locator('.win[data-app=gallery] .gl-thumb').count()) === 1);
await page.click('.win[data-app=gallery] .gl-thumb');
await page.waitForSelector('[data-testid=gl-view]');
await page.click('[data-testid=fav-toggle]');
check('favourite toggles', (await page.getAttribute('[data-testid=fav-toggle]', 'aria-pressed')) === 'true');
const box = await page.locator('.gl-frame').boundingBox();
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
await page.mouse.wheel(0, -300);
await page.waitForTimeout(250);
const zt = await page.textContent('[data-testid=gl-zoom]');
check('mouse wheel zooms', parseInt(zt) > 100, zt);
const tr0 = await page.getAttribute('[data-testid=gl-img]', 'style');
await page.mouse.down();
await page.mouse.move(box.x + box.width / 2 - 60, box.y + box.height / 2 - 30, { steps: 5 });
await page.mouse.up();
await page.waitForTimeout(250);
check('drag pans while zoomed', (await page.getAttribute('[data-testid=gl-img]', 'style')) !== tr0);
await page.keyboard.press('0');
check('0 resets zoom', (await page.textContent('[data-testid=gl-zoom]')) === '100%');
await page.fill('[data-testid=tag-input]', 'aurora');
await page.keyboard.press('Enter');
check('custom tag added', (await page.locator('.gl-taglist .tag-chip', { hasText: '#aurora' }).count()) === 1);
// slideshow: pick shortest interval, music should start
await page.selectOption('.gl-hud select', '3');
await page.click('[data-testid=slideshow-toggle]');
await page.waitForTimeout(500);
check('slideshow shows the now-playing track', (await page.locator('.gl-now').count()) === 1);
await page.click('.win[data-app=gallery] [aria-label^="Close"]').catch(() => undefined);
await page.reload();
check('favourites persisted to localStorage', await page.evaluate(() => JSON.parse(localStorage.getItem('miku-os:gallery:v1')).favs.includes('miku-08')));

check('no console errors', t.problems.length === 0, t.problems.slice(0, 2).join(' | '));
await t.close();
process.exit(done());
