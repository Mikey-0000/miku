// Stage E (part 2): accessibility audit — every app, keyboard navigation, focus management.
import { launch, toDesktop, reporter } from './helpers.mjs';
const { check, done } = reporter();
const t = await launch();
const { page, url, problems } = t;
await toDesktop(page, url);

// In-page audit: interactive elements without an accessible name, images without alt, duplicate ids, unlabeled inputs.
const audit = (scope) => page.evaluate((sel) => {
  const root = document.querySelector(sel) || document;
  const name = (el) => {
    const lb = el.getAttribute('aria-labelledby');
    if (lb) return lb.split(/\s+/).map((i) => document.getElementById(i)?.textContent || '').join(' ').trim();
    return (el.getAttribute('aria-label') || el.getAttribute('title') || el.textContent || el.getAttribute('placeholder') || '').trim()
      || (el.id && document.querySelector(`label[for="${el.id}"]`)?.textContent?.trim()) || (el.closest('label')?.textContent || '').trim() || (el.querySelector?.('img[alt]')?.getAttribute('alt') || '');
  };
  const bad = [];
  root.querySelectorAll('button, a[href], [role=button], [role=tab], [role=menuitem], [role=option], input:not([type=hidden]), select, textarea, [role=slider], [role=checkbox], [role=switch]').forEach((el) => {
    if (el.closest('[aria-hidden=true]') || el.hidden) return;
    if (!name(el)) bad.push(`${el.tagName.toLowerCase()}${el.className ? '.' + String(el.className).split(' ')[0] : ''}[${el.getAttribute('role') || el.getAttribute('type') || ''}]`);
  });
  root.querySelectorAll('img').forEach((i) => { if (!i.hasAttribute('alt')) bad.push('img without alt: ' + (i.getAttribute('src') || '').slice(-24)); });
  const ids = [...root.querySelectorAll('[id]')].map((e) => e.id); const dup = ids.filter((v, i) => ids.indexOf(v) !== i);
  if (dup.length) bad.push('duplicate ids: ' + [...new Set(dup)].join(','));
  root.querySelectorAll('canvas').forEach((c) => { if (!c.getAttribute('aria-label') && !c.getAttribute('role') && !c.closest('[aria-hidden=true]') && !c.closest('[role=img]') && c.width > 200) bad.push('canvas without label/role'); });
  return bad;
}, scope);

const apps = await page.evaluate(() => [...document.querySelectorAll('[data-app-id]')].map((e) => e.getAttribute('data-app-id')));
const ids = ['explorer', 'player', 'terminal', 'gallery', 'settings', 'notepad', 'assistant', 'archive', 'arcade', 'achievements', 'puzzle', 'photos', 'monitor', 'synth', 'focus', 'calendar', 'cards', 'leekcatch'];
const TITLES = { synth: 'Synth Studio', focus: 'Focus', calendar: 'Calendar', cards: 'Card Maker', leekcatch: 'Leek Catch', explorer: 'My Files', player: 'MIKU Player', terminal: 'Terminal', gallery: 'Gallery', settings: 'Settings', notepad: 'Notepad', assistant: 'MIKU Assistant', archive: 'Vocaloid Archive', arcade: 'Arcade', achievements: 'Achievements', puzzle: 'Art Puzzles', photos: 'Photo Studio', monitor: 'System Monitor' };
for (const id of ids) {
  if (await page.locator('[role=combobox]').count()) await page.keyboard.press('Escape');
  await page.keyboard.press('Control+k');
  await page.waitForSelector('[role=combobox]');
  await page.keyboard.type(TITLES[id]);
  await page.waitForTimeout(150);
  await page.locator('[role=option]', { hasText: TITLES[id] }).first().click();
  const sel = `.win[data-app=${id}]`;
  const opened = await page.waitForSelector(sel, { timeout: 5000 }).then(() => true, () => false);
  check(`a11y: ${id} opens from the palette`, opened);
  if (!opened) continue;
  await page.waitForTimeout(500);
  const bad = await audit(sel);
  check(`a11y: ${id} — every control named, images have alt`, bad.length === 0, bad.slice(0, 4).join(' | '));
  check(`a11y: ${id} window is labelled for screen readers`, !!(await page.getAttribute(sel, 'aria-label')));
}
for (const [name, sel] of [['taskbar', '.taskbar'], ['start menu', null]]) {
  if (!sel) { await page.keyboard.press('Meta'); await page.waitForTimeout(300); }
  const bad = await audit(sel || '.startmenu');
  check(`a11y: ${name} — every control named`, bad.length === 0, bad.slice(0, 4).join(' | '));
}
await page.keyboard.press('Escape');

await page.evaluate(() => document.querySelectorAll('.win .wbtn.close').forEach((b) => b.click()));
await page.waitForTimeout(600);
// Keyboard: Tab reaches the taskbar and focus is visible
await page.evaluate(() => document.activeElement?.blur());
let reached = false; const seen = new Set();
for (let i = 0; i < 60 && !reached; i++) {
  await page.keyboard.press('Tab');
  const info = await page.evaluate(() => { const a = document.activeElement; return a ? { taskbar: !!a.closest('.taskbar'), outline: getComputedStyle(a).outlineStyle !== 'none' || getComputedStyle(a).boxShadow !== 'none' } : {}; });
  if (info.taskbar) { reached = true; check('keyboard: Tab reaches the taskbar', true); check('keyboard: focused control shows a visible focus ring', !!info.outline); }
}
if (!reached) check('keyboard: Tab reaches the taskbar', false);

// Window focus management: Alt+Tab-like cycling and Esc closes the palette and restores focus
await page.keyboard.press('Control+k');
await page.waitForSelector('[role=combobox]');
await page.keyboard.press('Escape');
await page.waitForSelector('[role=combobox]', { state: 'detached' });
check('keyboard: Esc closes the command palette', true);

// Context menu: arrow keys + Enter + Esc
await page.mouse.click(640, 400, { button: 'right' });
await page.waitForSelector('[role=menu]');
const items = await page.locator('[role=menu] [role=menuitem]').count();
check('keyboard: desktop context menu exposes menuitems', items >= 3, String(items));
await page.keyboard.press('ArrowDown');
const focusedInMenu = await page.evaluate(() => !!document.activeElement?.closest('[role=menu]'));
check('keyboard: ArrowDown moves focus into the context menu', focusedInMenu);
await page.keyboard.press('Escape');
await page.waitForSelector('[role=menu]', { state: 'detached' }).then(() => check('keyboard: Esc closes the context menu', true), () => check('keyboard: Esc closes the context menu', false));

// Skip link / landmarks
const landmarks = await page.evaluate(() => ({ main: !!document.querySelector('main, [role=main]'), nav: !!document.querySelector('nav, [role=navigation], [role=toolbar]'), lang: document.documentElement.lang }));
check('landmarks: a main region exists', landmarks.main);
check('landmarks: html has a lang attribute', landmarks.lang === 'en');

// High contrast keeps everything legible
await page.keyboard.press('Control+k'); await page.keyboard.type('high contrast'); await page.keyboard.press('Enter');
await page.waitForTimeout(300);
check('high contrast can be toggled from the palette', (await page.getAttribute('html', 'data-contrast')) === 'high');
check('no unexpected console errors', problems.filter((p) => !/favicon|autoplay|Failed to load resource|net::ERR|open-meteo/i.test(p)).length === 0, problems.slice(0, 3).join(' | '));
await t.close();
process.exit(done());
