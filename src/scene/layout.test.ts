import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WORLD_CONFIG,
  BUILDINGS,
  MARKET_STALLS,
  LANTERNS,
  BENCHES,
  FLOWER_POTS,
  TREES,
  validateSceneLayout,
} from './layout';

test('world dimensions and camera defaults match specification', () => {
  assert.equal(WORLD_CONFIG.terrainSize, 80);
  assert.equal(WORLD_CONFIG.plazaSize, 30);
  assert.equal(WORLD_CONFIG.fountainDiameter, 6);
  assert.equal(WORLD_CONFIG.pathWidth, 4);
  assert.equal(WORLD_CONFIG.cameraFov, 35);
  assert.deepEqual(WORLD_CONFIG.cameraDefaultPosition, [45, 55, 45]);
});

test('element counts match SIDEQUEST Central Plaza brief', () => {
  assert.equal(BUILDINGS.length, 6);
  assert.equal(MARKET_STALLS.length, 2);
  assert.equal(LANTERNS.length, 4);
  assert.equal(BENCHES.length, 4);
  assert.equal(TREES.length, 8);
  assert.ok(FLOWER_POTS.length >= 8);
});

test('all three roof tones (lavender, rose, brown) are represented across the 6 buildings', () => {
  const tones = new Set(BUILDINGS.map((b) => b.roofTone));
  assert.equal(tones.has('lavender'), true);
  assert.equal(tones.has('rose'), true);
  assert.equal(tones.has('brown'), true);
});

test('flower pots feature both dusty rose and cream blooms', () => {
  const tones = new Set(FLOWER_POTS.map((p) => p.flowerTone));
  assert.equal(tones.has('rose'), true);
  assert.equal(tones.has('cream'), true);
});

test('no buildings, stalls, props, paths, plaza, fountain, or trees overlap', () => {
  const issues = validateSceneLayout();
  assert.deepEqual(issues, []);
});
