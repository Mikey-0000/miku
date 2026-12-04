// Stage D: Art Puzzles and Photo Studio.
import { launch, toDesktop, reporter } from './helpers.mjs';
const { check, done } = reporter();
const t = await launch();
const { page, url, problems } = t;
await toDesktop(page, url);

const openApp = async (query, appId) => {
  await page.keyboard.press('Control+k');
  await page.waitForSelector('.palette input:focus');
  await page.keyboard.type(query);
  await page.keyboard.press('Enter');
  await page.waitForSelector(`.win[data-app=${appId}]`, { timeout: 5000 });
  await page.waitForTimeout(500);
};
const readBoard = () => page.evaluate(() => [...document.querySelectorAll('[data-testid=pz-board] .pz-tile')].map((b) => ({ tile: Number(b.dataset.tile), pos: Number(b.dataset.pos) })).sort((a, b) => a.pos - b.pos).map((x) => x.tile));
const clickPos = (pos) => page.click(`[data-testid=pz-board] .pz-tile[data-pos="${pos}"]`, { force: true });

// ── Art Puzzles
await openApp('art puzzles', 'puzzle');
check('puzzle opens with a shuffled 3×3 board', (await readBoard()).length === 9 && (await page.getAttribute('[data-testid=pz-board]', 'data-solved')) === 'false');
await page.waitForFunction(() => document.querySelector('.pz-tile')?.style.backgroundImage.includes('data:image'), null, { timeout: 5000 });
check('tiles show the picture (square-cropped sprite sheet)', true);

// Sliding: illegal move ignored, legal move counted, arrow key moves
let b = await readBoard();
const blank = b.indexOf(8);
const nonAdjacent = b.map((_, i) => i).find((i) => i !== blank && Math.floor(i / 3) !== Math.floor(blank / 3) && i % 3 !== blank % 3);
await clickPos(nonAdjacent);
check('clicking a tile that cannot move does nothing', (await page.textContent('[data-testid=pz-moves]')).startsWith('0 '));
const adj = [blank - 3, blank + 3, blank - 1, blank + 1].find((i) => i >= 0 && i < 9 && (Math.abs(i - blank) === 3 || Math.floor(i / 3) === Math.floor(blank / 3)));
await clickPos(adj);
check('a legal move is counted', (await page.textContent('[data-testid=pz-moves]')).startsWith('1 '));
const before = await readBoard();
await page.focus('[data-testid=pz-board]');
const bl = before.indexOf(8);
const key = bl + 3 < 9 ? 'ArrowUp' : 'ArrowDown';
await page.keyboard.press(key);
const after = await readBoard();
check('arrow keys slide a tile into the gap', JSON.stringify(before) !== JSON.stringify(after) && (await page.textContent('[data-testid=pz-moves]')).startsWith('2 '));

// Solve the sliding puzzle with BFS (3×3) by clicking tiles
const solveBfs = (start) => {
  const goal = '012345678';
  const key0 = start.join('');
  const prev = new Map([[key0, null]]);
  const q = [start];
  for (let qi = 0; qi < q.length; qi++) {
    const cur = q[qi];
    if (cur.join('') === goal) break;
    const bpos = cur.indexOf(8);
    const r = Math.floor(bpos / 3), c = bpos % 3;
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nr = r + dr, nc = c + dc;
      if (nr < 0 || nr > 2 || nc < 0 || nc > 2) continue;
      const np = nr * 3 + nc;
      const nx = cur.slice();
      [nx[bpos], nx[np]] = [nx[np], nx[bpos]];
      const k = nx.join('');
      if (!prev.has(k)) { prev.set(k, { from: cur.join(''), tilePos: np }); q.push(nx); }
    }
  }
  const moves = [];
  for (let k = goal; prev.get(k); k = prev.get(k).from) moves.push(prev.get(k).tilePos);
  // tilePos is the position the tile moved FROM (new blank position) — reverse the path order
  const path = [];
  let k = goal;
  while (prev.get(k)) { const p = prev.get(k); path.push(p); k = p.from; }
  return path.reverse();
};
const board = await readBoard();
// replay: for each step, the tile at position tilePos slides into the blank
const steps = solveBfs(board);
for (const s of steps) await clickPos(s.tilePos);
await page.waitForSelector('[data-testid=pz-win]', { timeout: 8000 }).then(() => check(`BFS-solved 3×3 sliding puzzle shows the win screen (${steps.length} moves)`, true), () => check('sliding puzzle win screen', false));
check('win screen reports a leaderboard rank', /rank #1/.test(await page.textContent('[data-testid=pz-win]')));
check('leaderboard lists the run', (await page.locator('[data-testid=pz-board-table] tr').count()) === 1);
await page.click('[data-testid=pz-win] button');

// Jigsaw swap mode: solve by selection sort via click-click swaps
await page.click('[data-testid=pz-mode-swap]');
await page.waitForTimeout(200);
let sb = await readBoard();
check('swap mode shuffles a fresh board', JSON.stringify(sb) !== JSON.stringify([0, 1, 2, 3, 4, 5, 6, 7, 8]));
for (let i = 0; i < 9; i++) {
  const j = sb.indexOf(i);
  if (j === i) continue;
  await clickPos(j);
  await clickPos(i);
  [sb[i], sb[j]] = [sb[j], sb[i]];
}
await page.waitForSelector('[data-testid=pz-win]', { timeout: 5000 }).then(() => check('swap puzzle solved by click-click swaps', true), () => check('swap puzzle solved', false));
await page.click('[data-testid=pz-win] button');
// Drag-swap
sb = await readBoard();
await page.dragAndDrop('[data-testid=pz-board] .pz-tile[data-pos="0"]', '[data-testid=pz-board] .pz-tile[data-pos="1"]');
const sb2 = await readBoard();
check('dragging a piece onto another swaps them', sb2[0] === sb[1] && sb2[1] === sb[0]);
await page.click('[data-testid=pz-size-4]');
await page.waitForTimeout(200);
check('board size can change (4×4)', (await readBoard()).length === 16);
const ach1 = await page.evaluate(() => JSON.parse(localStorage.getItem('miku-os:ach:v1')).unlocked);
check('solving a puzzle unlocks the Puzzler achievement', ach1.includes('puzzler'), JSON.stringify(ach1));

// ── Photo Studio
await openApp('photo studio', 'photos');
await page.waitForFunction(() => { const c = document.querySelector('[data-testid=ps-canvas]'); return c && c.width > 10; }, null, { timeout: 8000 });
const size0 = await page.textContent('[data-testid=ps-size]');
check('Photo Studio loads a picture', /\d+ × \d+ px/.test(size0), size0);
const spread = () => page.evaluate(() => {
  const c = document.querySelector('[data-testid=ps-canvas]');
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let max = 0;
  for (let i = 0; i < d.length; i += 4 * 97) max = Math.max(max, Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]));
  return max;
});
const colourful = await spread();
check('original is colourful', colourful > 25, `spread ${colourful}`);
await page.click('[data-preset=noir]');
await page.waitForTimeout(250);
const gray = await spread();
check('Noir preset renders in grayscale on the canvas', gray <= 3, `spread ${gray}`);
check('canvas exposes the active filter', (await page.getAttribute('[data-testid=ps-canvas]', 'data-filter')).includes('grayscale(100%)'));
await page.click('[data-tab=adjust]');
await page.fill('[data-adjust=saturate]', '150').catch(async () => { await page.locator('[data-adjust=saturate]').evaluate((el) => { el.value = '150'; el.dispatchEvent(new Event('input', { bubbles: true })); }); });
await page.click('[data-tab=filters]');
await page.click('[data-preset=original]');
await page.waitForTimeout(250);
check('Original preset restores colour', (await spread()) > 25);

// Crop
await page.click('[data-tab=crop]');
await page.waitForSelector('[data-testid=ps-crop]');
await page.click('[data-aspect="1:1"]');
await page.waitForTimeout(200);
const sq = (await page.textContent('[data-testid=ps-size]')).match(/(\d+) × (\d+)/);
check('1:1 crop gives a square output', sq && sq[1] === sq[2], sq?.[0]);
const h = await page.locator('[data-handle=se]').boundingBox();
await page.mouse.move(h.x + 8, h.y + 8);
await page.mouse.down();
await page.mouse.move(h.x - 120, h.y - 120, { steps: 6 });
await page.mouse.up();
const sq2 = (await page.textContent('[data-testid=ps-size]')).match(/(\d+) × (\d+)/);
check('dragging a corner shrinks the crop and keeps it square', Number(sq2[1]) < Number(sq[1]) && sq2[1] === sq2[2], sq2[0]);
await page.click('[data-aspect=free]');
await page.click('button:has-text("Reset crop")');
const full = (await page.textContent('[data-testid=ps-size]')).match(/(\d+) × (\d+)/);
await page.click('[data-testid=ps-rotate]');
await page.waitForTimeout(200);
const rot = (await page.textContent('[data-testid=ps-size]')).match(/(\d+) × (\d+)/);
check('rotate 90° swaps the output dimensions', rot[1] === full[2] && rot[2] === full[1], `${full[0]} → ${rot[0]}`);
await page.click('[data-testid=ps-rotate]'); await page.click('[data-testid=ps-rotate]'); await page.click('[data-testid=ps-rotate]');

// Stickers
await page.click('[data-tab=stickers]');
await page.click('[data-sticker="♥"]');
check('adding a sticker', (await page.getAttribute('[data-testid=ps-canvas]', 'data-stickers')) === '1');
await page.fill('[data-testid=ps-text]', 'MIKU');
await page.click('button:has-text("Add")');
check('custom text sticker', (await page.getAttribute('[data-testid=ps-canvas]', 'data-stickers')) === '2');
const cb = await page.locator('[data-testid=ps-canvas]').boundingBox();
await page.mouse.click(cb.x + cb.width / 2, cb.y + cb.height / 2); // select the topmost sticker
await page.waitForSelector('[data-testid=ps-sel]');
await page.click('[data-testid=ps-del]');
check('selected sticker can be deleted', (await page.getAttribute('[data-testid=ps-canvas]', 'data-stickers')) === '1');

// Drop a file into the studio
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const dt = await page.evaluateHandle((b64) => {
  const bin = atob(b64); const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  const d = new DataTransfer(); d.items.add(new File([u8], 'dropped.png', { type: 'image/png' })); return d;
}, png.toString('base64'));
await page.dispatchEvent('[data-testid=photo-studio]', 'drop', { dataTransfer: dt });
await page.waitForFunction(() => document.querySelector('[data-testid=ps-size]')?.textContent.startsWith('1 × 1'), null, { timeout: 5000 }).then(() => check('dropping an image file opens it', true), () => check('dropping an image file opens it', false));

// Export: back to a Miku picture, edit, save + wallpaper
await page.click('[data-tab=open]');
await page.click('.win[data-app=photos] [data-src=miku-08]');
await page.waitForTimeout(500);
await page.click('[data-tab=filters]');
await page.click('[data-preset=sakura]');
await page.click('[data-testid=ps-save]');
await page.waitForSelector('.toast:has-text("Saved to Gallery")', { timeout: 20000 }).then(() => check('Save to Gallery confirms with a notification', true), () => check('Save to Gallery confirms with a notification', false));
await page.click('[data-testid=ps-wallpaper]');
await page.waitForFunction(() => JSON.parse(localStorage.getItem('miku-os:v1')).settings.wallpaper.startsWith('img:'), null, { timeout: 15000 }).catch(() => undefined);
const wp = await page.evaluate(() => JSON.parse(localStorage.getItem('miku-os:v1')).settings.wallpaper);
check('Set as wallpaper applies the edited image', wp.startsWith('img:'), wp);
await openApp('gallery', 'gallery');
await page.waitForTimeout(600);
const names = await page.locator('.win[data-app=gallery] img[alt$="-edit.png"]').count();
check('edited image appears in the Gallery', names >= 1, `${names} edited image(s)`);
const ach2 = await page.evaluate(() => JSON.parse(localStorage.getItem('miku-os:ach:v1')).unlocked);
check('exporting unlocks the Photographer achievement', ach2.includes('photographer'), JSON.stringify(ach2));

check('no console errors', problems.filter((p) => !/favicon|autoplay|willReadFrequently/i.test(p)).length === 0, problems.slice(0, 3).join(' | '));
await t.close();
process.exit(done());
