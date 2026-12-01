import test from 'node:test';
import assert from 'node:assert/strict';
import { backupFilename, backupKeys, summarize, validateBackup, BACKUP_FORMAT } from '../../src/services/backupLogic';

const good = { format: BACKUP_FORMAT, version: 1, created: '2026-12-01', local: { 'miku-os:v1': '{}', 'miku-os:weather:v1': 'x', evil: 'y', 'miku-os:ach:v1': 5 }, idb: { kv: [{ key: 'a', value: 1 }, { nokey: 1 }], tracks: [], images: [{ key: 'i', value: { $bin: 'AA==', mime: 'image/png', kind: 'blob' } }] } };

test('only MIKU OS keys are backed up, minus caches', () => {
  assert.deepEqual(backupKeys(['b', 'miku-os:v1', 'miku-os:weather:v1', 'miku-os:ach:v1']), ['miku-os:ach:v1', 'miku-os:v1']);
});
test('filename carries the date', () => assert.equal(backupFilename(new Date('2026-12-01T10:00:00Z')), 'miku-os-backup-2026-12-01.json'));
test('a good file validates and is sanitised', () => {
  const v = validateBackup(JSON.stringify(good));
  assert.ok(v.ok);
  if (!v.ok) return;
  assert.deepEqual(Object.keys(v.file.local), ['miku-os:v1']); // foreign key, cache and non-string dropped
  assert.equal(v.file.idb.kv.length, 1); // row without a key dropped
  assert.deepEqual(summarize(v.file), { settings: true, files: 1, tracks: 0, images: 1, keys: 1 });
});
test('bad files are rejected with a reason', () => {
  assert.equal(validateBackup('nope').ok, false);
  assert.equal(validateBackup('{"format":"x"}').ok, false);
  assert.equal(validateBackup(JSON.stringify({ ...good, version: 99 })).ok, false);
  assert.equal(validateBackup(JSON.stringify({ format: BACKUP_FORMAT, version: 1 })).ok, false);
});
