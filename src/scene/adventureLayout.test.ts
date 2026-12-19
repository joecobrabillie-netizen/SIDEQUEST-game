import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLD_CONFIG, getFootprintRect } from './layout';
import { rectEdgeDistance } from './artisanLayout';
import {
  ADVENTURE_CONFIG,
  ADVENTURE_CLEARING,
  ADVENTURE_STREAM,
  ADVENTURE_FOREST_PATHS,
  ADVENTURE_SECRET_TRAIL,
  ADVENTURE_RUINS,
  ADVENTURE_TREES,
  ADVENTURE_BUSHES,
  ADVENTURE_FERNS,
  validateAdventureDistrict,
} from './adventureLayout';

test('Grand Terres d Aventure sit strictly north of Place Centrale with a 40x40 clearing', () => {
  assert.equal(ADVENTURE_CONFIG.maxZ, -WORLD_CONFIG.terrainHalf);
  assert.equal(ADVENTURE_CLEARING.maxX - ADVENTURE_CLEARING.minX, 40);
  assert.equal(ADVENTURE_CLEARING.maxZ - ADVENTURE_CLEARING.minZ, 40);
});

test('2 forest paths of 8u wide connect Place Centrale to the 40x40 clearing and a 4u trail reaches the 12x10 secret grotto', () => {
  assert.equal(ADVENTURE_CONFIG.forestPathWidth, 8);
  assert.equal(ADVENTURE_CONFIG.secretTrailWidth, 4);

  const entry = ADVENTURE_FOREST_PATHS[0];
  assert.equal(entry.maxZ, -WORLD_CONFIG.terrainHalf);
  assert.equal(entry.maxX - entry.minX, 8);

  const eastPath = ADVENTURE_FOREST_PATHS[2];
  const westPath = ADVENTURE_FOREST_PATHS[3];
  assert.equal(eastPath.maxX - eastPath.minX, 8);
  assert.equal(westPath.maxX - westPath.minX, 8);
  assert.ok(eastPath.minZ <= ADVENTURE_CLEARING.maxZ);
  assert.ok(westPath.minZ <= ADVENTURE_CLEARING.maxZ);

  const secretNS = ADVENTURE_SECRET_TRAIL[0];
  const secretEW = ADVENTURE_SECRET_TRAIL[1];
  const secretMouth = ADVENTURE_SECRET_TRAIL[2];
  assert.equal(secretNS.maxX - secretNS.minX, 4);
  assert.equal(secretEW.maxZ - secretEW.minZ, 4);
  assert.equal(secretMouth.maxX - secretMouth.minX, 4);
});

test('Grand Adventure Lands match exact dimensions for stream, bridge, 3 ruins, 10 trees, 4u bushes, and 12x10 secret grotto', () => {
  assert.equal(ADVENTURE_STREAM.maxZ - ADVENTURE_STREAM.minZ, 8);
  assert.equal(ADVENTURE_CONFIG.bridgeLength, 16);
  assert.equal(ADVENTURE_CONFIG.bridgeWidth, 8);

  assert.equal(ADVENTURE_RUINS.length, 3);
  const arch = ADVENTURE_RUINS.find((r) => r.kind === 'arch')!;
  const wall = ADVENTURE_RUINS.find((r) => r.kind === 'wall')!;
  const tower = ADVENTURE_RUINS.find((r) => r.kind === 'tower')!;
  assert.equal(arch.width, 10);
  assert.equal(arch.height, 12);
  assert.equal(wall.depth, 16);
  assert.equal(wall.height, 8);
  assert.equal(tower.width, 10);
  assert.equal(tower.depth, 10);
  assert.equal(tower.height, 12);

  assert.equal(ADVENTURE_TREES.length, 10);
  for (const tree of ADVENTURE_TREES) {
    assert.ok(tree.height >= 12 && tree.height <= 16, `Tree ${tree.id} height ${tree.height} out of [12, 16]`);
  }

  assert.ok(ADVENTURE_BUSHES.length >= 10);
  for (const bush of ADVENTURE_BUSHES) {
    assert.equal(bush.diameter, 4);
  }
  assert.ok(ADVENTURE_FERNS.length >= 16);

  assert.equal(ADVENTURE_CONFIG.secretGrotto.width, 12);
  assert.equal(ADVENTURE_CONFIG.secretGrotto.depth, 10);
});

test('All 3 ancient ruins maintain at least 12 units of clear edge-to-edge spacing', () => {
  const rects = ADVENTURE_RUINS.map((r) =>
    getFootprintRect(r.id, r.x, r.z, r.width, r.depth, r.rotationY, 0),
  );
  for (let i = 0; i < rects.length; i++) {
    for (let j = i + 1; j < rects.length; j++) {
      const gap = rectEdgeDistance(rects[i], rects[j]);
      assert.ok(
        gap >= 12,
        `Expected gap >= 12 between ${rects[i].id} and ${rects[j].id}, got ${gap.toFixed(2)}`,
      );
    }
  }
});

test('Grand Terres d Aventure layout has zero overlaps and no blocked trails', () => {
  const issues = validateAdventureDistrict();
  assert.deepEqual(issues, []);
});
