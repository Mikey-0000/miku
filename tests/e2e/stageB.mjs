// Stage B: file-manager upgrades (drag to move, trash/restore, preview) and lock-screen widgets.
import { launch, toDesktop, reporter } from './helpers.mjs';
const { check, done } = reporter();

// ── File manager
{
  const t = await launch();
  const { page, url, problems } = t;
  await toDesktop(page, url);
  await page.dblclick('[data-icon=explorer]');
  await page.waitForSelector('.win[data-app=explorer]');
  await page.click('.win[data-app=explorer] [data-place="/Documents"]');
  const item = (name) => page.locator(`.win[data-app=explorer] .fx-item[data-name="${name}"]`);
  check('Documents lists the sample files', (await item('shopping-list.txt').count()) === 1);

  // Preview pane
  await page.click('[data-testid=fx-preview-toggle]');
  await item('shopping-list.txt').click();
  await page.waitForSelector('[data-testid=fx-preview] .pv-text');
  check('preview pane shows the text of the selected file', (await page.textContent('[data-testid=fx-preview] .pv-text')).includes('leeks'));

  // New folder + drag a file into it
  await page.click('.win[data-app=explorer] button[title="New folder"]');
  await page.keyboard.type('Stuff');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  check('folder created and renamed', (await item('Stuff').count()) === 1);
  await item('shopping-list.txt').dragTo(item('Stuff'));
  await page.waitForTimeout(300);
  check('dragging a file onto a folder moves it', (await item('shopping-list.txt').count()) === 0);
  await item('Stuff').dblclick();
  await page.waitForTimeout(300);
  check('the moved file is inside the folder', (await item('shopping-list.txt').count()) === 1);

  // Trash and restore to the original place
  await item('shopping-list.txt').click();
  await page.keyboard.press('Delete');
  await page.waitForTimeout(300);
  check('Delete moves it to the Trash', (await item('shopping-list.txt').count()) === 0);
  await page.click('.win[data-app=explorer] [data-place="/Trash"]');
  await item('shopping-list.txt').click();
  await page.click('[data-testid=fx-restore]');
  await page.waitForTimeout(300);
  check('Restore removes it from the Trash', (await item('shopping-list.txt').count()) === 0);
  await page.click('.win[data-app=explorer] [data-place="/Documents"]');
  await item('Stuff').dblclick();
  await page.waitForTimeout(300);
  check('Restore puts it back in its original folder', (await item('shopping-list.txt').count()) === 1);

  // Drag onto a sidebar place (the Trash)
  await item('shopping-list.txt').dragTo(page.locator('.win[data-app=explorer] [data-place="/Trash"]'));
  await page.waitForTimeout(300);
  check('dragging onto the Trash place deletes (recoverably)', (await item('shopping-list.txt').count()) === 0);
  await page.click('.win[data-app=explorer] [data-place="/Trash"]');
  check('…and it is in the Trash with its origin remembered', (await item('shopping-list.txt').count()) === 1);
  await item('shopping-list.txt').click();
  check('preview notes the original folder', (await page.textContent('[data-testid=fx-preview]')).includes('Originally in /Documents/Stuff'));
  check('no console errors (file manager)', problems.filter((p) => !/favicon|autoplay/i.test(p)).length === 0, problems.slice(0, 2).join(' | '));
  await t.close();
}

// ── Lock-screen widgets (+ opt-in weather with mocked network and location)
{
  const t = await launch({
    storage: { 'miku-os:v1': { settings: { lockWeather: true } } },
    permissions: ['geolocation'],
    geolocation: { latitude: 51.5074, longitude: -0.1278 },
  });
  const { page, url, problems } = t;
  let requested = '';
  await page.route('https://api.open-meteo.com/**', (r) => {
    requested = r.request().url();
    return r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ current: { temperature_2m: 3.6, weather_code: 71, is_day: 0 } }) });
  });
  await toDesktop(page, url);
  await page.keyboard.press('Alt+l');
  await page.waitForSelector('[data-screen=lock] [data-testid=lock-widgets]');
  check('lock screen shows a now-playing card', (await page.textContent('[data-testid=lw-title]')).length > 0);
  check('card shows paused state and an up-next track', /PAUSED/.test(await page.textContent('.lw-np')) && /up next/.test(await page.textContent('.lw-np')));
  await page.click('[data-testid=lw-play]');
  await page.waitForTimeout(500);
  check('play button on the lock screen starts the music', /NOW PLAYING/.test(await page.textContent('.lw-np')));
  await page.waitForSelector('[data-testid=lw-weather] b', { timeout: 6000 });
  const wx = (await page.textContent('[data-testid=lw-weather]')).replace(/\s+/g, ' ');
  check('opt-in weather shows temperature and conditions', /4°C/.test(wx) && /Snow/.test(wx), wx);
  check('location sent to the weather API is coarse (1 decimal)', /latitude=51\.5&longitude=-0\.1&/.test(requested), requested);
  await page.keyboard.press('Enter');
  await page.waitForSelector('[data-testid=desktop]');
  check('no console errors (lock widgets)', problems.filter((p) => !/favicon|autoplay/i.test(p)).length === 0, problems.slice(0, 2).join(' | '));
  await t.close();
}

// ── Weather stays off by default (no request, no card)
{
  const t = await launch();
  const { page, url } = t;
  let hit = false;
  await page.route('https://api.open-meteo.com/**', (r) => { hit = true; return r.abort(); });
  await toDesktop(page, url);
  await page.keyboard.press('Alt+l');
  await page.waitForSelector('[data-testid=lock-widgets]');
  await page.waitForTimeout(800);
  check('weather is off by default: no network call and no card', !hit && (await page.locator('[data-testid=lw-weather]').count()) === 0);
  await t.close();
}
process.exit(done());
