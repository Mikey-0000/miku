import test from 'node:test';
import assert from 'node:assert/strict';
import { boothName, camError, captureSize } from '../../src/services/boothLogic';

test('captureSize keeps aspect, caps the long side, never upscales', () => {
  assert.deepEqual(captureSize(1920, 1080), { w: 1280, h: 720 });
  assert.deepEqual(captureSize(1080, 1920), { w: 720, h: 1280 });
  assert.deepEqual(captureSize(640, 480), { w: 640, h: 480 });
  assert.deepEqual(captureSize(0, 480), { w: 0, h: 0 });
  assert.deepEqual(captureSize(NaN, 1), { w: 0, h: 0 });
});
test('file names are sortable', () => assert.equal(boothName(new Date(2026, 0, 2, 3, 4, 5)), 'booth-20260102-030405.jpg'));
test('camera errors become kind messages', () => {
  assert.equal(camError('NotAllowedError', true).kind, 'denied');
  assert.equal(camError('NotFoundError', true).kind, 'none');
  assert.equal(camError('NotReadableError', true).kind, 'busy');
  assert.equal(camError(undefined, false).kind, 'unsupported');
  assert.equal(camError('Weird', true).kind, 'other');
  for (const n of ['NotAllowedError', 'NotFoundError', 'NotReadableError', 'x']) assert.ok(camError(n, true).text.length > 10);
});
