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
