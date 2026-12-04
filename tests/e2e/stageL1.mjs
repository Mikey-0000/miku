// Stage L1: demo tracks hide once you import music (and the Settings override).
import { launch, toDesktop, reporter } from './helpers.mjs';
const { check, done } = reporter();
const open = async (page, title) => { await page.keyboard.press('Control+k'); await page.keyboard.type(title); await page.locator('[role=option]', { hasText: title }).first().click(); };
const wav = () => {
  const n = 8000, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(8000, 24); b.writeUInt32LE(16000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  return b;
};
{
  const t = await launch();
  const { page, url, problems } = t;
  await toDesktop(page, url);
  await open(page, 'MIKU Player');
  await page.waitForSelector('[data-testid=audio-input]', { state: 'attached' });
  const before = await page.locator('[data-track]').count();
  check('demo tracks are listed at first', before >= 3, String(before));
  await page.setInputFiles('[data-testid=audio-input]', { name: 'my-song.wav', mimeType: 'audio/wav', buffer: wav() });
  await page.waitForTimeout(1200);
  check('after importing, only your song remains', (await page.locator('[data-track]').count()) === 1);
  await open(page, 'Settings');
  await page.locator('.st-tab', { hasText: 'Sound' }).dispatchEvent('click');
  await page.locator('[data-demo-btn=on]').dispatchEvent('click');
  await page.waitForTimeout(300);
  check('"Always show" brings demos back', (await page.locator('[data-track]').count()) === before + 1);
  await page.locator('[data-demo-btn=off]').dispatchEvent('click');
  await page.waitForTimeout(300);
  check('"Hide" leaves just your song', (await page.locator('[data-track]').count()) === 1);
  check('no console problems', problems.length === 0, problems.slice(0, 2).join(' | '));
  await t.close?.();
}
done();
