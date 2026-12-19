import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARTISAN_IMMERSIVE_CAMERA_CONFIG,
  ARTISAN_SCENE_CONFIG,
  clampTargetToArtisanSoloScene,
  cloneUniverseCameraSnapshot,
  computeArtisanImmersiveCamera,
  computeFadeTransitionOpacity,
  createArtisanSceneTransition,
  sampleArtisanSceneTransition,
  type UniverseCameraSnapshot,
} from './artisanSceneTransition';
import { ARTISAN_WORKSHOPS } from './artisanLayout';

test('transition duration is strictly 1000ms (1 second) and touch target minimum is 48px', () => {
  assert.equal(ARTISAN_SCENE_CONFIG.transitionDurationMs, 1000);
  assert.equal(ARTISAN_SCENE_CONFIG.swapProgressThreshold, 0.5);
  assert.ok(ARTISAN_SCENE_CONFIG.returnButtonMinPx >= 48);
});

test('fade opacity progresses smoothly from 0 -> 1 at 500ms -> 0 at 1000ms', () => {
  assert.equal(computeFadeTransitionOpacity(0), 0);
  assert.ok(computeFadeTransitionOpacity(0.25) > 0.45 && computeFadeTransitionOpacity(0.25) < 0.55);
  assert.equal(computeFadeTransitionOpacity(0.5), 1);
  assert.ok(computeFadeTransitionOpacity(0.75) > 0.45 && computeFadeTransitionOpacity(0.75) < 0.55);
  assert.equal(computeFadeTransitionOpacity(1), 0);
});

test('transition triggers scene swap exactly once at 500ms and completes at 1000ms', () => {
  const t = createArtisanSceneTransition('universe', 'artisan-scene', 2000);

  const sStart = sampleArtisanSceneTransition(t, 2000);
  assert.equal(sStart.phase, 'fading-out');
  assert.equal(sStart.shouldSwap, false);
  assert.equal(sStart.completed, false);
  assert.equal(sStart.opacity, 0);

  const sBeforeMid = sampleArtisanSceneTransition(t, 2450);
  assert.equal(sBeforeMid.phase, 'fading-out');
  assert.equal(sBeforeMid.shouldSwap, false);
  assert.ok(sBeforeMid.opacity > 0.9);

  const sMid = sampleArtisanSceneTransition(t, 2500);
  assert.equal(sMid.shouldSwap, true);
  assert.equal(sMid.opacity, 1);
  assert.equal(sMid.completed, false);

  // Mark swapped as the scene engine does at midpoint
  t.swapped = true;
  const sAfterMid = sampleArtisanSceneTransition(t, 2750);
  assert.equal(sAfterMid.shouldSwap, false);
  assert.equal(sAfterMid.phase, 'fading-in');
  assert.ok(sAfterMid.opacity > 0.4 && sAfterMid.opacity < 0.6);

  const sEnd = sampleArtisanSceneTransition(t, 3000);
  assert.equal(sEnd.completed, true);
  assert.equal(sEnd.opacity, 0);
  assert.equal(sEnd.phase, 'idle');
});

test('Universe camera snapshot clones cleanly including FOV and solo Artisan walk bounds hold', () => {
  const original: UniverseCameraSnapshot = {
    position: [120, 180, 140],
    target: [-20, 2, -25],
    fov: 35,
    minDistance: 40,
    maxDistance: 520,
    fogNear: 680,
    fogFar: 1520,
  };
  const saved = cloneUniverseCameraSnapshot(original);
  original.position[0] = 999;
  original.target[2] = -999;
  original.fov = 65;

  assert.deepEqual(saved.position, [120, 180, 140]);
  assert.deepEqual(saved.target, [-20, 2, -25]);
  assert.equal(saved.fov, 35);

  const clampedWest = clampTargetToArtisanSoloScene(-20, 0);
  assert.equal(clampedWest.x, ARTISAN_SCENE_CONFIG.soloWalkBounds.minX);
  const clampedEast = clampTargetToArtisanSoloScene(220, 50);
  assert.equal(clampedEast.x, ARTISAN_SCENE_CONFIG.soloWalkBounds.maxX);
  assert.equal(clampedEast.z, ARTISAN_SCENE_CONFIG.soloWalkBounds.maxZ);
});

test('Artisan immersive camera enforces human height y=2.0, exact 5deg downward pitch, and FOV 55/65 rules', () => {
  const cases = [
    { label: 'PC', width: 1440, height: 900, expectedFov: 55, expectedPortraitPhone: false },
    { label: 'Tablet Portrait', width: 820, height: 1180, expectedFov: 55, expectedPortraitPhone: false },
    { label: 'Tablet Landscape', width: 1024, height: 768, expectedFov: 55, expectedPortraitPhone: false },
    { label: 'Phone Portrait', width: 390, height: 844, expectedFov: 65, expectedPortraitPhone: true },
    { label: 'Phone Landscape', width: 844, height: 390, expectedFov: 55, expectedPortraitPhone: false },
  ];

  for (const c of cases) {
    const view = computeArtisanImmersiveCamera(c.width, c.height);
    assert.equal(view.fov, c.expectedFov, `${c.label} FOV mismatch`);
    assert.equal(view.isPortraitPhone, c.expectedPortraitPhone, `${c.label} phone flag mismatch`);
    assert.equal(view.position[1], ARTISAN_IMMERSIVE_CAMERA_CONFIG.cameraHeight, `${c.label} height must be 2.0`);

    const horizDist = Math.hypot(
      view.target[0] - view.position[0],
      view.target[2] - view.position[2],
    );
    const dropY = view.position[1] - view.target[1];
    const actualPitchDeg = (Math.atan2(dropY, horizDist) * 180) / Math.PI;
    assert.ok(
      Math.abs(actualPitchDeg - 5.0) < 0.01,
      `${c.label} pitch should be 5.0deg, got ${actualPitchDeg.toFixed(4)}deg`,
    );
    assert.ok(
      horizDist >= view.minDistance && horizDist <= view.maxDistance,
      `${c.label} focus distance must stay inside OrbitControls bounds to prevent drift`,
    );
  }
});

test('Portrait phone automatically pulls back and frames all 4 important workshops inside horizontal FOV', () => {
  const pcView = computeArtisanImmersiveCamera(1440, 900);
  const phoneView = computeArtisanImmersiveCamera(390, 844);

  assert.ok(
    phoneView.position[0] > pcView.position[0] + 15,
    'Portrait phone camera should pull back automatically compared to PC',
  );

  // Verify every workshop center falls cleanly inside the horizontal FOV cone on portrait phone
  const aspect = 390 / 844;
  const halfH = Math.atan(Math.tan(((phoneView.fov * 0.5) * Math.PI) / 180) * aspect);
  const lookDx = phoneView.target[0] - phoneView.position[0];
  const lookDz = phoneView.target[2] - phoneView.position[2];
  const lookLen = Math.hypot(lookDx, lookDz);
  const fx = lookDx / lookLen;
  const fz = lookDz / lookLen;
  const rx = -fz;
  const rz = fx;

  for (const ws of ARTISAN_WORKSHOPS) {
    const vx = ws.x - phoneView.position[0];
    const vz = ws.z - phoneView.position[2];
    const forwardDist = vx * fx + vz * fz;
    const lateralOffset = Math.abs(vx * rx + vz * rz);
    const angle = Math.atan2(lateralOffset, forwardDist);
    assert.ok(
      forwardDist > 0 && angle < halfH,
      `Workshop ${ws.name} must stay inside portrait phone FOV (${((angle * 180) / Math.PI).toFixed(1)}° < ${((halfH * 180) / Math.PI).toFixed(1)}°)`,
    );
  }
});
