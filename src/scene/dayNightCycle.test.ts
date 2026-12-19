import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DAY_NIGHT_CONFIG,
  DAY_NIGHT_PRESETS,
  PHASE_ORDER,
  sampleDayNightCycle,
} from './dayNightCycle';

test('120-second cycle loops cleanly across all 4 phases in exact order', () => {
  assert.equal(DAY_NIGHT_CONFIG.cycleDurationSeconds, 120);
  assert.equal(DAY_NIGHT_CONFIG.phaseDurationSeconds, 30);
  assert.equal(DAY_NIGHT_CONFIG.transitionDurationSeconds, 5);
  assert.deepEqual([...PHASE_ORDER], ['morning', 'afternoon', 'evening', 'night']);

  assert.equal(sampleDayNightCycle(0).phase, 'morning');
  assert.equal(sampleDayNightCycle(15).phase, 'morning');
  assert.equal(sampleDayNightCycle(30).phase, 'afternoon');
  assert.equal(sampleDayNightCycle(45).phase, 'afternoon');
  assert.equal(sampleDayNightCycle(60).phase, 'evening');
  assert.equal(sampleDayNightCycle(75).phase, 'evening');
  assert.equal(sampleDayNightCycle(90).phase, 'night');
  assert.equal(sampleDayNightCycle(105).phase, 'night');

  // Loop continuity at 120s and 240s
  const t0 = sampleDayNightCycle(0);
  const t120 = sampleDayNightCycle(120);
  const t240 = sampleDayNightCycle(240);
  assert.equal(t120.phase, t0.phase);
  assert.equal(t120.skyHexString, t0.skyHexString);
  assert.equal(t240.skyHexString, t0.skyHexString);
});

test('Steady phases match exact required hex colors for morning, evening, and night', () => {
  const morning = sampleDayNightCycle(10);
  assert.equal(morning.skyHexString, '#BFE3F2');
  assert.equal(DAY_NIGHT_PRESETS.morning.sunHex, 0xf2e4c9);

  const evening = sampleDayNightCycle(70);
  assert.equal(evening.skyHexString, '#E8A06A');
  assert.equal(evening.lanternHex, 0xd9a441);

  const night = sampleDayNightCycle(100);
  assert.equal(night.skyHexString, '#26364F');
});

test('5-second transitions progress smoothly between all adjacent phases and wrap-around', () => {
  const boundaries = [25, 55, 85, 115];

  for (const start of boundaries) {
    const before = sampleDayNightCycle(start);
    const mid = sampleDayNightCycle(start + 2.5);
    const nearEnd = sampleDayNightCycle(start + 4.99);
    const after = sampleDayNightCycle(start + 5);

    assert.equal(before.transitionProgress, 0);
    assert.ok(
      Math.abs(mid.transitionProgress - 0.5) < 1e-6,
      `Midpoint at ${start + 2.5}s should be 0.5`,
    );
    assert.ok(
      nearEnd.transitionProgress > 0.99,
      `Near end at ${start + 4.99}s should approach 1`,
    );
    assert.equal(after.transitionProgress, 0);

    // Zero discontinuity across boundary (start + 4.999 -> start + 5.0)
    const almost = sampleDayNightCycle(start + 4.999);
    const dr = Math.abs(almost.skyColor.r - after.skyColor.r);
    const dg = Math.abs(almost.skyColor.g - after.skyColor.g);
    const db = Math.abs(almost.skyColor.b - after.skyColor.b);
    assert.ok(
      dr < 0.01 && dg < 0.01 && db < 0.01,
      `Transition at ${start + 5}s must be seamless (delta ${dr},${dg},${db})`,
    );
  }
});

test('Lanterns and luminous windows stay dim during day and illuminate during evening and night', () => {
  const morning = sampleDayNightCycle(10);
  const afternoon = sampleDayNightCycle(42);
  const transitionToEvening = sampleDayNightCycle(57.5);
  const evening = sampleDayNightCycle(72);
  const night = sampleDayNightCycle(102);

  assert.equal(morning.lanternPower, 0);
  assert.equal(afternoon.lanternPower, 0);
  assert.ok(
    transitionToEvening.lanternPower > 0.3 && transitionToEvening.lanternPower < 0.7,
    'Lanterns should progressively ignite during the 5s afternoon->evening transition',
  );
  assert.ok(evening.lanternPower >= 0.85, 'Lanterns must be lit in the evening');
  assert.equal(night.lanternPower, 1.0, 'Lanterns must stay lit at night');

  assert.ok(evening.lanternEmissive > morning.lanternEmissive * 10);
  assert.ok(evening.lanternCityWindowEmissive > morning.lanternCityWindowEmissive * 10);
  assert.ok(evening.villageWindowEmissive > morning.villageWindowEmissive * 10);
  assert.ok(night.lanternPoolOpacity > 0.9);
  assert.equal(morning.lanternPoolOpacity, 0);
});

test('Light intensity and shadow softness adapt cleanly across all 4 phases', () => {
  const morning = sampleDayNightCycle(10);
  const afternoon = sampleDayNightCycle(42);
  const evening = sampleDayNightCycle(72);
  const night = sampleDayNightCycle(102);

  // Afternoon is brightest; evening dims softly; night is dimmest
  assert.ok(afternoon.sunIntensity > morning.sunIntensity);
  assert.ok(morning.sunIntensity > evening.sunIntensity);
  assert.ok(evening.sunIntensity > night.sunIntensity);

  // Shadows adapt from crisp afternoon -> balanced morning -> soft evening -> very soft night
  assert.ok(afternoon.shadowRadius < morning.shadowRadius);
  assert.ok(morning.shadowRadius < evening.shadowRadius);
  assert.ok(evening.shadowRadius < night.shadowRadius);
  assert.ok(morning.shadowIntensity > evening.shadowIntensity);
  assert.ok(evening.shadowIntensity > night.shadowIntensity);
  assert.ok(morning.contactShadowOpacity > evening.contactShadowOpacity);
  assert.ok(evening.contactShadowOpacity > night.contactShadowOpacity);
});
