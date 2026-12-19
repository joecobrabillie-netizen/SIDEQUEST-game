import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PLAYER_CONTROLS_CONFIG,
  clampTargetToWorld,
  clampZoomDistance,
  computeCameraRelativeMoveDelta,
  computeJoystickState,
  detectTouchEnvironment,
  mapKeyToMoveDirection,
} from './playerControls';

test('Control constants match exact PC and mobile requirements', () => {
  assert.equal(PLAYER_CONTROLS_CONFIG.moveSpeed, 10);
  assert.equal(PLAYER_CONTROLS_CONFIG.minZoomDistance, 40);
  assert.equal(PLAYER_CONTROLS_CONFIG.maxZoomDistance, 180);
  assert.equal(PLAYER_CONTROLS_CONFIG.joystickDiameterPx, 120);
  assert.ok(PLAYER_CONTROLS_CONFIG.joystickKnobPx >= 48);
  assert.equal(PLAYER_CONTROLS_CONFIG.minTouchTargetPx, 48);
});

test('ZQSD, WASD, and Arrow keys map accurately to camera-relative directions', () => {
  assert.equal(mapKeyToMoveDirection('z'), 'forward');
  assert.equal(mapKeyToMoveDirection('Z'), 'forward');
  assert.equal(mapKeyToMoveDirection('w'), 'forward');
  assert.equal(mapKeyToMoveDirection('ArrowUp'), 'forward');

  assert.equal(mapKeyToMoveDirection('s'), 'backward');
  assert.equal(mapKeyToMoveDirection('S'), 'backward');
  assert.equal(mapKeyToMoveDirection('ArrowDown'), 'backward');

  assert.equal(mapKeyToMoveDirection('q'), 'left');
  assert.equal(mapKeyToMoveDirection('a'), 'left');
  assert.equal(mapKeyToMoveDirection('ArrowLeft'), 'left');

  assert.equal(mapKeyToMoveDirection('d'), 'right');
  assert.equal(mapKeyToMoveDirection('D'), 'right');
  assert.equal(mapKeyToMoveDirection('ArrowRight'), 'right');

  assert.equal(mapKeyToMoveDirection('x'), null);
});

test('Camera-relative movement travels at exactly 10 units/sec including diagonals', () => {
  // Camera looking straight North (-Z)
  const fwd = computeCameraRelativeMoveDelta(0, 1, [0, 50, 50], [0, 0, 0], 1.0);
  assert.ok(Math.abs(fwd.dx) < 1e-6);
  assert.ok(Math.abs(fwd.dz - -10) < 1e-6);

  const right = computeCameraRelativeMoveDelta(1, 0, [0, 50, 50], [0, 0, 0], 1.0);
  assert.ok(Math.abs(right.dx - 10) < 1e-6);
  assert.ok(Math.abs(right.dz) < 1e-6);

  // Diagonal input normalized to exact 10 u/s
  const diag = computeCameraRelativeMoveDelta(1, 1, [45, 55, 45], [0, 1.5, 0], 1.0);
  assert.ok(
    Math.abs(Math.hypot(diag.dx, diag.dz) - 10) < 1e-6,
    `Diagonal speed must be 10 u/s, got ${Math.hypot(diag.dx, diag.dz)}`,
  );

  // Half-second step = 5 units
  const half = computeCameraRelativeMoveDelta(0, 1, [45, 55, 45], [0, 1.5, 0], 0.5);
  assert.ok(Math.abs(Math.hypot(half.dx, half.dz) - 5) < 1e-6);
});

test('Virtual joystick clamps within 120px rim, filters deadzone, and maps up to forward', () => {
  const maxR = 34;

  // Inside deadzone -> neutral
  const tiny = computeJoystickState(2, -1, maxR);
  assert.equal(tiny.active, false);
  assert.equal(tiny.x, 0);
  assert.equal(tiny.y, 0);

  // Full drag upward (-dy) -> forward (+1)
  const up = computeJoystickState(0, -120, maxR);
  assert.equal(up.active, true);
  assert.ok(Math.abs(up.x) < 1e-6);
  assert.ok(Math.abs(up.y - 1) < 1e-6);
  assert.ok(Math.abs(up.knobY - -maxR) < 1e-6);

  // Far diagonal drag -> circularly clamped to unit circle
  const diag = computeJoystickState(200, 200, maxR);
  assert.equal(diag.active, true);
  assert.ok(Math.abs(Math.hypot(diag.x, diag.y) - 1) < 1e-6);
  assert.ok(Math.abs(Math.hypot(diag.knobX, diag.knobY) - maxR) < 1e-6);
});

test('Touch detection hides joystick on desktop PC and shows it on touch screens', () => {
  // Desktop PC with mouse
  assert.equal(
    detectTouchEnvironment({
      coarsePointer: false,
      hoverNone: false,
      maxTouchPoints: 0,
      viewportWidth: 1440,
    }),
    false,
  );

  // Mobile phone
  assert.equal(
    detectTouchEnvironment({
      coarsePointer: true,
      hoverNone: true,
      maxTouchPoints: 5,
      viewportWidth: 390,
    }),
    true,
  );

  // Emulated mobile viewport with touch points
  assert.equal(
    detectTouchEnvironment({
      coarsePointer: false,
      hoverNone: false,
      maxTouchPoints: 1,
      viewportWidth: 390,
    }),
    true,
  );
});

test('Zoom distance clamps strictly between 40 and 180 and world bounds keep player inside all 5 zones', () => {
  assert.equal(clampZoomDistance(15), 40);
  assert.equal(clampZoomDistance(83), 83);
  assert.equal(clampZoomDistance(260), 180);

  const clampedWest = clampTargetToWorld(-300, 0);
  assert.equal(clampedWest.x, PLAYER_CONTROLS_CONFIG.worldBounds.minX);
  const clampedNorth = clampTargetToWorld(0, -400);
  assert.equal(clampedNorth.z, PLAYER_CONTROLS_CONFIG.worldBounds.minZ);
});
