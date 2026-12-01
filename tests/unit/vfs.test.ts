import test from 'node:test';
import assert from 'node:assert/strict';
import * as V from '../../src/services/vfs';
import { createInitialFs } from '../../src/data/initialFs';

test('normalize resolves . .. and absolute paths', () => {
  assert.equal(V.normalize('/a/b', '../c'), '/a/c');
  assert.equal(V.normalize('/a', './x/../y'), '/a/y');
  assert.equal(V.normalize('/a', '/z'), '/z');
  assert.equal(V.normalize('/', '..'), '/');
});

test('mkdir / writeFile / list / remove / rename', () => {
  let fs: V.FsDir = { type: 'dir', children: {}, mtime: 0 };
  fs = V.mkdir(fs, '/docs');
  fs = V.writeFile(fs, '/docs/a.txt', 'hello');
  assert.equal(V.list(fs, '/docs')[0].name, 'a.txt');
  fs = V.renameNode(fs, '/docs/a.txt', '/docs/b.txt');
  assert.equal((V.getNode(fs, '/docs/b.txt') as V.FsFile).content, 'hello');
  assert.equal(V.getNode(fs, '/docs/a.txt'), null);
  fs = V.removeNode(fs, '/docs/b.txt');
  assert.equal(V.list(fs, '/docs').length, 0);
});

test('operations are immutable and validate input', () => {
  const fs: V.FsDir = { type: 'dir', children: {}, mtime: 0 };
  const next = V.mkdir(fs, '/x');
  assert.equal(Object.keys(fs.children).length, 0);
  assert.equal(Object.keys(next.children).length, 1);
  assert.throws(() => V.mkdir(next, '/x'), /Already exists/);
  assert.throws(() => V.mkdir(next, '/nope/deep'), /No such directory/);
  assert.throws(() => V.writeFile(next, '/x', 'f'), /Is a directory/);
  assert.throws(() => V.renameNode(next, '/x', '/x/inner'), /into itself/);
  assert.throws(() => V.removeNode(next, '/'), /root/);
});

test('hidden files are filtered unless requested', () => {
  const fs = createInitialFs(1);
  const visible = V.list(fs, '/System').map((e) => e.name);
  const all = V.list(fs, '/System', true).map((e) => e.name);
  assert.ok(!visible.includes('.cache'));
  assert.ok(all.includes('.cache'));
});

test('uniqueName avoids collisions', () => {
  let fs: V.FsDir = { type: 'dir', children: {}, mtime: 0 };
  fs = V.writeFile(fs, '/Untitled.txt', '');
  fs = V.writeFile(fs, '/Untitled 2.txt', '');
  assert.equal(V.uniqueName(fs, '/', 'Untitled', '.txt'), 'Untitled 3.txt');
});

test('initial fs contains the four hidden narrative files', () => {
  const fs = createInitialFs(1);
  for (const p of ['/System/.cache/echo_01.log', '/Documents/.private/diary.txt', '/Music/.stems/README.hidden', '/System/.sealed/last_transmission.txt']) {
    assert.equal(V.getNode(fs, p)?.type, 'file', p);
  }
});

const { trashNode, restoreNode, moveNode, getNode: gn, mkdirp: mk, writeFile: wf } = V;
const createRootForTest = (): V.FsDir => ({ type: 'dir', children: {}, mtime: 0 });
test('trash remembers the origin and restore puts it back', () => {
  let r = createRootForTest();
  r = mk(r, '/Documents/work'); r = mk(r, '/Trash');
  r = wf(r, '/Documents/work/a.txt', 'hi');
  r = trashNode(r, '/Documents/work/a.txt');
  assert.equal(gn(r, '/Documents/work/a.txt'), null);
  assert.equal((gn(r, '/Trash/a.txt') as { origin?: string }).origin, '/Documents/work/a.txt');
  const back = restoreNode(r, '/Trash/a.txt');
  assert.equal(back.to, '/Documents/work/a.txt');
  assert.equal((gn(back.root, back.to) as { content: string }).content, 'hi');
  assert.equal(gn(back.root, '/Trash/a.txt'), null);
});

test('restore recreates a deleted origin folder and avoids name collisions', () => {
  let r = createRootForTest();
  r = mk(r, '/Documents/old'); r = mk(r, '/Trash');
  r = wf(r, '/Documents/old/n.txt', '1');
  r = trashNode(r, '/Documents/old');
  assert.equal(gn(r, '/Documents/old'), null);
  const a = restoreNode(r, '/Trash/old');
  assert.equal(a.to, '/Documents/old');
  let r2 = createRootForTest(); r2 = mk(r2, '/Documents'); r2 = mk(r2, '/Trash');
  r2 = wf(r2, '/Documents/x.txt', 'one'); r2 = trashNode(r2, '/Documents/x.txt'); r2 = wf(r2, '/Documents/x.txt', 'two');
  const b = restoreNode(r2, '/Trash/x.txt');
  assert.equal(b.to, '/Documents/x 2.txt');
  assert.throws(() => restoreNode(r2, '/Documents/x.txt'));
});

test('moveNode moves into folders, renames on collision, refuses cycles', () => {
  let r = createRootForTest();
  r = mk(r, '/A/inner'); r = mk(r, '/B');
  r = wf(r, '/A/f.txt', 'f'); r = wf(r, '/B/f.txt', 'other');
  const m = moveNode(r, '/A/f.txt', '/B');
  assert.equal(m.to, '/B/f 2.txt');
  assert.equal(gn(m.root, '/A/f.txt'), null);
  assert.throws(() => moveNode(r, '/A', '/A/inner'), /itself/);
  assert.throws(() => moveNode(r, '/A/f.txt', '/B/f.txt'), /Not a directory/);
  assert.equal(moveNode(r, '/A/f.txt', '/A').to, '/A/f.txt', 'same folder is a no-op');
  assert.equal(moveNode(r, '/A/inner', '/').to, '/inner');
});
