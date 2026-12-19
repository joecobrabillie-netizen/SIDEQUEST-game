export type DayNightPhase = 'morning' | 'afternoon' | 'evening' | 'night';

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface DayNightPhasePreset {
  phase: DayNightPhase;
  skyHex: number;
  sunHex: number;
  sunIntensity: number;
  sunPosition: readonly [number, number, number];
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  bounceHex: number;
  bounceIntensity: number;
  shadowRadius: number;
  shadowIntensity: number;
  contactShadowOpacity: number;
  envIntensity: number;
  exposure: number;
  /** 0 = off in daylight, 1 = warmly lit in evening/night */
  lanternPower: number;
  lanternEmissive: number;
  lanternCityWindowEmissive: number;
  villageWindowEmissive: number;
  lanternPoolOpacity: number;
  lanternPointMultiplier: number;
  lanternPointDistanceScale: number;
  plazaPointMultiplier: number;
}

export interface DayNightSample {
  cycleTime: number;
  phase: DayNightPhase;
  nextPhase: DayNightPhase;
  transitionProgress: number; // 0 during steady phase, (0..1) during 5s transition
  skyColor: RgbColor;
  skyHexString: string;
  sunColor: RgbColor;
  sunIntensity: number;
  sunPosition: [number, number, number];
  hemiSkyColor: RgbColor;
  hemiGroundColor: RgbColor;
  hemiIntensity: number;
  bounceColor: RgbColor;
  bounceIntensity: number;
  shadowRadius: number;
  shadowIntensity: number;
  contactShadowOpacity: number;
  envIntensity: number;
  exposure: number;
  lanternPower: number;
  lanternEmissive: number;
  lanternCityWindowEmissive: number;
  villageWindowEmissive: number;
  lanternPoolOpacity: number;
  lanternPointMultiplier: number;
  lanternPointDistanceScale: number;
  plazaPointMultiplier: number;
  lanternHex: number;
}

export const DAY_NIGHT_CONFIG = {
  cycleDurationSeconds: 120,
  phaseDurationSeconds: 30,
  transitionDurationSeconds: 5,
  lanternHex: 0xd9a441,
  morningSkyHex: 0xbfe3f2,
  morningLightHex: 0xf2e4c9,
  eveningSkyHex: 0xe8a06a,
  nightSkyHex: 0x26364f,
} as const;

export const PHASE_ORDER: readonly DayNightPhase[] = [
  'morning',
  'afternoon',
  'evening',
  'night',
] as const;

export const DAY_NIGHT_PRESETS: Record<DayNightPhase, DayNightPhasePreset> = {
  // 0–30s: Matin, lumière claire #F2E4C9 et ciel #BFE3F2
  morning: {
    phase: 'morning',
    skyHex: 0xbfe3f2,
    sunHex: 0xf2e4c9,
    sunIntensity: 1.95,
    sunPosition: [58, 62, 34],
    hemiSkyHex: 0xbfe3f2,
    hemiGroundHex: 0x6fa85b,
    hemiIntensity: 1.0,
    bounceHex: 0xbfe3f2,
    bounceIntensity: 0.36,
    shadowRadius: 3.2,
    shadowIntensity: 1.0,
    contactShadowOpacity: 0.45,
    envIntensity: 0.34,
    exposure: 1.06,
    lanternPower: 0.0,
    lanternEmissive: 0.08,
    lanternCityWindowEmissive: 0.06,
    villageWindowEmissive: 0.06,
    lanternPoolOpacity: 0.0,
    lanternPointMultiplier: 0.04,
    lanternPointDistanceScale: 0.85,
    plazaPointMultiplier: 0.04,
  },

  // 30–60s: Après-midi, soleil chaleureux et couleurs lumineuses
  afternoon: {
    phase: 'afternoon',
    skyHex: 0xaadbf2,
    sunHex: 0xffe4b5,
    sunIntensity: 2.38,
    sunPosition: [-24, 76, 48],
    hemiSkyHex: 0xd4eefc,
    hemiGroundHex: 0x7ab464,
    hemiIntensity: 1.14,
    bounceHex: 0xf6e6c8,
    bounceIntensity: 0.46,
    shadowRadius: 2.4,
    shadowIntensity: 1.0,
    contactShadowOpacity: 0.48,
    envIntensity: 0.42,
    exposure: 1.12,
    lanternPower: 0.0,
    lanternEmissive: 0.06,
    lanternCityWindowEmissive: 0.05,
    villageWindowEmissive: 0.05,
    lanternPoolOpacity: 0.0,
    lanternPointMultiplier: 0.03,
    lanternPointDistanceScale: 0.85,
    plazaPointMultiplier: 0.03,
  },

  // 60–90s: Soir, ciel orangé #E8A06A, lanternes et fenêtres lumineuses #D9A441
  evening: {
    phase: 'evening',
    skyHex: 0xe8a06a,
    sunHex: 0xf4a866,
    sunIntensity: 1.28,
    sunPosition: [-86, 26, 28],
    hemiSkyHex: 0xe8a06a,
    hemiGroundHex: 0x5c5b46,
    hemiIntensity: 0.78,
    bounceHex: 0xd89066,
    bounceIntensity: 0.28,
    shadowRadius: 4.2,
    shadowIntensity: 0.82,
    contactShadowOpacity: 0.34,
    envIntensity: 0.24,
    exposure: 1.02,
    lanternPower: 0.9,
    lanternEmissive: 1.9,
    lanternCityWindowEmissive: 1.6,
    villageWindowEmissive: 1.25,
    lanternPoolOpacity: 0.86,
    lanternPointMultiplier: 3.1,
    lanternPointDistanceScale: 1.45,
    plazaPointMultiplier: 1.2,
  },

  // 90–120s: Nuit, ciel bleu profond #26364F et lumières douces des lanternes
  night: {
    phase: 'night',
    skyHex: 0x26364f,
    sunHex: 0x8eaad6,
    sunIntensity: 0.48,
    sunPosition: [44, 68, -42],
    hemiSkyHex: 0x3b5278,
    hemiGroundHex: 0x1d293b,
    hemiIntensity: 0.52,
    bounceHex: 0x354b70,
    bounceIntensity: 0.2,
    shadowRadius: 5.4,
    shadowIntensity: 0.52,
    contactShadowOpacity: 0.2,
    envIntensity: 0.14,
    exposure: 0.96,
    lanternPower: 1.0,
    lanternEmissive: 2.25,
    lanternCityWindowEmissive: 1.75,
    villageWindowEmissive: 1.4,
    lanternPoolOpacity: 0.96,
    lanternPointMultiplier: 4.2,
    lanternPointDistanceScale: 1.65,
    plazaPointMultiplier: 1.5,
  },
};

export function hexToRgb(hex: number): RgbColor {
  return {
    r: ((hex >> 16) & 0xff) / 255,
    g: ((hex >> 8) & 0xff) / 255,
    b: (hex & 0xff) / 255,
  };
}

export function rgbToHexString(c: RgbColor): string {
  const toByte = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v * 255)))
      .toString(16)
      .padStart(2, '0');
  return `#${toByte(c.r)}${toByte(c.g)}${toByte(c.b)}`.toUpperCase();
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function lerpRgb(hexA: number, hexB: number, t: number): RgbColor {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  return {
    r: lerp(a.r, b.r, t),
    g: lerp(a.g, b.g, t),
    b: lerp(a.b, b.b, t),
  };
}

/**
 * Evaluates the 120-second looping day/night visual cycle at any elapsed time (seconds).
 * Each phase lasts 30 seconds, with a progressive 5-second smoothstep transition
 * during the final 5 seconds of each phase into the next phase (looping seamlessly at 120s).
 */
export function sampleDayNightCycle(elapsedSeconds: number): DayNightSample {
  const { cycleDurationSeconds, phaseDurationSeconds, transitionDurationSeconds } =
    DAY_NIGHT_CONFIG;
  const cycleTime =
    ((elapsedSeconds % cycleDurationSeconds) + cycleDurationSeconds) % cycleDurationSeconds;

  const phaseIndex = Math.min(
    PHASE_ORDER.length - 1,
    Math.floor(cycleTime / phaseDurationSeconds),
  );
  const nextPhaseIndex = (phaseIndex + 1) % PHASE_ORDER.length;

  const phase = PHASE_ORDER[phaseIndex];
  const nextPhase = PHASE_ORDER[nextPhaseIndex];
  const localTime = cycleTime - phaseIndex * phaseDurationSeconds;
  const transitionStart = phaseDurationSeconds - transitionDurationSeconds;

  const rawProgress =
    localTime > transitionStart
      ? (localTime - transitionStart) / transitionDurationSeconds
      : 0;
  const blend = smoothstep01(rawProgress);

  const a = DAY_NIGHT_PRESETS[phase];
  const b = DAY_NIGHT_PRESETS[nextPhase];

  const skyColor = lerpRgb(a.skyHex, b.skyHex, blend);

  return {
    cycleTime,
    phase,
    nextPhase,
    transitionProgress: rawProgress,
    skyColor,
    skyHexString: rgbToHexString(skyColor),
    sunColor: lerpRgb(a.sunHex, b.sunHex, blend),
    sunIntensity: lerp(a.sunIntensity, b.sunIntensity, blend),
    sunPosition: [
      lerp(a.sunPosition[0], b.sunPosition[0], blend),
      lerp(a.sunPosition[1], b.sunPosition[1], blend),
      lerp(a.sunPosition[2], b.sunPosition[2], blend),
    ],
    hemiSkyColor: lerpRgb(a.hemiSkyHex, b.hemiSkyHex, blend),
    hemiGroundColor: lerpRgb(a.hemiGroundHex, b.hemiGroundHex, blend),
    hemiIntensity: lerp(a.hemiIntensity, b.hemiIntensity, blend),
    bounceColor: lerpRgb(a.bounceHex, b.bounceHex, blend),
    bounceIntensity: lerp(a.bounceIntensity, b.bounceIntensity, blend),
    shadowRadius: lerp(a.shadowRadius, b.shadowRadius, blend),
    shadowIntensity: lerp(a.shadowIntensity, b.shadowIntensity, blend),
    contactShadowOpacity: lerp(a.contactShadowOpacity, b.contactShadowOpacity, blend),
    envIntensity: lerp(a.envIntensity, b.envIntensity, blend),
    exposure: lerp(a.exposure, b.exposure, blend),
    lanternPower: lerp(a.lanternPower, b.lanternPower, blend),
    lanternEmissive: lerp(a.lanternEmissive, b.lanternEmissive, blend),
    lanternCityWindowEmissive: lerp(
      a.lanternCityWindowEmissive,
      b.lanternCityWindowEmissive,
      blend,
    ),
    villageWindowEmissive: lerp(a.villageWindowEmissive, b.villageWindowEmissive, blend),
    lanternPoolOpacity: lerp(a.lanternPoolOpacity, b.lanternPoolOpacity, blend),
    lanternPointMultiplier: lerp(a.lanternPointMultiplier, b.lanternPointMultiplier, blend),
    lanternPointDistanceScale: lerp(
      a.lanternPointDistanceScale,
      b.lanternPointDistanceScale,
      blend,
    ),
    plazaPointMultiplier: lerp(a.plazaPointMultiplier, b.plazaPointMultiplier, blend),
    lanternHex: DAY_NIGHT_CONFIG.lanternHex,
  };
}
