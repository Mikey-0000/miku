import test from 'node:test';
import assert from 'node:assert/strict';
import { commonPrefix, complete, execute, type TermCtx } from '../../src/services/terminal';
import { applyFilter, mpm, playGame, splitRedirect, splitUnquoted, startGame, PACKAGES } from '../../src/services/termExtras';
import { createInitialFs } from '../../src/data/initialFs';
import { getNode, type FsFile } from '../../src/services/vfs';

const root = createInitialFs(1);
const ctx = (over: Partial<TermCtx> = {}): TermCtx => ({
  cwd: '/', root, discovered: [], read: (p) => ((getNode(root, p) as FsFile | null)?.content ?? null),
  runningApps: [], history: [], startedAt: 0, now: () => 61_000, installed: [], rnd: () => 0.5, ...over,
});
const text = (r: ReturnType<typeof execute>) => r.lines.map((l) => l.text).join('\n');

test('splitUnquoted ignores separators in quotes', () => {
  assert.deepEqual(splitUnquoted('echo "a|b" | grep a', '|'), ['echo "a|b"', 'grep a']);
});
test('splitRedirect finds > and >> outside quotes', () => {
  assert.deepEqual(splitRedirect('echo hi > out.txt'), { cmd: 'echo hi', file: 'out.txt', append: false });
  assert.deepEqual(splitRedirect('echo hi >> out.txt'), { cmd: 'echo hi', file: 'out.txt', append: true });
  assert.equal(splitRedirect('echo "a>b"').file, null);
});
test('filters', () => {
  const input = ['Leek', 'apple', 'leek', 'leek', 'zed'];
  const t = (n: string, a: string[]) => (applyFilter(n, a, input) as { text: string }[]).map((l) => l.text);
  assert.deepEqual(t('grep', ['leek']), ['leek', 'leek']);
  assert.deepEqual(t('grep', ['-i', 'leek']), ['Leek', 'leek', 'leek']);
  assert.deepEqual(t('grep', ['-v', 'leek']), ['Leek', 'apple', 'zed']);
  assert.deepEqual(t('head', ['-n', '2']), ['Leek', 'apple']);
  assert.deepEqual(t('tail', ['-n', '1']), ['zed']);
  assert.deepEqual(t('tail', ['-n', '0']), []);
  assert.deepEqual(t('wc', ['-l']), ['5']);
  assert.deepEqual(t('uniq', []), ['Leek', 'apple', 'leek', 'zed']);
  assert.deepEqual(t('sort', ['-r']).slice(0, 1), ['zed']);
  assert.deepEqual(t('rev', []).slice(-1), ['dez']);
  assert.ok('error' in (applyFilter('grep', [], input) as object));
});
test('pipes run through execute', () => {
  const r = execute(ctx(), 'echo hello world | upper');
  assert.equal(text(r), 'HELLO WORLD');
  assert.equal(text(execute(ctx(), 'ls | wc -l')), '1');
  assert.match(text(execute(ctx(), 'echo a | cd /')), /cannot be used after a pipe/);
  assert.equal(execute(ctx(), 'cat nope | grep x').lines[0].kind, 'err'); // errors are not filtered away
});
test('redirection emits a write effect', () => {
  const r = execute(ctx({ cwd: '/' }), 'echo hi > note.txt');
  assert.deepEqual(r.effects, [{ type: 'write', path: '/note.txt', text: 'hi\n', append: false }]);
  assert.equal(r.lines.length, 0);
  assert.equal((execute(ctx(), 'echo hi >> note.txt').effects[0] as { append: boolean }).append, true);
  assert.equal(execute(ctx(), 'echo hi >').lines[0].kind, 'err');
});
test('filters read files when first', () => {
  const r = ctx({ read: () => 'one\ntwo\nthree\n' });
  const f = getNode(root, '/') && Object.keys((getNode(root, '/') as { children: object }).children).find((k) => (getNode(root, '/' + k) as { type: string }).type === 'file');
  if (f) assert.match(text(execute(r, `grep t ${f}`)), /two\nthree/);
  assert.equal(execute(ctx(), 'grep x').lines[0].kind, 'err');
});
test('mpm install/remove and command gating', () => {
  assert.equal(mpm(['install', 'cowsay'], []).install, 'cowsay');
  assert.match(mpm(['install', 'cowsay'], ['cowsay']).lines[0].text, /already installed/);
  assert.equal(mpm(['install', 'nope'], []).lines[0].kind, 'err');
  assert.equal(mpm(['remove', 'cowsay'], ['cowsay']).remove, 'cowsay');
  assert.match(text(execute(ctx(), 'cowsay hi')), /not installed — try  mpm install cowsay/);
  const out = text(execute(ctx({ installed: ['cowsay'] }), 'cowsay hello there'));
  assert.match(out, /hello there/);
  assert.equal(execute(ctx(), 'mpm install fortune').effects[0].type, 'install');
});
test('every package runs without throwing', () => {
  for (const p of PACKAGES) assert.ok(p.run(['x'], () => 0.3, 0).length > 0, p.id);
});
test('guess game', () => {
  const s = startGame('guess', () => 0.5)!; // n = 20
  assert.equal(s.state.g === 'guess' && s.state.n, 20);
  let r = playGame(s.state, 'abc', () => 0);
  assert.equal(r.lines[0].kind, 'err');
  r = playGame(s.state, '10', () => 0);
  assert.match(r.lines[0].text, /^Higher/);
  r = playGame(r.state!, '30', () => 0);
  assert.match(r.lines[0].text, /^Lower/);
  r = playGame(r.state!, '20', () => 0);
  assert.equal(r.state, null);
  assert.ok(r.won);
  // running out of tries
  let st = s.state;
  for (let i = 0; i < 6; i++) { const x = playGame(st, '1', () => 0); if (!x.state) { assert.match(x.lines[0].text, /Out of tries/); st = null as never; break; } st = x.state; }
  assert.equal(st, null);
});
test('hangman', () => {
  const s = startGame('hangman', () => 0)!; // 'sakura'
  let st = s.state;
  let last = playGame(st, 's', () => 0);
  for (const c of 'akur') { st = last.state!; last = playGame(st, c, () => 0); }
  assert.ok(last.won && last.state === null);
  const bad = playGame(s.state, 'z', () => 0);
  assert.match(bad.lines[1].text, /5 lives/);
  assert.match(playGame(bad.state!, 'z', () => 0).lines[0].text, /already/);
});
test('rps outcomes and quit', () => {
  const s = startGame('rps', () => 0)!.state; // paper (p) beats rock when rnd=0 → me=rock
  assert.match(playGame(s, 'p', () => 0).lines[0].text, /paper beats rock/);
  assert.match(playGame(s, 's', () => 0).lines[0].text, /rock beats scissors/);
  assert.match(playGame(s, 'r', () => 0).lines[0].text, /Draw/);
  assert.equal(playGame(s, 'q', () => 0).state, null);
});
test('while a game runs, input goes to it', () => {
  const g = startGame('guess', () => 0.5)!.state;
  const r = execute(ctx({ game: g }), 'ls');
  assert.equal(r.lines[0].kind, 'err');
  assert.equal(execute(ctx({ game: g }), 'q').game, null);
  assert.ok(execute(ctx(), 'play guess').game);
});
test('tab completion is command-aware', () => {
  const c = ctx();
  assert.ok(complete(c, 'op').includes('open'));
  assert.deepEqual(complete(c, 'open ter'), ['terminal']);
  assert.ok(complete(c, 'theme s').includes('sakura'));
  assert.ok(complete(c, 'echo hi | gr').includes('grep'));
  assert.deepEqual(complete(c, 'mpm in'), ['install', 'installed']);
  assert.deepEqual(complete(c, 'mpm install cow'), ['cowsay']);
  assert.deepEqual(complete({ ...c, installed: ['sl'] }, 'mpm remove '), ['sl']);
  assert.deepEqual(complete(c, 'play h'), ['hangman']);
  assert.equal(commonPrefix(['install', 'installed']), 'install');
  assert.equal(commonPrefix([]), '');
});

test('loadJSON returns stored arrays intact', async () => {
  const { loadJSON, saveJSON } = await import('../../src/services/storage');
  saveJSON('t:arr', ['a', 'b']);
  assert.deepEqual(loadJSON<string[]>('t:arr', []), ['a', 'b']);
  saveJSON('t:obj', { x: 1 });
  assert.deepEqual(loadJSON('t:obj', { x: 0, y: 2 }), { x: 1, y: 2 });
  saveJSON('t:bad', 5);
  assert.deepEqual(loadJSON<string[]>('t:bad', ['z']), ['z']);
});
