export interface CloudSpec {
  id: string;
  initialX: number;
  y: number;
  z: number;
  /** Total cloud width in world units (strictly 20..30) */
  width: number;
  depth: number;
  height: number;
  /** Horizontal drift speed in world units per second */
  speed: number;
  seed: number;
}

export const DEG_TO_RAD = Math.PI / 180;

export const AMBIENT_CONFIG = {
  maxAnimatedTrees: 10,
  treeSwayMaxDeg: 2.0,
  treeSwayMaxRad: 2.0 * DEG_TO_RAD,
  maxAnimatedFlowers: 20,
  flowerSwayMaxDeg: 1.0,
  flowerSwayMaxRad: 1.0 * DEG_TO_RAD,
  lanternFlickerMin: 0.9,
  lanternFlickerMax: 1.1,
  lanternFlickerPeriodSec: 3.0,
  cloudCount: 5,
  cloudMinWidth: 20,
  cloudMaxWidth: 30,
  cloudWrapMinX: -195,
  cloudWrapMaxX: 155,
} as const;

/**
 * 5 soft stylized clouds (20–30 units wide) gliding slowly high above the world
 * without obstructing buildings, landmarks, or the default isometric camera.
 */
export const CLOUD_SPECS: readonly CloudSpec[] = [
  {
    id: 'cloud-1',
    initialX: -125,
    y: 34,
    z: -128,
    width: 26,
    depth: 13.5,
    height: 5.4,
    speed: 1.25,
    seed: 101,
  },
  {
    id: 'cloud-2',
    initialX: -52,
    y: 36,
    z: -74,
    width: 29,
    depth: 14.5,
    height: 6.0,
    speed: 1.05,
    seed: 202,
  },
  {
    id: 'cloud-3',
    initialX: 38,
    y: 38,
    z: -24,
    width: 24,
    depth: 12.2,
    height: 5.0,
    speed: 1.4,
    seed: 303,
  },
  {
    id: 'cloud-4',
    initialX: -102,
    y: 35,
    z: 28,
    width: 22,
    depth: 11.4,
    height: 4.8,
    speed: 1.55,
    seed: 404,
  },
  {
    id: 'cloud-5',
    initialX: 22,
    y: 33,
    z: 76,
    width: 27,
    depth: 13.8,
    height: 5.6,
    speed: 1.18,
    seed: 505,
  },
] as const;

/**
 * Gentle tree-leaf crown oscillation bounded strictly to <= 2° total tilt.
 */
export function sampleTreeLeafSway(
  elapsedSeconds: number,
  phase: number,
  speed = 1.15,
): { rotX: number; rotZ: number } {
  const maxRad = AMBIENT_CONFIG.treeSwayMaxRad;
  // Orthogonal components scaled by 0.85 and 0.52 (hypot = 0.996 <= 1.0) so total tilt <= 2.0°
  const rotZ = Math.sin(elapsedSeconds * speed + phase) * maxRad * 0.85;
  const rotX = Math.cos(elapsedSeconds * speed * 0.78 + phase * 1.3) * maxRad * 0.52;
  return { rotX, rotZ };
}

/**
 * Subtle flower undulation bounded strictly to <= 1° total tilt.
 */
export function sampleFlowerSway(
  elapsedSeconds: number,
  phase: number,
  speed = 1.65,
): { rotX: number; rotZ: number } {
  const maxRad = AMBIENT_CONFIG.flowerSwayMaxRad;
  const rotZ = Math.sin(elapsedSeconds * speed + phase) * maxRad * 0.85;
  const rotX = Math.cos(elapsedSeconds * speed * 0.82 + phase * 1.1) * maxRad * 0.52;
  return { rotX, rotZ };
}

/**
 * Smooth candlelit lantern intensity flicker strictly in [0.9, 1.1] over a 3.0-second period.
 */
export function sampleLanternFlicker(elapsedSeconds: number, phaseOffset = 0): number {
  const omega = (Math.PI * 2) / AMBIENT_CONFIG.lanternFlickerPeriodSec;
  const mid = (AMBIENT_CONFIG.lanternFlickerMin + AMBIENT_CONFIG.lanternFlickerMax) * 0.5;
  const amp = (AMBIENT_CONFIG.lanternFlickerMax - AMBIENT_CONFIG.lanternFlickerMin) * 0.5;
  return mid + amp * Math.sin(elapsedSeconds * omega + phaseOffset);
}

/**
 * Slow continuous horizontal cloud position wrapping smoothly across the far horizon bounds.
 */
export function sampleCloudX(spec: CloudSpec, elapsedSeconds: number): number {
  const minX = AMBIENT_CONFIG.cloudWrapMinX;
  const span = AMBIENT_CONFIG.cloudWrapMaxX - minX;
  const raw = spec.initialX - minX + elapsedSeconds * spec.speed;
  const wrapped = ((raw % span) + span) % span;
  return minX + wrapped;
}

/**
 * Lightweight continuous water-flow parameters for stream UV scrolling,
 * pond drift, and fountain surface swirl (zero heavy particles).
 */
export function sampleWaterFlow(elapsedSeconds: number): {
  streamOffsetU: number;
  pondOffsetU: number;
  pondOffsetV: number;
  fountainSwirlRad: number;
} {
  return {
    streamOffsetU: (elapsedSeconds * 0.18) % 1,
    pondOffsetU: (elapsedSeconds * 0.045) % 1,
    pondOffsetV: Math.sin(elapsedSeconds * 0.45) * 0.06,
    fountainSwirlRad: elapsedSeconds * 0.24,
  };
}
