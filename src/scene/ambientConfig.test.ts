import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AMBIENT_CONFIG,
  CLOUD_SPECS,
  DEG_TO_RAD,
  sampleCloudX,
  sampleFlowerSway,
  sampleLanternFlicker,
  sampleTreeLeafSway,
  sampleWaterFlow,
} from './ambientConfig';

test('Ambient animation caps match exact specification (max 10 trees @ 2°, max 20 flowers @ 1°, 5 clouds 20-30u)', () => {
  assert.equal(AMBIENT_CONFIG.maxAnimatedTrees, 10);
  assert.equal(AMBIENT_CONFIG.treeSwayMaxDeg, 2);
  assert.equal(AMBIENT_CONFIG.maxAnimatedFlowers, 20);
  assert.equal(AMBIENT_CONFIG.flowerSwayMaxDeg, 1);
  assert.equal(AMBIENT_CONFIG.lanternFlickerMin, 0.9);
  assert.equal(AMBIENT_CONFIG.lanternFlickerMax, 1.1);
  assert.equal(AMBIENT_CONFIG.lanternFlickerPeriodSec, 3.0);

  assert.equal(CLOUD_SPECS.length, 5);
  for (const cloud of CLOUD_SPECS) {
    assert.ok(
      cloud.width >= 20 && cloud.width <= 30,
      `${cloud.id} width ${cloud.width} must be between 20 and 30 units`,
    );
    assert.ok(cloud.y >= 30, `${cloud.id} must float well above tallest 16u trees`);
    assert.ok(cloud.speed > 0 && cloud.speed <= 2.5, `${cloud.id} must move slowly`);
  }
});

test('Tree leaf oscillation never exceeds 2 degrees and moves continuously', () => {
  const maxRad = 2.0 * DEG_TO_RAD + 1e-9;
  let observedMax = 0;

  for (let i = 0; i < 400; i++) {
    const t = i * 0.13;
    const { rotX, rotZ } = sampleTreeLeafSway(t, 0.7);
    const total = Math.hypot(rotX, rotZ);
    assert.ok(total <= maxRad, `Tree tilt ${total / DEG_TO_RAD}° exceeded 2°`);
    if (total > observedMax) observedMax = total;
  }

  assert.ok(observedMax > 1.5 * DEG_TO_RAD, 'Tree sway should be gently perceptible');
});

test('Flower undulation never exceeds 1 degree and moves continuously', () => {
  const maxRad = 1.0 * DEG_TO_RAD + 1e-9;
  let observedMax = 0;

  for (let i = 0; i < 400; i++) {
    const t = i * 0.11;
    const { rotX, rotZ } = sampleFlowerSway(t, 1.2);
    const total = Math.hypot(rotX, rotZ);
    assert.ok(total <= maxRad, `Flower tilt ${total / DEG_TO_RAD}° exceeded 1°`);
    if (total > observedMax) observedMax = total;
  }

  assert.ok(observedMax > 0.75 * DEG_TO_RAD, 'Flower sway should be subtly active');
});

test('Lantern flicker oscillates smoothly between 0.9 and 1.1 over an exact 3-second period', () => {
  // At phase 0: t=0 -> 1.0, t=0.75 -> 1.1, t=1.5 -> 1.0, t=2.25 -> 0.9, t=3.0 -> 1.0
  assert.ok(Math.abs(sampleLanternFlicker(0, 0) - 1.0) < 1e-9);
  assert.ok(Math.abs(sampleLanternFlicker(0.75, 0) - 1.1) < 1e-9);
  assert.ok(Math.abs(sampleLanternFlicker(1.5, 0) - 1.0) < 1e-9);
  assert.ok(Math.abs(sampleLanternFlicker(2.25, 0) - 0.9) < 1e-9);
  assert.ok(Math.abs(sampleLanternFlicker(3.0, 0) - 1.0) < 1e-9);

  for (let i = 0; i < 300; i++) {
    const v = sampleLanternFlicker(i * 0.037, 0.9);
    assert.ok(v >= 0.9 - 1e-9 && v <= 1.1 + 1e-9, `Flicker ${v} out of [0.9, 1.1]`);
  }
});

test('Clouds drift smoothly and wrap within horizon bounds; water flow progresses steadily', () => {
  for (const cloud of CLOUD_SPECS) {
    const x0 = sampleCloudX(cloud, 0);
    const x10 = sampleCloudX(cloud, 10);
    assert.ok(x0 >= AMBIENT_CONFIG.cloudWrapMinX && x0 <= AMBIENT_CONFIG.cloudWrapMaxX);
    assert.ok(x10 >= AMBIENT_CONFIG.cloudWrapMinX && x10 <= AMBIENT_CONFIG.cloudWrapMaxX);
    assert.notEqual(x0, x10);

    // Check far future wrap remains bounded
    const xLong = sampleCloudX(cloud, 5000);
    assert.ok(xLong >= AMBIENT_CONFIG.cloudWrapMinX && xLong <= AMBIENT_CONFIG.cloudWrapMaxX);
  }

  const w0 = sampleWaterFlow(0);
  const w2 = sampleWaterFlow(2);
  assert.ok(w2.streamOffsetU > w0.streamOffsetU);
  assert.ok(w2.pondOffsetU > w0.pondOffsetU);
  assert.ok(w2.fountainSwirlRad > w0.fountainSwirlRad);
});
