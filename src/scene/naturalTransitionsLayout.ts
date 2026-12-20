import {
  ORGANIC_DISTRICT_LIST,
  ORGANIC_ROADS,
  type OrganicDistrictId,
  type SampledRoadPoint,
} from './organicWorldLayout';
import type { OverlapIssue } from './layout';

export type NaturalPathKind = 'main-axis' | 'secondary' | 'shortcut' | 'cul-de-sac';

export type NaturalPathSurface =
  | 'cobble'
  | 'dirt-trail'
  | 'forest-moss'
  | 'snow-stone'
  | 'garden-gravel';

export interface NaturalTransitionPathSpec {
  id: string;
  name: string;
  kind: NaturalPathKind;
  surface: NaturalPathSurface;
  width: number;
  controlPoints: ReadonlyArray<readonly [number, number]>;
}

export interface CrossroadNodeSpec {
  id: string;
  name: string;
  x: number;
  z: number;
  radius: number;
  hasLantern: boolean;
  hasSignpost: boolean;
  hasBench: boolean;
}

export interface CulDeSacNookSpec {
  id: string;
  name: string;
  x: number;
  z: number;
  radius: number;
  theme: 'meadow' | 'forest' | 'snow';
}

export interface RiverBridgeSpec {
  id: string;
  name: string;
  x: number;
  z: number;
  /** Direction angle (radians around Y) along which travelers cross the bridge */
  rotationY: number;
  length: number;
  width: number;
  style: 'stone-arch' | 'timber-arch' | 'garden-stone';
}

export interface CliffStairSpec {
  id: string;
  name: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  /** Facing angle (radians around Y) for the stone stairs descending from the cliff ridge */
  rotationY: number;
  theme: 'sandstone' | 'alpine-snow';
  /** Number of rocky crag buttresses flanking the staircase */
  cragCount: number;
}

export interface BiomePatchSpec {
  id: string;
  biome: 'forest' | 'snow' | 'hills' | 'riverbank';
  x: number;
  z: number;
  radiusX: number;
  radiusZ: number;
  rotationY: number;
}

export interface ValleyHillSpec {
  id: string;
  x: number;
  z: number;
  radiusX: number;
  height: number;
  radiusZ: number;
  rotationY: number;
  tone: 'meadow' | 'forest' | 'snow';
}

export interface TransitionArchwaySpec {
  id: string;
  name: string;
  x: number;
  z: number;
  rotationY: number;
  spanWidth: number;
  theme: 'lantern' | 'artisan' | 'garden' | 'forest' | 'snow';
}

export interface TransitionWaypointHutSpec {
  id: string;
  name: string;
  x: number;
  z: number;
  rotationY: number;
  theme: 'lantern' | 'artisan' | 'forest' | 'snow';
}

export type BiomeMoodId =
  | 'place-centrale'
  | 'artisan'
  | 'garden'
  | 'lanterns'
  | 'adventure'
  | 'forest'
  | 'snow'
  | 'river'
  | 'hills';

export interface BiomeAtmosphereSample {
  dominantBiome: BiomeMoodId;
  /** Multiplicative RGB tint applied softly to sky & horizon fog */
  skyTint: { r: number; g: number; b: number };
  /** Multiplicative RGB tint applied softly to directional sun light */
  sunTint: { r: number; g: number; b: number };
  /** Multiplicative RGB tint applied softly to hemisphere sky/ground bounce */
  hemiGroundTint: { r: number; g: number; b: number };
  /** Subtle exposure / sun intensity multiplier (0.88..1.08) */
  sunMultiplier: number;
  /** Fog start distance multiplier (0.85..1.08) — forest mist is closer, snow/garden clearer */
  fogNearMultiplier: number;
  /** Extra warm glow multiplier for lanterns near Cité des Lanternes / Forest */
  lanternBoost: number;
  /** Normalized snow presence [0..1] for progressive winter crispness */
  snowFactor: number;
  /** Normalized forest canopy shade [0..1] */
  forestFactor: number;
}

// ============================================================================
// 1. CONTINUOUS FLOWING RIVER CROSSING THE ENTIRE WORLD (NW -> SE)
// ============================================================================
export const WORLD_RIVER_WIDTH = 15.5;

/**
 * Smooth meandering river ("La Rivière Claire") flowing completely across the valley
 * from the far NW mountains to the far SE meadows without intersecting any of the 5 districts.
 */
export const RIVER_CONTROL_POINTS: ReadonlyArray<readonly [number, number]> = [
  [-450, -168],
  [-335, -138],
  [-235, -104],
  [-170, -48],
  [-136, 22],
  [-128, 94],
  [-86, 144],
  [26, 152],
  [124, 124],
  [218, 108],
  [365, 144],
];

/**
 * 4 grand arched bridges spanning La Rivière Claire aligned cleanly with every crossing road.
 */
export const RIVER_BRIDGES: readonly RiverBridgeSpec[] = [
  {
    id: 'bridge-lanternes',
    name: 'Pont des Lanternes',
    x: -135.5,
    z: 24.5,
    rotationY: -0.78,
    length: 24.5,
    width: 7.4,
    style: 'stone-arch',
  },
  {
    id: 'bridge-saules',
    name: 'Pont des Saules',
    x: -94.0,
    z: 138.0,
    rotationY: 1.32,
    length: 23.0,
    width: 5.2,
    style: 'timber-arch',
  },
  {
    id: 'bridge-jardin',
    name: 'Pont du Jardin',
    x: 34.0,
    z: 151.0,
    rotationY: 0.92,
    length: 24.0,
    width: 6.4,
    style: 'garden-stone',
  },
  {
    id: 'bridge-vergers',
    name: 'Pont des Vergers',
    x: 120.5,
    z: 124.5,
    rotationY: -0.08,
    length: 23.0,
    width: 5.4,
    style: 'timber-arch',
  },
];

// ============================================================================
// 2. ORGANIC TRANSITION ROAD NETWORK: MAIN AXIS, SECONDARY PATHS,
//    CROSSROADS, SHORTCUTS & CUL-DE-SACS
// ============================================================================
export const TRANSITION_CROSSROADS: readonly CrossroadNodeSpec[] = [
  {
    id: 'crossroad-ponts',
    name: 'Carrefour des Ponts',
    x: 122,
    z: 22,
    radius: 7.4,
    hasLantern: true,
    hasSignpost: true,
    hasBench: true,
  },
  {
    id: 'crossroad-riviere',
    name: 'Carrefour de la Rivière',
    x: -115,
    z: 7,
    radius: 7.4,
    hasLantern: true,
    hasSignpost: true,
    hasBench: true,
  },
  {
    id: 'crossroad-pins',
    name: 'Carrefour des Pins',
    x: -44,
    z: -172,
    radius: 7.6,
    hasLantern: true,
    hasSignpost: true,
    hasBench: true,
  },
  {
    id: 'crossroad-jardins',
    name: 'Carrefour des Jardins',
    x: 96,
    z: 168,
    radius: 7.0,
    hasLantern: true,
    hasSignpost: true,
    hasBench: true,
  },
];

export const TRANSITION_CUL_DE_SACS: readonly CulDeSacNookSpec[] = [
  {
    id: 'culdesac-belvedere',
    name: 'Impasse du Belvédère',
    x: -24,
    z: 178,
    radius: 6.8,
    theme: 'meadow',
  },
  {
    id: 'culdesac-source-neige',
    name: 'Impasse de la Source Enneigée',
    x: 122,
    z: -244,
    radius: 6.8,
    theme: 'snow',
  },
  {
    id: 'culdesac-mousses',
    name: 'Impasse des Mousses',
    x: -146,
    z: -102,
    radius: 6.5,
    theme: 'forest',
  },
];

export const NATURAL_TRANSITION_PATHS: readonly NaturalTransitionPathSpec[] = [
  // Grand Axe Principal continuation linking the eastern & northern spine smoothly
  {
    id: 'path-grand-axe-nord',
    name: 'Grand Axe de la Vallée',
    kind: 'main-axis',
    surface: 'cobble',
    width: 6.4,
    controlPoints: [
      [122, 22],
      [122, -26],
      [114, -78],
      [78, -124],
      [20, -152],
      [-44, -172],
    ],
  },
  // Secondary scenic riverbank path meandering beside La Rivière Claire
  {
    id: 'path-berges',
    name: 'Sentier des Berges',
    kind: 'secondary',
    surface: 'dirt-trail',
    width: 3.6,
    controlPoints: [
      [-115, 7],
      [-112, 62],
      [-104, 114],
      [-64, 128],
      [14, 130],
      [96, 168],
    ],
  },
  // Secondary mossy woodland trail winding through the Forest toward Lanterns
  {
    id: 'path-sous-bois',
    name: 'Chemin des Sous-Bois',
    kind: 'secondary',
    surface: 'forest-moss',
    width: 3.8,
    controlPoints: [
      [-44, -172],
      [-98, -158],
      [-146, -138],
      [-208, -112],
      [-248, -74],
      [-264, -38.5],
    ],
  },
  // Secondary alpine snow path crossing the Snowy Zone toward Artisans' north approach
  {
    id: 'path-neiges',
    name: 'Sentier du Col Enneigé',
    kind: 'secondary',
    surface: 'snow-stone',
    width: 4.0,
    controlPoints: [
      [-44, -172],
      [18, -196],
      [76, -212],
      [128, -196],
      [168, -166],
      [194, -143.5],
    ],
  },
  // Shortcut 1: Direct bridge shortcut from Cité des Lanternes to Jardin des Rencontres
  {
    id: 'shortcut-lanternes-jardin',
    name: 'Raccourci des Saules',
    kind: 'shortcut',
    surface: 'garden-gravel',
    width: 3.8,
    controlPoints: [
      [-191.5, 148],
      [-146, 146],
      [-94, 138],
      [-42, 162],
      [14, 206],
      [57.5, 232],
    ],
  },
  // Shortcut 2: Cliff-staircase shortcut linking Grand Axe & Falaise des Artisans flush into Artisans
  {
    id: 'shortcut-falaise-artisans',
    name: 'Raccourci de la Falaise',
    kind: 'shortcut',
    surface: 'cobble',
    width: 4.2,
    controlPoints: [
      [114, -78],
      [114, -108],
      [134, -112],
      [148, -102],
      [156.5, -86],
    ],
  },
  // Shortcut 3: Forest shortcut connecting Cité des Lanternes north straight to Terres d'Aventure SW
  {
    id: 'shortcut-foret-aventure',
    name: 'Raccourci de la Clairière',
    kind: 'shortcut',
    surface: 'forest-moss',
    width: 3.6,
    controlPoints: [
      [-264, -38.5],
      [-272, -104],
      [-266, -172],
      [-236, -222],
      [-208, -249.5],
    ],
  },
  // Cul-de-sac 1: Belvédère meadow overlook south of the river
  {
    id: 'culdesac-path-belvedere',
    name: 'Impasse du Belvédère',
    kind: 'cul-de-sac',
    surface: 'garden-gravel',
    width: 3.2,
    controlPoints: [
      [14, 130],
      [-6, 152],
      [-24, 178],
    ],
  },
  // Cul-de-sac 2: Snowy pine spring sanctuary
  {
    id: 'culdesac-path-neige',
    name: 'Impasse de la Source Enneigée',
    kind: 'cul-de-sac',
    surface: 'snow-stone',
    width: 3.2,
    controlPoints: [
      [76, -212],
      [100, -230],
      [122, -244],
    ],
  },
  // Cul-de-sac 3: Mossy woodland shrine overlooking the river
  {
    id: 'culdesac-path-mousses',
    name: 'Impasse des Mousses',
    kind: 'cul-de-sac',
    surface: 'forest-moss',
    width: 3.0,
    controlPoints: [
      [-146, -138],
      [-146, -118],
      [-146, -102],
    ],
  },
];

// ============================================================================
// 3. CLIFFS WITH STONE STAIRCASES (Falaise avec escaliers)
// ============================================================================
export const TRANSITION_CLIFF_STAIRS: readonly CliffStairSpec[] = [
  {
    id: 'cliff-artisans',
    name: 'Falaise des Artisans',
    x: 114,
    z: -124,
    width: 26,
    depth: 14,
    height: 8.5,
    rotationY: 0, // Stairs descend southward toward Raccourci de la Falaise
    theme: 'sandstone',
    cragCount: 5,
  },
  {
    id: 'cliff-col-neige',
    name: 'Falaise du Col Enneigé',
    x: 68,
    z: -238,
    width: 30,
    depth: 16,
    height: 11.0,
    rotationY: 0.22, // Stairs descend toward Sentier du Col Enneigé
    theme: 'alpine-snow',
    cragCount: 6,
  },
];

// ============================================================================
// 4. NATURAL BIOME GROUND PATCHES (Forest, Snow, Hills, Riverbank)
// ============================================================================
export const BIOME_GROUND_PATCHES: readonly BiomePatchSpec[] = [
  // Dense Forest floor pads (NW corridor between Place Centrale, Lanterns & Adventure)
  { id: 'patch-forest-1', biome: 'forest', x: -102, z: -168, radiusX: 56, radiusZ: 46, rotationY: 0.2 },
  { id: 'patch-forest-2', biome: 'forest', x: -192, z: -154, radiusX: 62, radiusZ: 52, rotationY: -0.3 },
  { id: 'patch-forest-3', biome: 'forest', x: -242, z: -188, radiusX: 48, radiusZ: 44, rotationY: 0.45 },
  { id: 'patch-forest-4', biome: 'forest', x: -148, z: -110, radiusX: 42, radiusZ: 34, rotationY: -0.15 },
  // Snowy mountain glade pads (NE corridor between Adventure & Artisans)
  { id: 'patch-snow-1', biome: 'snow', x: 78, z: -206, radiusX: 56, radiusZ: 44, rotationY: -0.2 },
  { id: 'patch-snow-2', biome: 'snow', x: 142, z: -214, radiusX: 58, radiusZ: 48, rotationY: 0.3 },
  { id: 'patch-snow-3', biome: 'snow', x: 196, z: -196, radiusX: 52, radiusZ: 42, rotationY: -0.1 },
  { id: 'patch-snow-4', biome: 'snow', x: 42, z: -178, radiusX: 38, radiusZ: 30, rotationY: 0.15 },
];

// ============================================================================
// 5. MID-VALLEY ROLLING HILLS (Framing corridors without blocking sightlines!)
// ============================================================================
export const VALLEY_TRANSITION_HILLS: readonly ValleyHillSpec[] = [
  // Meadow rolling hills framing the South & East corridors (strictly outside districts & roads)
  { id: 'hill-meadow-se-1', x: 242, z: 162, radiusX: 36, height: 10.5, radiusZ: 28, rotationY: 0.4, tone: 'meadow' },
  { id: 'hill-meadow-se-2', x: 214, z: 238, radiusX: 30, height: 8.5, radiusZ: 24, rotationY: -0.3, tone: 'meadow' },
  { id: 'hill-meadow-sw-1', x: -132, z: 218, radiusX: 34, height: 9.8, radiusZ: 26, rotationY: 0.25, tone: 'meadow' },
  { id: 'hill-meadow-sw-2', x: -18, z: 242, radiusX: 32, height: 9.2, radiusZ: 25, rotationY: -0.5, tone: 'meadow' },
  { id: 'hill-meadow-e-1', x: 186, z: 68, radiusX: 24, height: 6.8, radiusZ: 20, rotationY: 0.6, tone: 'meadow' },
  // Forested hills flanking the NW wilderness
  { id: 'hill-forest-nw-1', x: -340, z: -198, radiusX: 44, height: 14.0, radiusZ: 34, rotationY: 0.2, tone: 'forest' },
  { id: 'hill-forest-nw-2', x: -332, z: -86, radiusX: 32, height: 10.2, radiusZ: 26, rotationY: -0.4, tone: 'forest' },
  // Snow-draped alpine foothills framing the NE snowy pass
  { id: 'hill-snow-ne-1', x: 104, z: -292, radiusX: 46, height: 16.5, radiusZ: 36, rotationY: 0.35, tone: 'snow' },
  { id: 'hill-snow-ne-2', x: 208, z: -268, radiusX: 42, height: 15.0, radiusZ: 34, rotationY: -0.25, tone: 'snow' },
  { id: 'hill-snow-ne-3', x: 278, z: -198, radiusX: 38, height: 13.0, radiusZ: 30, rotationY: 0.5, tone: 'snow' },
];

// ============================================================================
// 6. ARCHITECTURAL TRANSITION LANDMARKS (Gateways & Wayside Huts heralding each district)
// ============================================================================
export const TRANSITION_ARCHWAYS: readonly TransitionArchwaySpec[] = [
  {
    id: 'arch-to-lanterns',
    name: 'Arche des Lanternes',
    x: -172,
    z: 74,
    rotationY: -0.82,
    spanWidth: 8.6,
    theme: 'lantern',
  },
  {
    id: 'arch-to-artisans',
    name: 'Portique des Artisans',
    x: 138,
    z: -38,
    rotationY: 0.68,
    spanWidth: 7.4,
    theme: 'artisan',
  },
  {
    id: 'arch-to-garden',
    name: 'Pergola du Jardin',
    x: 112,
    z: 184,
    rotationY: -0.28,
    spanWidth: 7.4,
    theme: 'garden',
  },
  {
    id: 'arch-to-adventure',
    name: 'Arche des Anciens',
    x: -94,
    z: -218,
    rotationY: 0.62,
    spanWidth: 8.8,
    theme: 'forest',
  },
  {
    id: 'arch-to-snow',
    name: 'Portique du Col Enneigé',
    x: 24,
    z: -198,
    rotationY: 1.32,
    spanWidth: 6.8,
    theme: 'snow',
  },
];

export const TRANSITION_WAYPOINT_HUTS: readonly TransitionWaypointHutSpec[] = [
  {
    id: 'hut-lantern-keeper',
    name: 'Halte du Veilleur',
    x: -162,
    z: 52,
    rotationY: 0.7,
    theme: 'lantern',
  },
  {
    id: 'hut-artisan-toll',
    name: 'Relais des Tailleurs',
    x: 138,
    z: -10,
    rotationY: -1.1,
    theme: 'artisan',
  },
  {
    id: 'hut-forest-ranger',
    name: 'Cabane du Garde-Bois',
    x: -112,
    z: -182,
    rotationY: 0.5,
    theme: 'forest',
  },
  {
    id: 'hut-snow-refuge',
    name: 'Refuge du Col Enneigé',
    x: 116,
    z: -178,
    rotationY: -0.65,
    theme: 'snow',
  },
];

// ============================================================================
// 7. PURE GEOMETRY SAMPLING & SPATIAL BIOME ATMOSPHERE BLENDING
// ============================================================================
function catmullRom2D(
  p0: readonly [number, number],
  p1: readonly [number, number],
  p2: readonly [number, number],
  p3: readonly [number, number],
  t: number,
): [number, number] {
  const t2 = t * t;
  const t3 = t2 * t;
  const x =
    0.5 *
    (2 * p1[0] +
      (-p0[0] + p2[0]) * t +
      (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
      (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
  const z =
    0.5 *
    (2 * p1[1] +
      (-p0[1] + p2[1]) * t +
      (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
      (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
  return [x, z];
}

export function sampleSmoothPolyline(
  pts: ReadonlyArray<readonly [number, number]>,
  subdivisionsPerSpan = 8,
): SampledRoadPoint[] {
  if (pts.length < 2) return [];
  const raw: Array<[number, number]> = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const steps = Math.max(2, subdivisionsPerSpan);
    for (let s = 0; s < steps; s++) {
      if (i > 0 && s === 0) continue;
      raw.push(catmullRom2D(p0, p1, p2, p3, s / steps));
    }
  }
  const last = pts[pts.length - 1];
  raw.push([last[0], last[1]]);

  const result: SampledRoadPoint[] = [];
  for (let i = 0; i < raw.length; i++) {
    const prev = raw[Math.max(0, i - 1)];
    const next = raw[Math.min(raw.length - 1, i + 1)];
    const dx = next[0] - prev[0];
    const dz = next[1] - prev[1];
    const len = Math.hypot(dx, dz) || 1;
    result.push({
      x: raw[i][0],
      z: raw[i][1],
      dirX: dx / len,
      dirZ: dz / len,
    });
  }
  return result;
}

export function isPointInsideAnyExpandedDistrict(x: number, z: number, margin = 0): boolean {
  for (const d of ORGANIC_DISTRICT_LIST) {
    const b = d.worldBounds;
    if (
      x >= b.minX - margin &&
      x <= b.maxX + margin &&
      z >= b.minZ - margin &&
      z <= b.maxZ + margin
    ) {
      return true;
    }
  }
  return false;
}

function pointToSegmentDist(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const abx = bx - ax;
  const abz = bz - az;
  const lenSq = abx * abx + abz * abz;
  if (lenSq < 1e-6) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / lenSq));
  return Math.hypot(px - (ax + abx * t), pz - (az + abz * t));
}

export function distanceToPolyline(
  x: number,
  z: number,
  pts: ReadonlyArray<readonly [number, number]>,
): number {
  let best = Number.POSITIVE_INFINITY;
  for (let i = 1; i < pts.length; i++) {
    const d = pointToSegmentDist(x, z, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]);
    if (d < best) best = d;
  }
  return best;
}

export function distanceToAnyRoadOrRiver(x: number, z: number): number {
  let best = distanceToPolyline(x, z, RIVER_CONTROL_POINTS) - WORLD_RIVER_WIDTH * 0.5;
  for (const r of ORGANIC_ROADS) {
    const d = distanceToPolyline(x, z, r.controlPoints) - r.width * 0.5;
    if (d < best) best = d;
  }
  for (const p of NATURAL_TRANSITION_PATHS) {
    const d = distanceToPolyline(x, z, p.controlPoints) - p.width * 0.5;
    if (d < best) best = d;
  }
  return best;
}

interface BiomeAnchor {
  id: BiomeMoodId;
  x: number;
  z: number;
  sigma: number;
  weight: number;
  skyTint: readonly [number, number, number];
  sunTint: readonly [number, number, number];
  hemiGroundTint: readonly [number, number, number];
  sunMultiplier: number;
  fogNearMultiplier: number;
  lanternBoost: number;
  snowFactor: number;
  forestFactor: number;
}

const BIOME_ANCHORS: readonly BiomeAnchor[] = [
  {
    id: 'place-centrale',
    x: 0,
    z: 0,
    sigma: 120,
    weight: 1.0,
    skyTint: [1.0, 1.0, 1.0],
    sunTint: [1.0, 1.0, 1.0],
    hemiGroundTint: [1.0, 1.0, 1.0],
    sunMultiplier: 1.0,
    fogNearMultiplier: 1.0,
    lanternBoost: 1.0,
    snowFactor: 0,
    forestFactor: 0,
  },
  {
    id: 'artisan',
    x: 233,
    z: -58,
    sigma: 118,
    weight: 1.0,
    skyTint: [1.02, 0.99, 0.95],
    sunTint: [1.04, 0.98, 0.91],
    hemiGroundTint: [1.05, 0.98, 0.9],
    sunMultiplier: 1.03,
    fogNearMultiplier: 1.02,
    lanternBoost: 1.05,
    snowFactor: 0,
    forestFactor: 0,
  },
  {
    id: 'garden',
    x: 118,
    z: 258,
    sigma: 122,
    weight: 1.0,
    skyTint: [1.01, 1.03, 1.04],
    sunTint: [1.02, 1.02, 0.98],
    hemiGroundTint: [0.98, 1.06, 0.96],
    sunMultiplier: 1.04,
    fogNearMultiplier: 1.06,
    lanternBoost: 0.96,
    snowFactor: 0,
    forestFactor: 0,
  },
  {
    id: 'lanterns',
    x: -337,
    z: 92,
    sigma: 155,
    weight: 1.15,
    skyTint: [0.98, 0.94, 0.97],
    sunTint: [1.06, 0.95, 0.85],
    hemiGroundTint: [1.04, 0.94, 0.92],
    sunMultiplier: 0.94,
    fogNearMultiplier: 0.94,
    lanternBoost: 1.3,
    snowFactor: 0,
    forestFactor: 0.08,
  },
  {
    id: 'adventure',
    x: -114,
    z: -395,
    sigma: 155,
    weight: 1.05,
    skyTint: [0.94, 0.98, 0.99],
    sunTint: [0.96, 1.0, 0.97],
    hemiGroundTint: [0.88, 0.96, 0.88],
    sunMultiplier: 0.92,
    fogNearMultiplier: 0.89,
    lanternBoost: 1.12,
    snowFactor: 0.1,
    forestFactor: 0.72,
  },
  {
    id: 'forest',
    x: -158,
    z: -152,
    sigma: 108,
    weight: 1.35,
    skyTint: [0.92, 0.97, 0.96],
    sunTint: [0.93, 0.99, 0.92],
    hemiGroundTint: [0.84, 0.95, 0.82],
    sunMultiplier: 0.88,
    fogNearMultiplier: 0.84,
    lanternBoost: 1.18,
    snowFactor: 0,
    forestFactor: 1.0,
  },
  {
    id: 'snow',
    x: 118,
    z: -210,
    sigma: 110,
    weight: 1.45,
    skyTint: [1.05, 1.07, 1.1],
    sunTint: [0.97, 1.01, 1.07],
    hemiGroundTint: [1.14, 1.18, 1.22],
    sunMultiplier: 1.07,
    fogNearMultiplier: 0.92,
    lanternBoost: 1.08,
    snowFactor: 1.0,
    forestFactor: 0.12,
  },
  {
    id: 'river',
    x: -36,
    z: 142,
    sigma: 86,
    weight: 0.95,
    skyTint: [0.99, 1.02, 1.04],
    sunTint: [1.01, 1.01, 1.0],
    hemiGroundTint: [0.94, 1.03, 1.04],
    sunMultiplier: 1.01,
    fogNearMultiplier: 1.02,
    lanternBoost: 1.0,
    snowFactor: 0,
    forestFactor: 0.1,
  },
];

/**
 * Smoothly samples the progressive natural atmosphere at any world position (x, z)
 * using continuous Gaussian blending — guaranteeing zero abrupt lighting or fog pops.
 */
export function sampleZoneAtmosphere(x: number, z: number): BiomeAtmosphereSample {
  let totalW = 0;
  let bestW = -1;
  let dominantBiome: BiomeMoodId = 'place-centrale';

  let skyR = 0;
  let skyG = 0;
  let skyB = 0;
  let sunR = 0;
  let sunG = 0;
  let sunB = 0;
  let hemiR = 0;
  let hemiG = 0;
  let hemiB = 0;
  let sunMultiplier = 0;
  let fogNearMultiplier = 0;
  let lanternBoost = 0;
  let snowFactor = 0;
  let forestFactor = 0;

  for (let i = 0; i < BIOME_ANCHORS.length; i++) {
    const a = BIOME_ANCHORS[i];
    const dx = x - a.x;
    const dz = z - a.z;
    const d2 = dx * dx + dz * dz;
    const w = a.weight * Math.exp(-d2 / (2 * a.sigma * a.sigma)) + 1e-4;
    if (w > bestW) {
      bestW = w;
      dominantBiome = a.id;
    }
    totalW += w;
    skyR += a.skyTint[0] * w;
    skyG += a.skyTint[1] * w;
    skyB += a.skyTint[2] * w;
    sunR += a.sunTint[0] * w;
    sunG += a.sunTint[1] * w;
    sunB += a.sunTint[2] * w;
    hemiR += a.hemiGroundTint[0] * w;
    hemiG += a.hemiGroundTint[1] * w;
    hemiB += a.hemiGroundTint[2] * w;
    sunMultiplier += a.sunMultiplier * w;
    fogNearMultiplier += a.fogNearMultiplier * w;
    lanternBoost += a.lanternBoost * w;
    snowFactor += a.snowFactor * w;
    forestFactor += a.forestFactor * w;
  }

  const inv = 1 / totalW;
  return {
    dominantBiome,
    skyTint: { r: skyR * inv, g: skyG * inv, b: skyB * inv },
    sunTint: { r: sunR * inv, g: sunG * inv, b: sunB * inv },
    hemiGroundTint: { r: hemiR * inv, g: hemiG * inv, b: hemiB * inv },
    sunMultiplier: sunMultiplier * inv,
    fogNearMultiplier: fogNearMultiplier * inv,
    lanternBoost: lanternBoost * inv,
    snowFactor: snowFactor * inv,
    forestFactor: forestFactor * inv,
  };
}

/**
 * Validates that every natural transition element (river, bridges, cliff staircases,
 * crossroads, cul-de-sacs, mid-valley hills, archways & waypoint huts) sits cleanly
 * outside all 5 existing 2.5x districts with zero architectural overlaps.
 */
export function validateNaturalTransitionsLayout(): OverlapIssue[] {
  const issues: OverlapIssue[] = [];

  // 1. River centerline must stay cleanly outside all 5 existing 2.5x districts
  const sampledRiver = sampleSmoothPolyline(RIVER_CONTROL_POINTS, 10);
  for (let i = 0; i < sampledRiver.length; i++) {
    const pt = sampledRiver[i];
    if (isPointInsideAnyExpandedDistrict(pt.x, pt.z, WORLD_RIVER_WIDTH * 0.4)) {
      issues.push({
        a: `river-pt-${i}`,
        b: 'district-bounds',
        reason: `River overlaps a district at (${pt.x.toFixed(1)}, ${pt.z.toFixed(1)})`,
      });
      break;
    }
  }

  // 2. Every river bridge must sit directly on the river centerline & outside districts
  for (const br of RIVER_BRIDGES) {
    const riverDist = distanceToPolyline(br.x, br.z, RIVER_CONTROL_POINTS);
    if (riverDist > 12.0) {
      issues.push({
        a: br.id,
        b: 'river',
        reason: `Bridge ${br.id} is ${riverDist.toFixed(1)}u away from river centerline`,
      });
    }
    if (isPointInsideAnyExpandedDistrict(br.x, br.z, 2.0)) {
      issues.push({
        a: br.id,
        b: 'district-bounds',
        reason: `Bridge ${br.id} intrudes into a district`,
      });
    }
  }

  // 3. Crossroads & cul-de-sacs must sit outside all 5 districts
  for (const cr of TRANSITION_CROSSROADS) {
    if (isPointInsideAnyExpandedDistrict(cr.x, cr.z, cr.radius * 0.6)) {
      issues.push({
        a: cr.id,
        b: 'district-bounds',
        reason: `Crossroad ${cr.id} overlaps a district`,
      });
    }
  }
  for (const cds of TRANSITION_CUL_DE_SACS) {
    if (isPointInsideAnyExpandedDistrict(cds.x, cds.z, cds.radius)) {
      issues.push({
        a: cds.id,
        b: 'district-bounds',
        reason: `Cul-de-sac ${cds.id} overlaps a district`,
      });
    }
  }

  // 4. Cliffs with stone staircases must sit outside all 5 districts
  for (const cl of TRANSITION_CLIFF_STAIRS) {
    if (isPointInsideAnyExpandedDistrict(cl.x, cl.z, Math.max(cl.width, cl.depth) * 0.45)) {
      issues.push({
        a: cl.id,
        b: 'district-bounds',
        reason: `Cliff ${cl.id} overlaps a district`,
      });
    }
  }

  // 5. Mid-valley hills must stay outside all 5 districts so no house is buried
  for (const h of VALLEY_TRANSITION_HILLS) {
    const margin = Math.min(h.radiusX, h.radiusZ) * 0.72;
    if (isPointInsideAnyExpandedDistrict(h.x, h.z, margin)) {
      issues.push({
        a: h.id,
        b: 'district-bounds',
        reason: `Valley hill ${h.id} overlaps a district`,
      });
    }
  }

  // 6. Archways & waypoint huts must stay cleanly outside all 5 districts
  for (const a of TRANSITION_ARCHWAYS) {
    if (isPointInsideAnyExpandedDistrict(a.x, a.z, 3.0)) {
      issues.push({
        a: a.id,
        b: 'district-bounds',
        reason: `Archway ${a.id} overlaps a district`,
      });
    }
  }
  for (const hut of TRANSITION_WAYPOINT_HUTS) {
    if (isPointInsideAnyExpandedDistrict(hut.x, hut.z, 5.0)) {
      issues.push({
        a: hut.id,
        b: 'district-bounds',
        reason: `Waypoint hut ${hut.id} overlaps a district`,
      });
    }
  }

  // 7. Verify all district IDs are reachable via either main roads, bridges, or shortcuts
  const linkedTargets = new Set<OrganicDistrictId>(['place-centrale']);
  for (const r of ORGANIC_ROADS) linkedTargets.add(r.targetDistrictId);
  if (linkedTargets.size < 5) {
    issues.push({
      a: 'network',
      b: 'districts',
      reason: 'Not all 5 districts are connected by continuous roads',
    });
  }

  return issues;
}
