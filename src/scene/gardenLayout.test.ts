import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLD_CONFIG, getFootprintRect } from './layout';
import { rectEdgeDistance } from './artisanLayout';
import {
  GARDEN_CONFIG,
  GARDEN_PONDS,
  GARDEN_PAVILIONS,
  GARDEN_PATHS,
  GARDEN_BENCHES,
  GARDEN_TREES,
  GARDEN_FLOWER_POTS,
  GARDEN_FLOWER_BEDS,
  validateGardenDistrict,
} from './gardenLayout';

test('Garden terrain is strictly 48x48 extending south of the Central Plaza (z = 40..88)', () => {
  assert.equal(GARDEN_CONFIG.size, 48);
  assert.equal(GARDEN_CONFIG.maxX - GARDEN_CONFIG.minX, 48);
  assert.equal(GARDEN_CONFIG.maxZ - GARDEN_CONFIG.minZ, 48);
  assert.equal(GARDEN_CONFIG.minZ, WORLD_CONFIG.terrainHalf);
});

test('5-unit stone path connects continuously to the existing Central Plaza south path at z = 40', () => {
  assert.equal(GARDEN_CONFIG.pathWidth, 5);
  const mainPath = GARDEN_PATHS[0];
  assert.equal(mainPath.minZ, WORLD_CONFIG.terrainHalf);
  assert.equal(mainPath.maxX - mainPath.minX, 5);
  for (const cross of GARDEN_PATHS.slice(1)) {
    assert.equal(cross.maxZ - cross.minZ, 5);
  }
});

test('Garden keeps exact element counts with enlarged dimensions (12x8 ponds, 8x4 bridges, 8x8 pavilions, 5x2 benches, 6-8u trees, 2u bushes, 1.5u pots)', () => {
  assert.equal(GARDEN_PONDS.length, 2);
  for (const pond of GARDEN_PONDS) {
    assert.equal(pond.width, 12);
    assert.equal(pond.depth, 8);
  }
  assert.equal(GARDEN_CONFIG.bridgeLength, 8);
  assert.equal(GARDEN_CONFIG.bridgeWidth, 4);

  assert.equal(GARDEN_PAVILIONS.length, 4);
  for (const pv of GARDEN_PAVILIONS) {
    assert.equal(pv.size, 8);
  }

  assert.equal(GARDEN_BENCHES.length, 8);
  assert.equal(GARDEN_CONFIG.benchLength, 5);
  assert.equal(GARDEN_CONFIG.benchDepth, 2);

  assert.ok(GARDEN_TREES.length >= 6);
  for (const tree of GARDEN_TREES) {
    assert.ok(tree.height >= 6 && tree.height <= 8, `Tree ${tree.id} height ${tree.height} out of [6, 8]`);
  }

  assert.equal(GARDEN_FLOWER_POTS.length, 12);
  for (const pot of GARDEN_FLOWER_POTS) {
    assert.equal(pot.diameter, 1.5);
  }

  assert.equal(GARDEN_FLOWER_BEDS.length, 10);
  const bedTones = new Set(GARDEN_FLOWER_BEDS.map((b) => b.primaryTone));
  for (const bed of GARDEN_FLOWER_BEDS) {
    assert.equal(bed.diameter, 2.0);
  }
  assert.equal(bedTones.has('rose'), true);
  assert.equal(bedTones.has('cream'), true);
  assert.equal(bedTones.has('lavender'), true);
});

test('All major garden elements (ponds and pavilions) maintain at least 10 units of spacing', () => {
  const majors = [
    ...GARDEN_PONDS.map((p) => getFootprintRect(p.id, p.x, p.z, p.width, p.depth, 0, 0)),
    ...GARDEN_PAVILIONS.map((pv) => getFootprintRect(pv.id, pv.x, pv.z, pv.size, pv.size, 0, 0)),
  ];
  for (let i = 0; i < majors.length; i++) {
    for (let j = i + 1; j < majors.length; j++) {
      const gap = rectEdgeDistance(majors[i], majors[j]);
      assert.ok(
        gap >= 10,
        `Expected gap >= 10 between ${majors[i].id} and ${majors[j].id}, got ${gap.toFixed(2)}`,
      );
    }
  }
});

test('Enlarged 48x48 Garden layout has zero overlaps and keeps all paths unobstructed', () => {
  const issues = validateGardenDistrict();
  assert.deepEqual(issues, []);
});
