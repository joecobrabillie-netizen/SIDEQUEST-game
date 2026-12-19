import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLD_CONFIG, getFootprintRect } from './layout';
import { rectEdgeDistance } from './artisanLayout';
import {
  LANTERN_CONFIG,
  LANTERN_PLAZA,
  LANTERN_ALLEYS,
  LANTERN_BUILDINGS,
  LANTERN_POSTS,
  LANTERN_FOUNTAINS,
  LANTERN_BENCHES,
  LANTERN_SIGNS,
  LANTERN_POTS,
  validateLanternDistrict,
} from './lanternLayout';

test('Cité des Lanternes sits strictly west of Place Centrale with a 36x36 illuminated plaza', () => {
  assert.equal(LANTERN_CONFIG.maxX, -WORLD_CONFIG.terrainHalf);
  assert.equal(LANTERN_PLAZA.maxX - LANTERN_PLAZA.minX, 36);
  assert.equal(LANTERN_PLAZA.maxZ - LANTERN_PLAZA.minZ, 36);
});

test('5 alleys of 8 units wide form the plaza and connect flush to Place Centrale at x = -40', () => {
  assert.equal(LANTERN_ALLEYS.length, 5);
  const eastAlley = LANTERN_ALLEYS[0];
  assert.equal(eastAlley.maxX, -WORLD_CONFIG.terrainHalf);
  assert.equal(eastAlley.minX, LANTERN_PLAZA.maxX);
  assert.equal(eastAlley.maxZ - eastAlley.minZ, 8);

  for (const alley of LANTERN_ALLEYS) {
    const w = alley.maxX - alley.minX;
    const d = alley.maxZ - alley.minZ;
    assert.equal(Math.min(w, d), 8, `Expected alley ${alley.id} to be 8 units wide`);
  }
});

test('Lantern City has 12 6u lanterns, 6 buildings with 6 glowing windows & 3 roof tones, 2 8u fountains, 8u benches, signs, and 3u pots', () => {
  assert.equal(LANTERN_POSTS.length, 12);
  for (const post of LANTERN_POSTS) {
    assert.equal(post.height, 6);
  }

  assert.equal(LANTERN_BUILDINGS.length, 6);
  assert.equal(LANTERN_CONFIG.glowingWindowCount, 6);
  const tones = new Set(LANTERN_BUILDINGS.map((b) => b.roofTone));
  assert.equal(tones.has('lavender'), true);
  assert.equal(tones.has('rose'), true);
  assert.equal(tones.has('brown'), true);

  assert.equal(LANTERN_FOUNTAINS.length, 2);
  for (const f of LANTERN_FOUNTAINS) {
    assert.equal(f.diameter, 8);
  }

  assert.ok(LANTERN_BENCHES.length >= 4);
  for (const b of LANTERN_BENCHES) {
    assert.equal(b.length, 8);
  }

  assert.ok(LANTERN_SIGNS.length >= 3);
  assert.ok(LANTERN_POTS.length >= 6);
  for (const p of LANTERN_POTS) {
    assert.equal(p.diameter, 3);
  }
});

test('All main Lantern City buildings maintain at least 16 units of clear edge-to-edge spacing', () => {
  const rects = LANTERN_BUILDINGS.map((b) =>
    getFootprintRect(b.id, b.x, b.z, b.width, b.depth, 0, 0),
  );
  for (let i = 0; i < rects.length; i++) {
    for (let j = i + 1; j < rects.length; j++) {
      const gap = rectEdgeDistance(rects[i], rects[j]);
      assert.ok(
        gap >= 16,
        `Expected gap >= 16 between ${rects[i].id} and ${rects[j].id}, got ${gap.toFixed(2)}`,
      );
    }
  }
});

test('Cité des Lanternes layout has zero overlaps and no blocked alleys', () => {
  const issues = validateLanternDistrict();
  assert.deepEqual(issues, []);
});
