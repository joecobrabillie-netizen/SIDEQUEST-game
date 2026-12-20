import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BIOME_GROUND_PATCHES,
  NATURAL_TRANSITION_PATHS,
  RIVER_BRIDGES,
  RIVER_CONTROL_POINTS,
  TRANSITION_ARCHWAYS,
  TRANSITION_CLIFF_STAIRS,
  TRANSITION_CROSSROADS,
  TRANSITION_CUL_DE_SACS,
  TRANSITION_WAYPOINT_HUTS,
  VALLEY_TRANSITION_HILLS,
  sampleSmoothPolyline,
  sampleZoneAtmosphere,
  validateNaturalTransitionsLayout,
} from './naturalTransitionsLayout';

test('natural transitions layout has zero overlaps with all 5 existing 2.5x districts', () => {
  const issues = validateNaturalTransitionsLayout();
  assert.deepEqual(issues, [], `Unexpected natural transition issues: ${JSON.stringify(issues)}`);
});

test('organic network includes grand main axis, secondary paths, crossroads, shortcuts and cul-de-sacs', () => {
  const byKind = new Map<string, number>();
  for (const p of NATURAL_TRANSITION_PATHS) {
    byKind.set(p.kind, (byKind.get(p.kind) ?? 0) + 1);
    const sampled = sampleSmoothPolyline(p.controlPoints, 6);
    assert.ok(sampled.length >= 6, `Path ${p.id} should produce smooth samples`);
  }

  assert.ok((byKind.get('main-axis') ?? 0) >= 1, 'Expected grand main axis');
  assert.ok((byKind.get('secondary') ?? 0) >= 3, 'Expected multiple secondary trails');
  assert.ok((byKind.get('shortcut') ?? 0) >= 3, 'Expected multiple shortcuts between districts');
  assert.ok((byKind.get('cul-de-sac') ?? 0) >= 3, 'Expected multiple scenic cul-de-sacs');
  assert.ok(TRANSITION_CROSSROADS.length >= 4, 'Expected at least 4 crossroads');
  assert.ok(TRANSITION_CUL_DE_SACS.length >= 3, 'Expected at least 3 cul-de-sac nooks');
});

test('natural landmarks include full-world river with bridges, cliffs with stairs, forest, snowy zone and hills', () => {
  const river = sampleSmoothPolyline(RIVER_CONTROL_POINTS, 8);
  const minX = Math.min(...river.map((p) => p.x));
  const maxX = Math.max(...river.map((p) => p.x));
  assert.ok(maxX - minX >= 700, `River should cross the entire world, got span ${maxX - minX}`);

  assert.ok(RIVER_BRIDGES.length >= 4, 'Expected at least 4 bridges across the river');
  assert.ok(TRANSITION_CLIFF_STAIRS.length >= 2, 'Expected cliffs with stone staircases');
  assert.ok(
    BIOME_GROUND_PATCHES.some((p) => p.biome === 'forest'),
    'Expected forest ground transition',
  );
  assert.ok(
    BIOME_GROUND_PATCHES.some((p) => p.biome === 'snow'),
    'Expected snowy zone transition',
  );
  assert.ok(VALLEY_TRANSITION_HILLS.length >= 8, 'Expected rolling valley hills');
  assert.ok(TRANSITION_ARCHWAYS.length >= 5, 'Expected architectural transition archways');
  assert.ok(TRANSITION_WAYPOINT_HUTS.length >= 4, 'Expected wayside architectural transition huts');
});

test('biome atmosphere transitions smoothly without abrupt jumps and differentiates zones clearly', () => {
  // Walk step-by-step from Place Centrale (0, 0) into the Snowy Zone (118, -210) and into the Forest (-158, -152)
  const pathsToCheck: Array<readonly [number, number, number, number]> = [
    [0, 0, 118, -210],
    [0, 0, -158, -152],
    [0, 0, -337, 92],
    [0, 0, 118, 258],
  ];

  for (const [x0, z0, x1, z1] of pathsToCheck) {
    const steps = 40;
    let prev = sampleZoneAtmosphere(x0, z0);
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const cur = sampleZoneAtmosphere(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t);
      const maxDelta = Math.max(
        Math.abs(cur.skyTint.r - prev.skyTint.r),
        Math.abs(cur.skyTint.g - prev.skyTint.g),
        Math.abs(cur.skyTint.b - prev.skyTint.b),
        Math.abs(cur.sunMultiplier - prev.sunMultiplier),
      );
      assert.ok(
        maxDelta < 0.03,
        `Atmosphere jumped too abruptly (${maxDelta.toFixed(4)}) along (${x0},${z0})->(${x1},${z1})`,
      );
      prev = cur;
    }
  }

  const place = sampleZoneAtmosphere(0, 0);
  const forest = sampleZoneAtmosphere(-158, -152);
  const snow = sampleZoneAtmosphere(118, -210);
  const lanterns = sampleZoneAtmosphere(-337, 92);

  assert.equal(place.dominantBiome, 'place-centrale');
  assert.equal(forest.dominantBiome, 'forest');
  assert.equal(snow.dominantBiome, 'snow');
  assert.equal(lanterns.dominantBiome, 'lanterns');

  // Snow is noticeably brighter/cooler than shaded Forest, and Lanterns boosts warm lantern glow
  assert.ok(snow.snowFactor > 0.6, `Expected strong snowFactor in snow zone, got ${snow.snowFactor}`);
  assert.ok(
    forest.forestFactor > 0.6,
    `Expected strong forestFactor in forest zone, got ${forest.forestFactor}`,
  );
  assert.ok(snow.sunMultiplier > forest.sunMultiplier + 0.1);
  assert.ok(lanterns.lanternBoost > place.lanternBoost + 0.15);
});
