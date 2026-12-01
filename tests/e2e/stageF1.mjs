// Stage F (part 1): export everything to one file and restore it — including binary data.
import { writeFileSync, readFileSync } from 'node:fs';
import { launch, toDesktop, reporter } from './helpers.mjs';
const { check, done } = reporter();
const t = await launch({ acceptDownloads: true, storage: { 'miku-os:v1': { settings: { theme: 'sakura', username: 'tester' } }, 'miku-os:weather:v1': { cached: true } } });
const { page, url, problems } = t;
await toDesktop(page, url);

// Put some data in IndexedDB, including a real binary image, through the app's own wallpaper-drop path.
await page.evaluate(async () => {
  const open = () => new Promise((res) => { const r = indexedDB.open('miku-os', 1); r.onsuccess = () => res(r.result); });
  const db = await open();
  const png = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0));
  await new Promise((res) => { const tx = db.transaction(['images', 'kv'], 'readwrite'); tx.objectStore('images').put(new Blob([png], { type: 'image/png' }), 'test-img'); tx.objectStore('kv').put({ marker: 'hello', n: [1, 2, 3] }, 'test-kv'); tx.oncomplete = res; });
});

await page.keyboard.press('Alt+,');
await page.waitForSelector('.win[data-app=settings]');
await page.click('.win[data-app=settings] [role=tab]:has-text("System")');
const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-testid=backup-export]')]);
check('export downloads a dated .json file', /^miku-os-backup-\d{4}-\d{2}-\d{2}\.json$/.test(dl.suggestedFilename()), dl.suggestedFilename());
await dl.saveAs('/tmp/backup.json');
const f = JSON.parse(readFileSync('/tmp/backup.json', 'utf8'));
check('file is tagged as a MIKU OS backup', f.format === 'miku-os-backup' && f.version === 1);
check('settings are included', 'miku-os:v1' in f.local);
check('the weather cache is NOT included', !('miku-os:weather:v1' in f.local));
check('binary images are packed (base64) in the file', f.idb.images.some((r) => r.key === 'test-img' && r.value.$bin && r.value.mime === 'image/png'));
check('plain IndexedDB values are included', f.idb.kv.some((r) => r.key === 'test-kv' && r.value.marker === 'hello'));

// Wipe the data, then restore from the file.
await page.evaluate(async () => {
  localStorage.clear();
  const db = await new Promise((res) => { const r = indexedDB.open('miku-os', 1); r.onsuccess = () => res(r.result); });
  await new Promise((res) => { const tx = db.transaction(['images', 'kv'], 'readwrite'); tx.objectStore('images').clear(); tx.objectStore('kv').delete('test-kv'); tx.oncomplete = res; });
});
check('data really is wiped before restoring', (await page.evaluate(() => localStorage.getItem('miku-os:v1'))) === null);
await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), page.setInputFiles('[data-testid=backup-import]', '/tmp/backup.json')]);
await page.waitForSelector('[data-screen=poweroff], [data-screen=boot], [data-screen=lock], [data-testid=desktop]');
const s = await page.evaluate(() => JSON.parse(localStorage.getItem('miku-os:v1') || '{}'));
check('settings are restored after import', JSON.stringify(s).includes('sakura') && JSON.stringify(s).includes('tester'));
const back = await page.evaluate(async () => {
  const db = await new Promise((res) => { const r = indexedDB.open('miku-os', 1); r.onsuccess = () => res(r.result); });
  const get = (st, k) => new Promise((res) => { const q = db.transaction(st).objectStore(st).get(k); q.onsuccess = () => res(q.result); });
  const img = await get('images', 'test-img'); const kv = await get('kv', 'test-kv');
  return { isBlob: img instanceof Blob, type: img?.type, size: img?.size, kv };
});
check('the image comes back as a real Blob with the same type', back.isBlob && back.type === 'image/png' && back.size > 50, JSON.stringify(back));
check('IndexedDB values are restored', back.kv?.marker === 'hello' && back.kv.n.length === 3);
check('the weather cache did not come back', (await page.evaluate(() => localStorage.getItem('miku-os:weather:v1'))) === null);

// Bad files are refused and change nothing
writeFileSync('/tmp/bad.json', '{"format":"nope"}');
await toDesktop(page, url);
await page.keyboard.press('Alt+,');
await page.waitForSelector('.win[data-app=settings]');
await page.click('.win[data-app=settings] [role=tab]:has-text("System")');
await page.setInputFiles('[data-testid=backup-import]', '/tmp/bad.json');
await page.waitForSelector('.toast:has-text("Import failed")');
check('an invalid file is refused with a notification', true);
check('…and the existing data is untouched', (await page.evaluate(() => localStorage.getItem('miku-os:v1') || '')).includes('sakura'));
check('no unexpected console errors', problems.filter((p) => !/favicon|autoplay|Failed to load resource|net::ERR|open-meteo/i.test(p)).length === 0, problems.slice(0, 3).join(' | '));
await t.close();
process.exit(done());
