import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DISTRICTS,
  EXPLORATION_ELEMENTS,
  INITIAL_EXPLORATION_STATE,
  computeDistrictCameraView,
  computeElementCameraView,
  computeOverviewCameraView,
  getDistrictById,
  getElementById,
  getElementsForDistrict,
  getZoomBoundsForLevel,
  reduceExplorationState,
  resolveDistrictAtPoint,
  resolveElementNearPoint,
} from './explorationCatalog';
import {
  getInteriorDefinition,
  getRegisteredInteriorIds,
  hasAccessibleInterior,
} from './interiors/interiorRegistry';

test('all 5 existing districts are registered and have selectable elements', () => {
  assert.equal(DISTRICTS.length, 5);
  const expectedIds = ['place-centrale', 'artisan', 'garden', 'adventure', 'lanterns'];
  assert.deepEqual(
    DISTRICTS.map((d) => d.id),
    expectedIds,
  );

  for (const id of expectedIds) {
    const elements = getElementsForDistrict(id as (typeof DISTRICTS)[number]['id']);
    assert.ok(elements.length >= 4, `District ${id} should expose at least 4 selectable elements`);
  }

  // Verify iconic existing landmarks exist in catalog
  assert.ok(getElementById('CentralFountain'));
  assert.ok(getElementById('workshop-forge'));
  assert.ok(getElementById('workshop-menuiserie'));
  assert.ok(getElementById('workshop-tissage'));
  assert.ok(getElementById('workshop-poterie'));
  assert.ok(getElementById('garden-pond-west'));
  assert.ok(getElementById('ruin-arch'));
  assert.ok(getElementById('adventure-secret-grotto'));
  assert.ok(getElementById('lantern-bldg-ne'));
});

test('responsive camera framing pulls back further on portrait mobile than landscape desktop', () => {
  const desktopOverview = computeOverviewCameraView(1440 / 900);
  const mobileOverview = computeOverviewCameraView(390 / 844);
  assert.ok(
    mobileOverview.distance > desktopOverview.distance * 1.4,
    `Expected portrait mobile overview (${mobileOverview.distance.toFixed(1)}) to frame wider than desktop (${desktopOverview.distance.toFixed(1)})`,
  );

  const desktopArtisan = computeDistrictCameraView('artisan', 1440 / 900);
  const mobileArtisan = computeDistrictCameraView('artisan', 390 / 844);
  assert.ok(mobileArtisan.distance > desktopArtisan.distance * 1.3);

  const forgeView = computeElementCameraView('workshop-forge', 1440 / 900);
  assert.ok(forgeView !== null);
  assert.ok(
    forgeView.distance < desktopArtisan.distance,
    'Element close-up should zoom closer than district overview',
  );
  assert.ok(
    desktopArtisan.distance < desktopOverview.distance,
    'District focus should zoom closer than world overview',
  );
});

test('4-level exploration state machine supports forward progression and never traps the user', () => {
  let state = INITIAL_EXPLORATION_STATE;
  assert.equal(state.level, 'overview');
  assert.equal(state.districtId, null);
  assert.equal(state.elementId, null);

  // Level 1 -> Level 2 (District)
  state = reduceExplorationState(state, { type: 'SELECT_DISTRICT', districtId: 'artisan' });
  assert.equal(state.level, 'district');
  assert.equal(state.districtId, 'artisan');
  assert.equal(state.elementId, null);

  // Level 2 -> Level 3 (Element)
  state = reduceExplorationState(state, { type: 'SELECT_ELEMENT', elementId: 'workshop-forge' });
  assert.equal(state.level, 'element');
  assert.equal(state.districtId, 'artisan');
  assert.equal(state.elementId, 'workshop-forge');

  // Level 3 -> Level 4 (Interior)
  state = reduceExplorationState(state, { type: 'ENTER_INTERIOR' });
  assert.equal(state.level, 'interior');
  assert.equal(state.districtId, 'artisan');
  assert.equal(state.elementId, 'workshop-forge');

  // Step back from Level 4 -> Level 3 -> Level 2 -> Level 1
  state = reduceExplorationState(state, { type: 'GO_BACK' });
  assert.equal(state.level, 'element');
  assert.equal(state.elementId, 'workshop-forge');

  state = reduceExplorationState(state, { type: 'BACK_TO_DISTRICT' });
  assert.equal(state.level, 'district');
  assert.equal(state.districtId, 'artisan');
  assert.equal(state.elementId, null);

  state = reduceExplorationState(state, { type: 'BACK_TO_OVERVIEW' });
  assert.deepEqual(state, INITIAL_EXPLORATION_STATE);
});

test('non-interior elements safely ignore ENTER_INTERIOR while modular registry entries open cleanly', () => {
  const registeredIds = getRegisteredInteriorIds();
  assert.ok(registeredIds.length >= 4);
  for (const id of registeredIds) {
    assert.equal(hasAccessibleInterior(id), true);
    assert.ok(getInteriorDefinition(id) !== null);
    const el = getElementById(id);
    assert.ok(el !== null, `Registered interior ${id} must match a real catalog element`);
    assert.equal(el.hasInterior, true);
  }

  // Fountain has no interior -> ENTER_INTERIOR is a safe no-op
  let state = reduceExplorationState(INITIAL_EXPLORATION_STATE, {
    type: 'SELECT_ELEMENT',
    elementId: 'CentralFountain',
  });
  assert.equal(state.level, 'element');
  state = reduceExplorationState(state, { type: 'ENTER_INTERIOR' });
  assert.equal(state.level, 'element');
});

test('world-point resolution accurately identifies all 5 districts and nearby elements', () => {
  assert.equal(resolveDistrictAtPoint(0, 0), 'place-centrale');
  assert.equal(resolveDistrictAtPoint(72, -8), 'artisan');
  assert.equal(resolveDistrictAtPoint(0, 64), 'garden');
  assert.equal(resolveDistrictAtPoint(0, -110), 'adventure');
  assert.equal(resolveDistrictAtPoint(-98, 0), 'lanterns');

  // Nearby element selection inside Quartier des Artisans
  const forgeHit = resolveElementNearPoint(78.5, -14.2, 'artisan');
  assert.equal(forgeHit?.id, 'workshop-forge');

  // Direct district lookup consistency
  for (const el of EXPLORATION_ELEMENTS) {
    assert.ok(getDistrictById(el.districtId) !== null);
  }

  // Adaptive zoom bounds scale cleanly per level
  const ovBounds = getZoomBoundsForLevel('overview', 16 / 9);
  const distBounds = getZoomBoundsForLevel('district', 16 / 9);
  const elBounds = getZoomBoundsForLevel('element', 16 / 9);
  const intBounds = getZoomBoundsForLevel('interior', 16 / 9);
  assert.ok(ovBounds.maxDistance > distBounds.maxDistance);
  assert.ok(distBounds.maxDistance > elBounds.maxDistance);
  assert.ok(elBounds.maxDistance > intBounds.maxDistance);
});
