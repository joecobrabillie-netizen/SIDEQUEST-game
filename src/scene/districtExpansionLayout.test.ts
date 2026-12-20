import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALL_EXPANSION_PLANS,
  DISTRICT_EXPANSION_FACTOR,
  EXPANDED_FOOTPRINTS,
  validateAllDistrictExpansions,
} from './districtExpansionLayout';

test('every single district is expanded to strictly 2.5x its current width and depth', () => {
  assert.equal(DISTRICT_EXPANSION_FACTOR, 2.5);
  assert.equal(ALL_EXPANSION_PLANS.length, 5);

  const expected: Record<string, [number, number]> = {
    'place-centrale': [200, 200],
    artisan: [155, 170],
    garden: [120, 120],
    lanterns: [290, 260],
    adventure: [290, 290],
  };

  for (const plan of ALL_EXPANSION_PLANS) {
    const fp = plan.footprint;
    assert.equal(fp.expandedWidth, fp.baseWidth * 2.5);
    assert.equal(fp.expandedDepth, fp.baseDepth * 2.5);
    assert.deepEqual([fp.expandedWidth, fp.expandedDepth], expected[fp.id]);
    assert.equal(EXPANDED_FOOTPRINTS[fp.id].expandedWidth, expected[fp.id][0]);
  }
});

test('all 2.5x district expansions have zero overlaps and spacious building clearance', () => {
  const issues = validateAllDistrictExpansions();
  assert.deepEqual(issues, [], `Unexpected expansion issues: ${JSON.stringify(issues)}`);
});

test('every expanded district includes secondary buildings, streets/alleys/plazas/gardens/stairs/bridges, and rich props', () => {
  for (const plan of ALL_EXPANSION_PLANS) {
    const id = plan.footprint.id;
    assert.ok(plan.buildings.length >= 4, `${id} should add >= 4 secondary buildings`);
    assert.ok(plan.paths.some((p) => p.kind === 'street'), `${id} needs streets`);
    assert.ok(plan.paths.some((p) => p.kind === 'alley'), `${id} needs alleys`);
    assert.ok(
      plan.paths.some((p) => p.kind === 'plaza' || p.kind === 'nook'),
      `${id} needs plazas or nooks`,
    );
    assert.ok(plan.terraces.length >= 1, `${id} needs stone stairs/terrace`);
    assert.ok(plan.bridges.length >= 1, `${id} needs a bridge`);
    assert.ok(plan.fountains.length >= 2, `${id} needs fountains`);
    assert.ok(plan.stalls.length >= 2, `${id} needs stalls`);
    assert.ok(plan.benches.length >= 6, `${id} needs benches`);
    assert.ok(plan.lanterns.length >= 6, `${id} needs lanterns`);
    assert.ok(plan.barrels.length >= 2, `${id} needs barrel clusters`);
    assert.ok(plan.gardens.length >= 4, `${id} needs gardens`);
    assert.ok(plan.trees.length >= 6, `${id} needs trees`);
  }
});
