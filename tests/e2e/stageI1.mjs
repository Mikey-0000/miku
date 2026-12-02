// Stage I (part 1): terminal — Tab completion, pipes, redirection, mpm, games.
import { launch, toDesktop, reporter } from './helpers.mjs';
const { check, done } = reporter();
const t = await launch();
const { page, url, problems } = t;
await toDesktop(page, url);
await page.keyboard.press('Control+k'); await page.keyboard.type('Terminal');
await page.locator('[role=option]', { hasText: /Terminal/ }).first().click();
await page.waitForSelector('.term-in');
const run = async (cmd) => { await page.fill('.term-in', cmd); await page.keyboard.press('Enter'); await page.waitForTimeout(60); };
const out = () => page.textContent('.term-out');
// Tab completion
await page.fill('.term-in', 'mpm inst'); await page.keyboard.press('Tab');
check('Tab completes the shared prefix', (await page.inputValue('.term-in')) === 'mpm install');
await page.fill('.term-in', 'open ter'); await page.keyboard.press('Tab');
check('Tab completes an app name', (await page.inputValue('.term-in')).trim() === 'open terminal');
await page.fill('.term-in', '');
// pipes
await run('echo Hello Leek | upper');
check('pipe to upper', (await out()).includes('HELLO LEEK'));
await run('ls -a | wc -l');
const tl = await page.locator('.term-out .tl:not(.prompt-line)').allTextContents();
check('ls | wc -l prints a number', /^\d+$/.test(tl[tl.length - 1].trim()), tl[tl.length - 1]);
// redirection
await run('echo remember the leeks > todo.txt');
await run('cat todo.txt | grep leeks');
check('redirect then cat | grep', ((await out()).match(/remember the leeks/g) || []).length >= 2);
// package manager
await run('cowsay moo');
check('uninstalled package refuses politely', /not installed/.test(await out()));
await run('mpm install cowsay');
check('install shows a progress log', /Installed cowsay/.test(await out()));
await run('cowsay moo');
check('the new command works', /< moo >/.test(await out()));
await page.reload(); await page.waitForTimeout(100);
// persisted? (state is kept in localStorage; the terminal window itself is gone after reload)
const saved = await page.evaluate(() => localStorage.getItem('miku-os:pkgs:v1'));
check('install persisted', /cowsay/.test(saved || ''), saved || '');
await toDesktop(page, url);
await page.keyboard.press('Control+k'); await page.keyboard.type('Terminal');
await page.locator('[role=option]', { hasText: /Terminal/ }).first().click();
await page.waitForSelector('.term-in');
await run('cowsay again');
check('command still installed after reload', /< again >/.test(await out()));
await run('mpm remove cowsay');
await run('cowsay x');
check('remove works', /not installed — try/.test(await out()));
// games
await run('play guess');
check('prompt changes while a game runs', /guess>/.test(await page.textContent('.prompt-line .ps')));
await run('ls');
check('input goes to the game', /whole number/.test(await out()));
await run('q');
check('quit returns to the shell', /guest@miku/.test(await page.textContent('.prompt-line .ps')));
await run('play hangman'); await run('q');
check('hangman reveals the word on quit', /It was "/.test(await out()));
check('no page errors', problems.length === 0, problems.join(' | '));
await t.close();
process.exit(done());
