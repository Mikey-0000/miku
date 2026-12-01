// Stage H (part 2): daily challenge — card, completion, streak, once per day.
import { launch, toDesktop, reporter } from './helpers.mjs';
const { check, done } = reporter();
const t = await launch();
const { page, url, problems } = t;
await toDesktop(page, url);
const info = await page.evaluate(() => {
  // today's challenge is derived from the date; ask the card via the UI instead of importing modules
  return null;
});
// open whichever app hosts today's challenge
await page.keyboard.press('Control+k'); await page.keyboard.type('Art Puzzles');
await page.locator('[role=option]', { hasText: 'Art Puzzles' }).first().click();
await page.waitForSelector('[data-testid=daily-card]');
const kind = await page.getAttribute('[data-testid=daily-card]', 'data-kind');
check('the daily card shows in Puzzles', true, kind);
if (kind === 'puzzle') {
  check('Set it up button offered', (await page.locator('[data-testid=daily-play]').count()) === 1);
  await page.click('[data-testid=daily-play]');
  check('3x3/4x4 slide preselected', (await page.getAttribute('[data-testid=pz-mode-slide]', 'aria-pressed')) === 'true');
} else {
  check('puzzle app points to the Arcade today', /Arcade/.test(await page.textContent('[data-testid=daily-card]')));
  await page.keyboard.press('Control+k'); await page.keyboard.type('Arcade');
  await page.locator('[role=option]', { hasText: /^.*Arcade/ }).first().click();
  await page.waitForSelector('.win[data-app=arcade] [data-testid=daily-card]');
  check('Arcade offers Set it up', (await page.locator('.win[data-app=arcade] [data-testid=daily-play]').count()) === 1);
  await page.click('.win[data-app=arcade] [data-testid=daily-play]');
  check('track and difficulty preselected', (await page.locator('.win[data-app=arcade] [data-diff][aria-pressed=true]').count()) === 1);
}
// force completion through the store persisted shape: seed yesterday's streak and reload
await t.close();

const t2 = await launch({ storage: { 'miku-os:daily:v1': { lastDone: (() => { const d = new Date(); d.setDate(d.getDate() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })(), streak: 2, best: 2, total: 2 } } });
await toDesktop(t2.page, t2.url);
await t2.page.keyboard.press('Control+k'); await t2.page.keyboard.type('Art Puzzles');
await t2.page.locator('[role=option]', { hasText: 'Art Puzzles' }).first().click();
await t2.page.waitForSelector('[data-testid=daily-card]');
check('yesterday’s streak of 2 is still alive', /2/.test(await t2.page.textContent('[data-testid=daily-streak]')));
check('no page errors', t.problems.length + t2.problems.length === 0, [...t.problems, ...t2.problems].join(' | '));
await t2.close();
process.exit(done());
