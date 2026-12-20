import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CLOCK_TOWER_SPEC,
  CONTINUOUS_WORLD_BOUNDS,
  ORGANIC_DISTRICT_LIST,
  ORGANIC_DISTRICT_PLACEMENTS,
  ORGANIC_ROADS,
  TAVERN_LANDMARK_SPEC,
  clampTargetToContinuousWorld,
  computeRoadLength,
  getCurrentAreaName,
  sampleOrganicRoad,
  validateOrganicWorldLayout,
} from './organicWorldLayout';

test('organic continuous world layout has zero overlaps and passes all invariants', () => {
  const issues = validateOrganicWorldLayout();
  assert.deepEqual(issues, [], `Unexpected organic layout issues: ${JSON.stringify(issues)}`);
});

test('Place Centrale is not at the center of a circle and districts have varied asymmetric distances', () => {
  const outer = ORGANIC_DISTRICT_LIST.filter((d) => d.id !== 'place-centrale');
  assert.equal(outer.length, 4);

  const distances = outer.map((d) => Math.hypot(d.worldCenter[0], d.worldCenter[1]));
  const sorted = [...distances].sort((a, b) => a - b);

  // Every district lies at a distinctly different distance from Place Centrale
  assert.ok(sorted[3] - sorted[0] >= 65, `Expected wide distance spread, got ${sorted.join(', ')}`);
  for (let i = 1; i < sorted.length; i++) {
    assert.ok(
      sorted[i] - sorted[i - 1] >= 12,
      `Districts should not sit on a circle: ${sorted.join(', ')}`,
    );
  }

  // Global world bounding center is clearly offset from Place Centrale (0, 0)
  const minX = Math.min(...ORGANIC_DISTRICT_LIST.map((d) => d.worldBounds.minX));
  const maxX = Math.max(...ORGANIC_DISTRICT_LIST.map((d) => d.worldBounds.maxX));
  const minZ = Math.min(...ORGANIC_DISTRICT_LIST.map((d) => d.worldBounds.minZ));
  const maxZ = Math.max(...ORGANIC_DISTRICT_LIST.map((d) => d.worldBounds.maxZ));
  const globalCenterOffset = Math.hypot((minX + maxX) * 0.5, (minZ + maxZ) * 0.5);
  assert.ok(globalCenterOffset >= 40, `Expected off-center Place Centrale, got ${globalCenterOffset}`);
});

test('multiple roads of different lengths depart Place Centrale in different directions', () => {
  const plazaRoads = ORGANIC_ROADS.filter((r) => r.originExit !== 'junction');
  assert.equal(plazaRoads.length, 4);

  const lengths = plazaRoads.map((r) => computeRoadLength(r)).sort((a, b) => a - b);
  assert.ok(lengths[0] < 105, `Expected short road (< 105u), got ${lengths[0]}`);
  assert.ok(lengths[3] > 175, `Expected long road (> 175u), got ${lengths[3]}`);
  for (let i = 1; i < lengths.length; i++) {
    assert.ok(
      lengths[i] - lengths[i - 1] >= 20,
      `Road lengths should differ clearly: ${lengths.map((l) => l.toFixed(1)).join(', ')}`,
    );
  }

  // Smooth interpolation produces valid unit tangents
  for (const road of ORGANIC_ROADS) {
    const sampled = sampleOrganicRoad(road, 6);
    assert.ok(sampled.length >= 10);
    for (const pt of sampled) {
      const mag = Math.hypot(pt.dirX, pt.dirZ);
      assert.ok(Math.abs(mag - 1) < 1e-4, `Expected unit tangent, got ${mag}`);
    }
  }
});

test('Place Centrale landmarks (Clock Tower & Tavern) and passive area naming work seamlessly', () => {
  assert.ok(CLOCK_TOWER_SPEC.height >= 12);
  assert.equal(TAVERN_LANDMARK_SPEC.buildingId, 'bldg-e');

  assert.equal(getCurrentAreaName(0, 0), 'Place Centrale');
  const artisanCenter = ORGANIC_DISTRICT_PLACEMENTS.artisan.worldCenter;
  assert.equal(getCurrentAreaName(artisanCenter[0], artisanCenter[1]), 'Quartier des Artisans');
  const gardenCenter = ORGANIC_DISTRICT_PLACEMENTS.garden.worldCenter;
  assert.equal(getCurrentAreaName(gardenCenter[0], gardenCenter[1]), 'Jardin des Rencontres');
  const lanternsCenter = ORGANIC_DISTRICT_PLACEMENTS.lanterns.worldCenter;
  assert.equal(getCurrentAreaName(lanternsCenter[0], lanternsCenter[1]), 'Cité des Lanternes');
  const adventureCenter = ORGANIC_DISTRICT_PLACEMENTS.adventure.worldCenter;
  assert.equal(getCurrentAreaName(adventureCenter[0], adventureCenter[1]), 'Terres d’Aventure');

  // Walking along Route des Artisans between Place Centrale and Artisans reports the road name
  assert.equal(getCurrentAreaName(130, -24), 'Route des Artisans');

  // Clamping keeps targets inside continuous world bounds
  const clamped = clampTargetToContinuousWorld(-999, 999);
  assert.equal(clamped.x, CONTINUOUS_WORLD_BOUNDS.minX);
  assert.equal(clamped.z, CONTINUOUS_WORLD_BOUNDS.maxZ);
});
