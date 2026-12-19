import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLD_CONFIG } from './layout';
import {
  ARTISAN_CONFIG,
  ARTISAN_WORKSHOPS,
  ARTISAN_STALLS,
  OUTDOOR_WORKSHOPS,
  ARTISAN_LANTERNS,
  ARTISAN_TREES,
  validateArtisanDistrict,
  rectEdgeDistance,
} from './artisanLayout';
import { getFootprintRect } from './layout';

test('Artisan Quarter connects flush to the existing east stone path at x = 40', () => {
  assert.equal(ARTISAN_CONFIG.terrainMinX, WORLD_CONFIG.terrainHalf);
  assert.equal(ARTISAN_CONFIG.roadStartX, WORLD_CONFIG.terrainHalf);
  assert.equal(ARTISAN_CONFIG.roadWidth, WORLD_CONFIG.pathWidth);
});

test('Artisan Quarter includes all 4 required 8x6 workshops with lavender or rose roofs', () => {
  assert.equal(ARTISAN_WORKSHOPS.length, 4);
  const crafts = new Set(ARTISAN_WORKSHOPS.map((w) => w.craft));
  assert.deepEqual(crafts, new Set(['menuiserie', 'forge', 'tissage', 'poterie']));

  for (const w of ARTISAN_WORKSHOPS) {
    assert.equal(w.width, 8);
    assert.equal(w.depth, 6);
    assert.ok(w.roofTone === 'lavender' || w.roofTone === 'rose');
  }
});

test('Artisan Quarter has 3 stalls, 2 outdoor workshops, 5 forge smoke particles, lanterns, and trees', () => {
  assert.equal(ARTISAN_STALLS.length, 3);
  assert.equal(OUTDOOR_WORKSHOPS.length, 2);
  assert.equal(ARTISAN_CONFIG.forgeSmokeCount, 5);
  assert.ok(ARTISAN_LANTERNS.length >= 4);
  assert.ok(ARTISAN_TREES.length >= 4);
});

test('Every pair of workshops has at least 8 units of clear separation', () => {
  const rects = ARTISAN_WORKSHOPS.map((w) =>
    getFootprintRect(w.id, w.x, w.z, w.width, w.depth, w.rotationY, 0),
  );
  for (let i = 0; i < rects.length; i++) {
    for (let j = i + 1; j < rects.length; j++) {
      const gap = rectEdgeDistance(rects[i], rects[j]);
      assert.ok(gap >= 8, `Expected gap >= 8 between ${rects[i].id} and ${rects[j].id}, got ${gap}`);
    }
  }
});

test('Artisan Quarter layout has zero overlaps with itself or the Central Plaza', () => {
  const issues = validateArtisanDistrict();
  assert.deepEqual(issues, []);
});
