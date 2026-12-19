import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARTISAN_SELECTABLE_PLACES,
  ARTISAN_SELECTION_CONFIG,
  INITIAL_ARTISAN_SELECTION_STATE,
  clampPlaceLabelToViewport,
  ensureMinimumTouchBounds,
  getArtisanPlaceById,
  pickProjectedArtisanPlace,
  reduceArtisanSelectionState,
  type ProjectedArtisanPlace,
} from './artisanPlaceSelection';

test('Artisan selection config enforces #D9A441 golden outline, >= 48px touch zones, and zero zoom on select', () => {
  assert.equal(ARTISAN_SELECTION_CONFIG.outlineHex, 0xd9a441);
  assert.equal(ARTISAN_SELECTION_CONFIG.outlineCssHex, '#D9A441');
  assert.ok(ARTISAN_SELECTION_CONFIG.minTouchTargetPx >= 48);
  assert.equal(ARTISAN_SELECTION_CONFIG.zoomOnSelect, false);
});

test('All 9 accessible Artisan workshops, boutiques, and outdoor work areas are registered and lookupable', () => {
  assert.equal(ARTISAN_SELECTABLE_PLACES.length, 9);
  const expectedIds = [
    'workshop-menuiserie',
    'workshop-forge',
    'workshop-tissage',
    'workshop-poterie',
    'artisan-stall-menuiserie',
    'artisan-stall-tissage',
    'artisan-stall-poterie',
    'outdoor-carpentry',
    'outdoor-smithy',
  ];
  for (const id of expectedIds) {
    const place = getArtisanPlaceById(id);
    assert.ok(place, `Missing selectable Artisan place: ${id}`);
    assert.ok(place.name.length > 0);
  }
});

test('ensureMinimumTouchBounds guarantees at least 48x48px hit zones even for distant small stalls', () => {
  const tiny = ensureMinimumTouchBounds(200, 214, 300, 312);
  assert.ok(tiny.maxX - tiny.minX >= 48);
  assert.ok(tiny.maxY - tiny.minY >= 48);
  assert.equal((tiny.minX + tiny.maxX) * 0.5, 207);
  assert.equal((tiny.minY + tiny.maxY) * 0.5, 306);

  // Larger projected building preserves its full larger footprint
  const large = ensureMinimumTouchBounds(100, 260, 120, 310);
  assert.equal(large.maxX - large.minX, 160);
  assert.equal(large.maxY - large.minY, 190);
});

test('pickProjectedArtisanPlace selects accurately inside >= 48px zones and rejects misses', () => {
  const forgeBounds = ensureMinimumTouchBounds(980, 1180, 220, 460);
  const stallBounds = ensureMinimumTouchBounds(610, 628, 340, 360);
  const projected: ProjectedArtisanPlace[] = [
    {
      id: 'workshop-forge',
      name: 'Forge',
      category: 'Atelier',
      screenX: 1080,
      screenY: 340,
      labelX: 1080,
      labelY: 210,
      hitMinX: forgeBounds.minX,
      hitMaxX: forgeBounds.maxX,
      hitMinY: forgeBounds.minY,
      hitMaxY: forgeBounds.maxY,
      depth: 0.72,
      visible: true,
    },
    {
      id: 'artisan-stall-poterie',
      name: 'Échoppe du Potier',
      category: 'Échoppe',
      screenX: 619,
      screenY: 350,
      labelX: 619,
      labelY: 318,
      hitMinX: stallBounds.minX,
      hitMaxX: stallBounds.maxX,
      hitMinY: stallBounds.minY,
      hitMaxY: stallBounds.maxY,
      depth: 0.81,
      visible: true,
    },
  ];

  assert.equal(pickProjectedArtisanPlace(1050, 310, projected)?.id, 'workshop-forge');
  // Tap 20px away from tiny stall center still hits cleanly inside its 48px touch zone
  assert.equal(pickProjectedArtisanPlace(639, 368, projected)?.id, 'artisan-stall-poterie');
  // Tap on open sky misses cleanly
  assert.equal(pickProjectedArtisanPlace(120, 100, projected), null);
});

test('clampPlaceLabelToViewport keeps labels readable on desktop and portrait phone', () => {
  const phoneLabel = clampPlaceLabelToViewport(12, 18, 390, 844);
  assert.ok(phoneLabel.x >= 96 && phoneLabel.x <= 390 - 96);
  assert.ok(phoneLabel.y >= 94 && phoneLabel.y <= 844 - 72);

  const pcLabel = clampPlaceLabelToViewport(1430, 890, 1440, 900);
  assert.ok(pcLabel.x <= 1440 - 124);
  assert.ok(pcLabel.y <= 900 - 72);
});

test('reduceArtisanSelectionState manages hover, selection, and clear cleanly', () => {
  let state = INITIAL_ARTISAN_SELECTION_STATE;
  state = reduceArtisanSelectionState(state, { type: 'HOVER', placeId: 'workshop-forge' });
  assert.equal(state.hoveredId, 'workshop-forge');
  assert.equal(state.selectedId, null);

  state = reduceArtisanSelectionState(state, { type: 'SELECT', placeId: 'workshop-forge' });
  assert.equal(state.selectedId, 'workshop-forge');

  state = reduceArtisanSelectionState(state, { type: 'HOVER', placeId: 'artisan-stall-poterie' });
  assert.equal(state.hoveredId, 'artisan-stall-poterie');
  assert.equal(state.selectedId, 'workshop-forge');

  state = reduceArtisanSelectionState(state, { type: 'SELECT', placeId: 'invalid-id' });
  assert.equal(state.selectedId, null);

  state = reduceArtisanSelectionState(state, { type: 'CLEAR' });
  assert.deepEqual(state, INITIAL_ARTISAN_SELECTION_STATE);
});
