import test from 'node:test';
import assert from 'node:assert/strict';
import { allTags, clampView, filterItems, normaliseTag, zoomAt } from '../../src/services/galleryLogic';
import { MIKU_PHOTOS } from '../../src/services/art';
import { useGallery } from '../../src/store/galleryStore';

const items = [
  { id: 'a', title: 'Snow Night', tags: ['snow', 'night'] },
  { id: 'b', title: 'Headphones', tags: ['headphones'] },
  { id: 'c', title: 'Wink', tags: ['wink', 'night'] },
];

test('filters by favourites, tag and search text', () => {
  assert.equal(filterItems(items, [], { favsOnly: false, tag: '', query: '' }).length, 3);
  assert.deepEqual(filterItems(items, ['b'], { favsOnly: true, tag: '', query: '' }).map((i) => i.id), ['b']);
  assert.deepEqual(filterItems(items, [], { favsOnly: false, tag: 'night', query: '' }).map((i) => i.id), ['a', 'c']);
  assert.deepEqual(filterItems(items, [], { favsOnly: false, tag: '', query: 'HEAD' }).map((i) => i.id), ['b']);
  assert.deepEqual(filterItems(items, [], { favsOnly: false, tag: '', query: 'snow' }).map((i) => i.id), ['a']);
});

test('allTags counts and sorts by frequency', () => {
  assert.deepEqual(allTags(items)[0], ['night', 2]);
});

test('normaliseTag cleans user input', () => {
  assert.equal(normaliseTag('  Snow Night! '), 'snow-night');
  assert.equal(normaliseTag('###'), '');
  assert.equal(normaliseTag('x'.repeat(50)).length, 24);
});

test('clampView limits pan to the zoom overflow', () => {
  assert.deepEqual(clampView({ scale: 1, x: 50, y: 50 }, 400, 300), { scale: 1, x: 0, y: 0 });
  assert.deepEqual(clampView({ scale: 2, x: 999, y: -999 }, 400, 300), { scale: 2, x: 200, y: -150 });
  assert.equal(clampView({ scale: 99, x: 0, y: 0 }, 400, 300).scale, 6);
});

test('zoomAt keeps the cursor point fixed', () => {
  const v = zoomAt({ scale: 1, x: 0, y: 0 }, 2, 100, 50, 800, 600);
  assert.equal(v.scale, 2);
  assert.equal(v.x, -100); // point (100,50) stays put: x' = 100 - 100*2
  assert.equal(v.y, -50);
  assert.deepEqual(zoomAt(v, 0.1, 0, 0, 800, 600), { scale: 1, x: 0, y: 0 });
});

test('every Miku photo has tags; favourites and tag edits persist in the store', () => {
  assert.ok(MIKU_PHOTOS.every((p) => (p.tags?.length ?? 0) >= 2));
  const g = useGallery.getState();
  g.toggleFav('miku-01');
  assert.ok(useGallery.getState().favs.includes('miku-01'));
  useGallery.getState().toggleFav('miku-01');
  assert.ok(!useGallery.getState().favs.includes('miku-01'));
  useGallery.getState().addTag('miku-08', 'Aurora', ['snow', 'night']);
  assert.deepEqual(useGallery.getState().tags['miku-08'], ['snow', 'night', 'aurora']);
  useGallery.getState().removeTag('miku-08', 'snow', ['snow', 'night']);
  assert.deepEqual(useGallery.getState().tags['miku-08'], ['night', 'aurora']);
});
