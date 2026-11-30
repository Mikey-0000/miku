// Stage 5: achievements, concert mode, 3:39 event, smarter Assistant, terminal stage command.
import { launch, toDesktop, reporter } from './helpers.mjs';
const { check, done } = reporter();

// ── 3:39 event: freeze the clock at 03:39 before the page loads
{
  const t = await launch();
  const { page, url } = t;
  await page.clock.install({ time: new Date('2026-03-09T03:39:10') });
  await toDesktop(page, url);
  await page.clock.runFor(5000);
  await page.waitForSelector('[data-overlay=sanku]', { timeout: 8000 }).then(
    () => check('3:39 triggers the Sanku Time overlay', true),
    () => check('3:39 triggers the Sanku Time overlay', false),
  );
  const unlocked = await page.evaluate(() => JSON.parse(localStorage.getItem('miku-os:v1')).unlocked || []);
  check('3:39 unlocks the sanku wallpaper', unlocked.includes('sanku'), JSON.stringify(unlocked));
  await t.close();
}

const t = await launch();
const { page, url, problems } = t;
await toDesktop(page, url);

async function openViaMenu(id) {
  await page.click('[data-testid=start-btn], .start-btn');
  await page.fill('[data-testid=start-menu] input', id);
  await page.keyboard.press('Enter');
  await page.waitForSelector(`.win[data-app=${id}]`, { timeout: 5000 });
  await page.waitForTimeout(400);
}

// ── Concert mode via shortcut, exit with Esc
await page.keyboard.press('Alt+c');
await page.waitForSelector('[data-testid=stage]', { timeout: 4000 }).then(
  () => check('Alt+C opens Concert Mode', true),
  () => check('Alt+C opens Concert Mode', false),
);
check('concert mode shows art', (await page.locator('[data-testid=stage-art]').count()) === 1);
await page.keyboard.press('Escape');
await page.waitForTimeout(400);
check('Esc leaves Concert Mode', (await page.locator('[data-testid=stage]').count()) === 0);

// ── Terminal command
await page.dblclick('[data-icon=terminal]');
await page.waitForSelector('.win[data-app=terminal]');
const term = page.locator('.win[data-app=terminal] input').first();
await term.fill('stage');
await term.press('Enter');
await page.waitForSelector('[data-testid=stage]', { timeout: 4000 }).then(
  () => check('terminal "stage" opens Concert Mode', true),
  () => check('terminal "stage" opens Concert Mode', false),
);
await page.keyboard.press('Escape');
await page.waitForTimeout(400);

// ── Assistant natural-language commands
await openViaMenu('assistant');
const say = async (txt) => {
  await page.fill('input[aria-label="Message to assistant"]', txt);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
};
await say('play something upbeat');
await page.waitForTimeout(800);
check('"play something upbeat" starts music (mini player shows Pause)', (await page.locator('[data-testid=mini-play][aria-label=Pause]').count()) === 1);
await say('snap left');
const snapped = await page.evaluate(() => {
  const el = document.querySelector('.win[data-app=assistant]');
  const r = el.getBoundingClientRect();
  return r.x < 3 && Math.abs(r.width - innerWidth / 2) < 4;
});
check('"snap left" snaps the window', snapped);

// ── Achievements app
await openViaMenu('achievements');
await page.waitForSelector('[data-testid=achievements]', { timeout: 5000 });
const txt = (await page.textContent('[data-testid=achievements]')).replace(/\s+/g, ' ');
check('Achievements app lists unlocks (Power On, Tiler, Stage Fright)', /Power On/.test(txt) && /Tiler/.test(txt) && /Stage Fright/.test(txt));
const ach = await page.evaluate(() => JSON.parse(localStorage.getItem('miku-os:ach:v1')));
const ids = JSON.stringify(ach).slice(0, 300);
check('achievement state persisted', !!ach, ids);
await page.screenshot({ path: 'tests/e2e/shots/05-achievements.png' }).catch(() => {});

check('no console errors', problems.filter((p) => !/favicon|autoplay/i.test(p)).length === 0, problems.slice(0, 2).join(' | '));
await t.close();
process.exit(done());
