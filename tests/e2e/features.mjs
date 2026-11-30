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

// Settings toggles
check('no console errors', t.problems.length === 0, t.problems.slice(0, 2).join(' | '));
await t.close();
process.exit(done());
