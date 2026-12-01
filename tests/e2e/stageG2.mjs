// Stage G (part 2): sound packs, Synth Studio, WAV export, custom boot and notification sounds.
import { readFileSync } from 'node:fs';
import { launch, toDesktop, reporter } from './helpers.mjs';
const { check, done } = reporter();
const t = await launch({ acceptDownloads: true });
const { page, url, problems } = t;
// Spy on Web Audio so we can verify what is played
await page.addInitScript(() => {
  window.__audio = { osc: [], buf: 0 };
  const os = OscillatorNode.prototype.start;
  OscillatorNode.prototype.start = function (...a) { window.__audio.osc.push(this.type); return os.apply(this, a); };
  const bs = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...a) { if (this.buffer && this.buffer.duration > 0.3 && this.buffer.length !== this.context.sampleRate * 0.5) window.__audio.buf++; return bs.apply(this, a); };
});
await toDesktop(page, url);
const open = async (name, sel) => { await page.keyboard.press('Control+k'); await page.keyboard.type(name); await page.locator('[role=option]', { hasText: name }).first().click(); await page.waitForSelector(sel); };
const types = () => page.evaluate(() => [...new Set(window.__audio.osc)]);
const reset = () => page.evaluate(() => { window.__audio.osc = []; window.__audio.buf = 0; });

// ── Sound packs
await open('Settings', '.win[data-app=settings]');
await page.click('.win[data-app=settings] [role=tab]:has-text("Sound")');
check('four sound packs are offered', (await page.locator('[data-pack]').count()) === 4);
for (const [pack, want] of [['chiptune', 'square'], ['sakura', 'sine'], ['glitch', 'sawtooth']]) {
  await page.click(`[data-pack=${pack}]`);
  await page.waitForTimeout(150);
  await reset();
  await page.click('button:has-text("Test notification")');
  await page.waitForTimeout(200);
  const ty = await types();
  check(`pack "${pack}" changes the waveform (${want})`, ty.includes(want), ty.join(','));
}
await page.click('[data-pack=classic]');
await reset();
await page.click('button:has-text("Test notification")');
await page.waitForTimeout(200);
{ const ty = await types(); check('classic keeps the original sine blips', ty.includes('sine') && !ty.includes('sawtooth'), ty.join(',')); }
check('pack choice is saved', (await page.evaluate(() => localStorage.getItem('miku-os:v1'))).includes('classic'));
check('custom boot/notification buttons are disabled until you make one', (await page.isDisabled('[data-testid=boot-custom]')) && (await page.isDisabled('[data-testid=ring-custom]')));

// ── Synth Studio
await open('Synth Studio', '[data-testid=synth]');
check('Synth Studio opens with a demo pattern', (await page.locator('.syn-cell.on').count()) > 8);
check('sequencer is 8 melody + 3 drum rows × 16 steps', (await page.locator('.syn-cell').count()) === 11 * 16);
const before = await page.locator('.syn-cell.on').count();
await page.click('[data-cell=m0-1]');
check('clicking a cell toggles it', (await page.locator('.syn-cell.on').count()) === before + 1 && (await page.getAttribute('[data-cell=m0-1]', 'aria-pressed')) === 'true');
await page.click('[data-testid=syn-clear]');
check('Clear empties the grid', (await page.locator('.syn-cell.on').count()) === 0);
await page.click('[data-testid=syn-play]');
await page.waitForTimeout(300);
check('Play with an empty grid is silent but running', (await page.getAttribute('[data-testid=syn-play]', 'aria-pressed')) === 'true');
await page.click('[data-testid=syn-play]');
await page.click('.synth button:has-text("Demo")');
await reset();
await page.click('[data-testid=syn-play]');
await page.waitForSelector('.syn-cell.now', { timeout: 3000 });
const s1 = await page.evaluate(() => [...document.querySelectorAll('.syn-cell.now')].map((e) => e.dataset.cell.split('-')[1])[0]);
await page.waitForTimeout(700);
const s2 = await page.evaluate(() => [...document.querySelectorAll('.syn-cell.now')].map((e) => e.dataset.cell.split('-')[1])[0]);
check('the playhead moves across the steps', !!s1 && !!s2 && s1 !== s2, `${s1}→${s2}`);
const ty = await types();
check('playback uses the voice oscillators (diva = sawtooth) and drums', ty.includes('sawtooth') && ty.length >= 2, ty.join(','));
await page.click('[data-testid=syn-play]');
await page.waitForTimeout(150);
check('Stop clears the playhead', (await page.locator('.syn-cell.now').count()) === 0);

await page.selectOption('[data-testid=syn-voice]', 'chip');
await reset();
await page.click('.syn-key[data-midi]:not(.black)');
await page.waitForTimeout(100);
check('clicking a key plays the selected voice (8-bit = square)', (await types()).includes('square'));
await reset();
await page.focus('[data-testid=synth]');
await page.keyboard.press('KeyA');
await page.waitForTimeout(100);
check('the computer keyboard plays notes too', (await page.evaluate(() => window.__audio.osc.length)) > 0);

// Export
const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), page.click('[data-testid=syn-export]')]);
check('Export WAV downloads a .wav', /\.wav$/.test(dl.suggestedFilename()), dl.suggestedFilename());
await dl.saveAs('/tmp/loop.wav');
const w = readFileSync('/tmp/loop.wav');
check('it is a real stereo 44.1 kHz WAV', w.toString('ascii', 0, 4) === 'RIFF' && w.toString('ascii', 8, 12) === 'WAVE' && w.readUInt16LE(22) === 2 && w.readUInt32LE(24) === 44100, `${w.length} bytes`);
let peak = 0; for (let i = 44; i < w.length - 1; i += 2) peak = Math.max(peak, Math.abs(w.readInt16LE(i)));
check('the audio is not silent and does not clip', peak > 4000 && peak < 32767, String(peak));
const dur = (w.length - 44) / 4 / 44100;
check('two bars of the loop were rendered (~4 s at 128 BPM + tail)', dur > 3.5 && dur < 5.5, dur.toFixed(2) + ' s');

// Custom boot + notification sounds
await page.click('[data-testid=syn-boot]');
await page.waitForFunction(() => JSON.parse(localStorage.getItem('miku-os:v1') || '{}').settings?.bootSound === 'custom' || JSON.stringify(JSON.parse(localStorage.getItem('miku-os:v1') || '{}')).includes('"bootSound":"custom"'));
check('"Use as boot sound" switches the setting to custom', true);
await page.click('[data-testid=syn-ring]');
await page.waitForSelector('.toast:has-text("Notification sound set")');
const stored = await page.evaluate(async () => { const db = await new Promise((res) => { const r = indexedDB.open('miku-os', 1); r.onsuccess = () => res(r.result); }); const get = (k) => new Promise((res) => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); }); const b = await get('user-boot-sound'); const r = await get('user-ring-sound'); return { boot: b instanceof Blob && b.type === 'audio/wav' && b.size, ring: r instanceof Blob && r.size }; });
check('both sounds are stored as WAV blobs', !!stored.boot && !!stored.ring && stored.ring < stored.boot, JSON.stringify(stored));

await open('Settings', '.win[data-app=settings]');
await page.click('.win[data-app=settings] [role=tab]:has-text("Sound")');
check('Settings now lets you toggle them', !(await page.isDisabled('[data-testid=boot-custom]')) && (await page.getAttribute('[data-testid=boot-custom]', 'aria-pressed')) === 'true');
await page.waitForTimeout(500);
await reset();
await page.click('button:has-text("Test startup")');
await page.waitForTimeout(400);
check('Test startup now plays your loop (a decoded buffer), not the pack jingle', (await page.evaluate(() => window.__audio.buf)) >= 1);
await reset();
await page.click('button:has-text("Test notification")');
await page.waitForTimeout(300);
check('the notification test plays your loop too', (await page.evaluate(() => window.__audio.buf)) >= 1);
await page.click('[data-testid=ring-custom]');
await reset();
await page.click('button:has-text("Test notification")');
await page.waitForTimeout(300);
check('switching back restores the pack sound', (await page.evaluate(() => window.__audio.buf)) === 0 && (await types()).length > 0);
check('no unexpected console errors', problems.filter((p) => !/favicon|autoplay|Failed to load resource|net::ERR|open-meteo/i.test(p)).length === 0, problems.slice(0, 3).join(' | '));
await t.close();
process.exit(done());
