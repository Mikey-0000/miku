import test from 'node:test';
import assert from 'node:assert/strict';
import { complete, execute, tokenize, type TermCtx } from '../../src/services/terminal';
import { createInitialFs } from '../../src/data/initialFs';
import { getNode, type FsFile } from '../../src/services/vfs';

const root = createInitialFs(1);
const ctx = (over: Partial<TermCtx> = {}): TermCtx => ({
  cwd: '/',
  root,
  discovered: [],
  read: (p) => ((getNode(root, p) as FsFile | null)?.content ?? null),
  runningApps: ['terminal'],
  history: [],
  startedAt: 0,
  now: () => 61_000,
  ...over,
});
const text = (r: ReturnType<typeof execute>) => r.lines.map((l) => l.text).join('\n');

test('tokenize handles quotes', () => {
  assert.deepEqual(tokenize('echo "hello world" x'), ['echo', 'hello world', 'x']);
});

test('help lists the documented commands', () => {
  const t = text(execute(ctx(), 'help'));
  for (const c of ['neofetch', 'ls', 'open', 'theme', 'reboot']) assert.match(t, new RegExp(c));
});

test('neofetch shows developer credit and secret progress', () => {
  const t = text(execute(ctx({ discovered: ['echo'] }), 'neofetch'));
  assert.match(t, /@Mikey0000/);
  assert.match(t, /1\/4 found/);
  assert.match(t, /Uptime:\s+1m 1s/);
});

test('ls hides dotfiles, ls -a reveals them', () => {
  assert.doesNotMatch(text(execute(ctx({ cwd: '/System' }), 'ls')), /\.cache/);
  assert.match(text(execute(ctx({ cwd: '/System' }), 'ls -a')), /\.cache/);
});

test('cd / cat / errors', () => {
  const r = execute(ctx(), 'cd Documents');
  assert.equal(r.cwd, '/Documents');
  assert.match(text(execute(ctx({ cwd: '/Documents' }), 'cat README.txt')), /Welcome to MIKU OS/);
  assert.match(text(execute(ctx(), 'cd nope')), /No such file/);
  assert.match(text(execute(ctx(), 'cat Documents')), /Is a directory/);
  assert.match(text(execute(ctx(), 'bogus')), /command not found/);
});

test('required commands: 39 leek concert resonance reboot', () => {
  assert.deepEqual(execute(ctx(), '39').effects, [{ type: 'unlock', id: 'sanku' }]);
  assert.deepEqual(execute(ctx(), 'leek').effects.map((e) => e.type), ['unlock', 'overlay']);
  const c = execute(ctx(), 'concert').effects;
  assert.ok(c.some((e) => e.type === 'overlay' && e.kind === 'concert'));
  assert.ok(execute(ctx(), 'resonance').effects.some((e) => e.type === 'unlock' && e.id === 'resonance'));
  assert.ok(execute(ctx(), 'reboot').effects.some((e) => e.type === 'reboot'));
});

test('miku --secret is gated behind all four discoveries', () => {
  const denied = execute(ctx({ discovered: ['echo', 'diary'] }), 'miku --secret');
  assert.match(text(denied), /ACCESS DENIED/);
  assert.match(text(denied), /2\/4/);
  assert.equal(denied.effects.length, 0);
  const ok = execute(ctx({ discovered: ['echo', 'diary', 'stems', 'transmission'] }), 'miku --secret');
  assert.match(text(ok), /ACCESS GRANTED/);
  assert.ok(ok.effects.some((e) => e.type === 'unlock' && e.id === 'void'));
});

test('open / theme validate their arguments', () => {
  assert.deepEqual(execute(ctx(), 'open player').effects, [{ type: 'open', app: 'player' }]);
  assert.match(text(execute(ctx(), 'open nothing')), /unknown app/);
  assert.deepEqual(execute(ctx(), 'theme snow').effects, [{ type: 'theme', id: 'snow' }]);
  assert.match(text(execute(ctx(), 'theme blue')), /unknown theme/);
});

test('file effects are emitted with resolved paths', () => {
  assert.deepEqual(execute(ctx({ cwd: '/Documents' }), 'mkdir notes').effects, [{ type: 'mkdir', path: '/Documents/notes' }]);
  assert.deepEqual(execute(ctx({ cwd: '/Documents' }), 'mv README.txt r.txt').effects, [{ type: 'move', from: '/Documents/README.txt', to: '/Documents/r.txt' }]);
});

test('tab completion', () => {
  assert.deepEqual(complete({ cwd: '/', root }, 'neo'), ['neofetch']);
  assert.ok(complete({ cwd: '/', root }, 'cd Doc').includes('Documents/'));
  assert.ok(!complete({ cwd: '/Documents', root }, 'cat ').some((n) => n.startsWith('.')));
});
