import {
  WORLD_CONFIG,
  getFootprintRect,
  rectsOverlap,
  circleOverlapsRect,
  type FootprintRect,
  type OverlapIssue,
  type RoofTone,
} from './layout';
import { rectEdgeDistance } from './artisanLayout';

export interface LanternBuildingSpec {
  id: string;
  name: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  roofTone: RoofTone;
  facing: 'south' | 'north' | 'east' | 'west';
}

export interface LanternPostSpec {
  id: string;
  x: number;
  z: number;
  height: number;
  radius: number;
}

export interface LanternFountainSpec {
  id: string;
  x: number;
  z: number;
  diameter: number;
  radius: number;
}

export interface LanternBenchSpec {
  id: string;
  x: number;
  z: number;
  length: number;
  depth: number;
  rotationY: number;
}

export interface LanternPotSpec {
  id: string;
  x: number;
  z: number;
  diameter: number;
  radius: number;
  flowerTone: 'rose' | 'cream' | 'lavender';
}

export interface LanternSignSpec {
  id: string;
  x: number;
  z: number;
  rotationY: number;
  radius: number;
}

export interface LanternTreeSpec {
  id: string;
  x: number;
  z: number;
  height: number;
  radius: number;
  seed: number;
}

export const LANTERN_CONFIG = {
  /** Grand 116 x 104 western Lantern City flush with Place Centrale (x = -156..-40, z = -52..52) */
  width: 116,
  depth: 104,
  minX: -WORLD_CONFIG.terrainHalf - 116, // -156
  maxX: -WORLD_CONFIG.terrainHalf, // -40
  centerX: -WORLD_CONFIG.terrainHalf - 58, // -98
  minZ: -52,
  maxZ: 52,
  /** Illuminated plaza strictly 36 x 36 units centered at (-98, 0) */
  plazaSize: 36,
  plazaCenterX: -98,
  plazaCenterZ: 0,
  /** 5 alleys strictly 8 units wide */
  alleyWidth: 8,
  /** 12 wooden lantern posts strictly 6 units tall */
  lanternCount: 12,
  lanternHeight: 6,
  /** 6 glowing windows across the 6 grand half-timbered facades */
  glowingWindowCount: 6,
  /** 2 decorative fountains strictly 8 units in diameter */
  fountainDiameter: 8,
  /** Plaza benches strictly 8 units long */
  benchLength: 8,
  benchDepth: 2,
  /** Sculpted flower pots strictly 3 units in diameter */
  potDiameter: 3,
  /** Minimum clear edge-to-edge gap between main buildings */
  minBuildingGap: 16,
  /** Three-quarter camera preset framing Cité des Lanternes and its direct link to Place Centrale */
  cameraPreset: {
    id: 'lanterns' as const,
    label: 'Lanternes',
    position: [-26, 86, 98] as [number, number, number],
    target: [-96, 2.0, -2] as [number, number, number],
  },
} as const;

/**
 * Illuminated cobbled plaza strictly 36 x 36 units at (-98, 0).
 */
export const LANTERN_PLAZA: FootprintRect = {
  id: 'lantern-plaza-36x36',
  minX: LANTERN_CONFIG.plazaCenterX - LANTERN_CONFIG.plazaSize * 0.5, // -116
  maxX: LANTERN_CONFIG.plazaCenterX + LANTERN_CONFIG.plazaSize * 0.5, // -80
  minZ: LANTERN_CONFIG.plazaCenterZ - LANTERN_CONFIG.plazaSize * 0.5, // -18
  maxZ: LANTERN_CONFIG.plazaCenterZ + LANTERN_CONFIG.plazaSize * 0.5, // +18
};

/**
 * Strictly 5 cobblestone alleys of 8 units wide forming the illuminated 36 x 36 plaza
 * and connecting flush to Place Centrale's western road at x = -40.
 */
export const LANTERN_ALLEYS: readonly FootprintRect[] = [
  // 1. East Grand Connector Alley (width 8): links Place Centrale (x = -40) directly into plaza east edge (-80)
  { id: 'lantern-alley-east', minX: -80, maxX: -40, minZ: -4, maxZ: 4 },
  // 2. West Alley (width 8): extends west from plaza edge (-116)
  { id: 'lantern-alley-west', minX: -150, maxX: -116, minZ: -4, maxZ: 4 },
  // 3. North Alley (width 8): extends north from plaza edge (-18)
  { id: 'lantern-alley-north', minX: -102, maxX: -94, minZ: -48, maxZ: -18 },
  // 4. South Alley (width 8): extends south from plaza edge (+18)
  { id: 'lantern-alley-south', minX: -102, maxX: -94, minZ: 18, maxZ: 48 },
  // 5. Eastern Lantern Cross-Alley (width 8): N-S illuminated passage intersecting the East Connector at x = -62
  { id: 'lantern-alley-cross', minX: -66, maxX: -58, minZ: -44, maxZ: 44 },
] as const;

/**
 * 6 grand medieval half-timbered buildings (#D9C8A8 stone + #7A5236 timber)
 * featuring lavender (#B8A6D9), dusty rose (#E8A0B4), and walnut brown (#7A5236) roofs,
 * each showcasing 1 prominent warm glowing window (6 glowing windows total).
 * Minimum pairwise edge-to-edge gap: 17.0 units (>= 16).
 */
export const LANTERN_BUILDINGS: readonly LanternBuildingSpec[] = [
  {
    id: 'lantern-bldg-nw',
    name: 'Maison des Veilleurs',
    x: -128,
    z: -32,
    width: 14,
    depth: 10,
    height: 7.4,
    roofTone: 'lavender',
    facing: 'south',
  },
  {
    id: 'lantern-bldg-ne',
    name: 'Auberge de la Flammèche',
    x: -78,
    z: -32,
    width: 14,
    depth: 10,
    height: 7.8,
    roofTone: 'rose',
    facing: 'south',
  },
  {
    id: 'lantern-bldg-sw',
    name: 'Atelier des Lampions',
    x: -128,
    z: 32,
    width: 14,
    depth: 10,
    height: 7.2,
    roofTone: 'brown',
    facing: 'north',
  },
  {
    id: 'lantern-bldg-se',
    name: 'Halle aux Bougies',
    x: -78,
    z: 32,
    width: 14,
    depth: 10,
    height: 7.6,
    roofTone: 'lavender',
    facing: 'north',
  },
  {
    id: 'lantern-bldg-gate-n',
    name: 'Pavillon de la Porte Nord',
    x: -48,
    z: -22,
    width: 12,
    depth: 10,
    height: 7.0,
    roofTone: 'rose',
    facing: 'south',
  },
  {
    id: 'lantern-bldg-gate-s',
    name: 'Pavillon de la Porte Sud',
    x: -48,
    z: 22,
    width: 12,
    depth: 10,
    height: 7.0,
    roofTone: 'brown',
    facing: 'north',
  },
] as const;

/**
 * 12 imposing wooden lantern posts (#7A5236, strictly 6 units tall) with warm golden light (#D9A441)
 * illuminating the 36 x 36 plaza and all 5 alleys.
 */
export const LANTERN_POSTS: readonly LanternPostSpec[] = [
  // 4 plaza corner lanterns inside the 36 x 36 plaza
  { id: 'lantern-post-1', x: -113.5, z: -15.5, height: 6, radius: 0.9 },
  { id: 'lantern-post-2', x: -82.5, z: -15.5, height: 6, radius: 0.9 },
  { id: 'lantern-post-3', x: -113.5, z: 15.5, height: 6, radius: 0.9 },
  { id: 'lantern-post-4', x: -82.5, z: 15.5, height: 6, radius: 0.9 },
  // 4 East Grand Connector & Cross-Alley lanterns welcoming visitors from Place Centrale
  { id: 'lantern-post-5', x: -46.0, z: -5.8, height: 6, radius: 0.9 },
  { id: 'lantern-post-6', x: -46.0, z: 5.8, height: 6, radius: 0.9 },
  { id: 'lantern-post-7', x: -72.0, z: -5.8, height: 6, radius: 0.9 },
  { id: 'lantern-post-8', x: -72.0, z: 5.8, height: 6, radius: 0.9 },
  // 4 West, North, South & Cross Alley lanterns
  { id: 'lantern-post-9', x: -134.0, z: -5.8, height: 6, radius: 0.9 },
  { id: 'lantern-post-10', x: -134.0, z: 5.8, height: 6, radius: 0.9 },
  { id: 'lantern-post-11', x: -103.8, z: -33.0, height: 6, radius: 0.9 },
  { id: 'lantern-post-12', x: -92.2, z: 33.0, height: 6, radius: 0.9 },
] as const;

/**
 * 2 decorative stone & water fountains strictly 8 units in diameter inside the 36 x 36 illuminated plaza.
 */
export const LANTERN_FOUNTAINS: readonly LanternFountainSpec[] = [
  { id: 'lantern-fountain-west', x: -107.0, z: 0.0, diameter: 8, radius: 4.0 },
  { id: 'lantern-fountain-east', x: -89.0, z: 0.0, diameter: 8, radius: 4.0 },
] as const;

/**
 * 4 grand plaza benches strictly 8 units long facing the two decorative fountains.
 */
export const LANTERN_BENCHES: readonly LanternBenchSpec[] = [
  { id: 'lantern-bench-1', x: -107.0, z: -12.5, length: 8, depth: 2, rotationY: 0 },
  { id: 'lantern-bench-2', x: -89.0, z: -12.5, length: 8, depth: 2, rotationY: 0 },
  { id: 'lantern-bench-3', x: -107.0, z: 12.5, length: 8, depth: 2, rotationY: Math.PI },
  { id: 'lantern-bench-4', x: -89.0, z: 12.5, length: 8, depth: 2, rotationY: Math.PI },
] as const;

/**
 * 4 carved wooden wayfinding signs framing the illuminated alleys and plaza entryways.
 */
export const LANTERN_SIGNS: readonly LanternSignSpec[] = [
  { id: 'lantern-sign-1', x: -43.5, z: -8.5, rotationY: 0.35, radius: 1.0 },
  { id: 'lantern-sign-2', x: -68.5, z: 8.5, rotationY: -0.4, radius: 1.0 },
  { id: 'lantern-sign-3', x: -104.5, z: -23.0, rotationY: 0.2, radius: 1.0 },
  { id: 'lantern-sign-4', x: -91.5, z: 23.0, rotationY: -0.25, radius: 1.0 },
] as const;

/**
 * 8 sculpted flower pots strictly 3 units in diameter (radius 1.5) in rose, cream, and lavender.
 */
export const LANTERN_POTS: readonly LanternPotSpec[] = [
  { id: 'lantern-pot-1', x: -119.5, z: -7.5, diameter: 3, radius: 1.5, flowerTone: 'rose' },
  { id: 'lantern-pot-2', x: -119.5, z: 7.5, diameter: 3, radius: 1.5, flowerTone: 'lavender' },
  { id: 'lantern-pot-3', x: -76.5, z: -7.5, diameter: 3, radius: 1.5, flowerTone: 'cream' },
  { id: 'lantern-pot-4', x: -76.5, z: 7.5, diameter: 3, radius: 1.5, flowerTone: 'rose' },
  { id: 'lantern-pot-5', x: -105.0, z: -15.5, diameter: 3, radius: 1.5, flowerTone: 'lavender' },
  { id: 'lantern-pot-6', x: -91.0, z: -15.5, diameter: 3, radius: 1.5, flowerTone: 'cream' },
  { id: 'lantern-pot-7', x: -105.0, z: 15.5, diameter: 3, radius: 1.5, flowerTone: 'rose' },
  { id: 'lantern-pot-8', x: -91.0, z: 15.5, diameter: 3, radius: 1.5, flowerTone: 'lavender' },
] as const;

/**
 * 6 soft rounded perimeter trees (#6FA85B) harmonizing the Lantern City edges with the rest of SIDEQUEST.
 */
export const LANTERN_TREES: readonly LanternTreeSpec[] = [
  { id: 'lantern-tree-1', x: -146.0, z: -36.0, height: 11.4, radius: 2.8, seed: 1101 },
  { id: 'lantern-tree-2', x: -146.0, z: 36.0, height: 10.8, radius: 2.8, seed: 1109 },
  { id: 'lantern-tree-3', x: -112.0, z: -43.0, height: 11.8, radius: 2.8, seed: 1117 },
  { id: 'lantern-tree-4', x: -112.0, z: 43.0, height: 10.6, radius: 2.8, seed: 1123 },
  { id: 'lantern-tree-5', x: -75.0, z: -45.0, height: 11.2, radius: 2.8, seed: 1129 },
  { id: 'lantern-tree-6', x: -75.0, z: 45.0, height: 11.6, radius: 2.8, seed: 1151 },
] as const;

/**
 * Validates that the Cité des Lanternes fits strictly west of Place Centrale (x in [-156, -40]),
 * maintains >= 16 units between every pair of main buildings, keeps all 5 alleys unobstructed,
 * and ensures fountains, benches, lanterns, signs, flower pots, and trees never overlap.
 */
export function validateLanternDistrict(): OverlapIssue[] {
  const issues: OverlapIssue[] = [];
  const { minX, maxX, minZ, maxZ, minBuildingGap } = LANTERN_CONFIG;

  const bldgRects = LANTERN_BUILDINGS.map((b) =>
    getFootprintRect(b.id, b.x, b.z, b.width, b.depth, 0, 0),
  );

  // 1. Buildings within bounds, off plaza & alleys, and >= 16 units apart
  for (let i = 0; i < bldgRects.length; i++) {
    const a = bldgRects[i];
    if (a.minX < minX || a.maxX > maxX || a.minZ < minZ || a.maxZ > maxZ) {
      issues.push({ a: a.id, b: 'lantern-terrain', reason: 'Building exceeds Lantern City bounds' });
    }
    if (rectsOverlap(a, LANTERN_PLAZA)) {
      issues.push({ a: a.id, b: LANTERN_PLAZA.id, reason: 'Building overlaps 36x36 illuminated plaza' });
    }
    for (const alley of LANTERN_ALLEYS) {
      if (rectsOverlap(a, alley)) {
        issues.push({ a: a.id, b: alley.id, reason: 'Building blocks 8-unit alley' });
      }
    }
    for (let j = i + 1; j < bldgRects.length; j++) {
      const b = bldgRects[j];
      const gap = rectEdgeDistance(a, b);
      if (gap < minBuildingGap) {
        issues.push({
          a: a.id,
          b: b.id,
          reason: `Buildings gap ${gap.toFixed(2)} is less than ${minBuildingGap} units`,
        });
      }
    }
  }

  // 2. Benches (8 x 2) clear of buildings, fountains, alleys, and each other
  const benchRects = LANTERN_BENCHES.map((b) =>
    getFootprintRect(b.id, b.x, b.z, b.length, b.depth, b.rotationY, 0),
  );
  for (let i = 0; i < benchRects.length; i++) {
    const br = benchRects[i];
    for (const mr of bldgRects) {
      if (rectsOverlap(br, mr)) {
        issues.push({ a: br.id, b: mr.id, reason: 'Bench overlaps building' });
      }
    }
    for (const alley of LANTERN_ALLEYS) {
      if (rectsOverlap(br, alley)) {
        issues.push({ a: br.id, b: alley.id, reason: 'Bench blocks 8-unit alley' });
      }
    }
    for (let j = i + 1; j < benchRects.length; j++) {
      if (rectsOverlap(br, benchRects[j])) {
        issues.push({ a: br.id, b: benchRects[j].id, reason: 'Benches overlap' });
      }
    }
  }

  // 3. Fountains (8u), lantern posts, signs, flower pots (3u), and trees free of overlaps
  const roundItems: Array<{ id: string; x: number; z: number; radius: number; canSitInPlaza: boolean }> = [
    ...LANTERN_FOUNTAINS.map((f) => ({ id: f.id, x: f.x, z: f.z, radius: f.radius, canSitInPlaza: true })),
    ...LANTERN_POSTS.map((l) => ({ id: l.id, x: l.x, z: l.z, radius: l.radius, canSitInPlaza: true })),
    ...LANTERN_SIGNS.map((s) => ({ id: s.id, x: s.x, z: s.z, radius: s.radius, canSitInPlaza: false })),
    ...LANTERN_POTS.map((p) => ({ id: p.id, x: p.x, z: p.z, radius: p.radius, canSitInPlaza: true })),
    ...LANTERN_TREES.map((t) => ({ id: t.id, x: t.x, z: t.z, radius: t.radius, canSitInPlaza: false })),
  ];

  for (let i = 0; i < roundItems.length; i++) {
    const p = roundItems[i];
    if (
      p.x - p.radius < minX ||
      p.x + p.radius > maxX ||
      p.z - p.radius < minZ ||
      p.z + p.radius > maxZ
    ) {
      issues.push({ a: p.id, b: 'lantern-terrain', reason: 'Item exceeds Lantern City bounds' });
    }
    for (const b of bldgRects) {
      if (circleOverlapsRect(p.x, p.z, p.radius, b)) {
        issues.push({ a: p.id, b: b.id, reason: 'Item overlaps building' });
      }
    }
    for (const br of benchRects) {
      if (circleOverlapsRect(p.x, p.z, p.radius, br)) {
        issues.push({ a: p.id, b: br.id, reason: 'Item overlaps bench' });
      }
    }
    for (const alley of LANTERN_ALLEYS) {
      if (circleOverlapsRect(p.x, p.z, p.radius, alley)) {
        issues.push({ a: p.id, b: alley.id, reason: 'Item blocks 8-unit alley' });
      }
    }
    if (!p.canSitInPlaza && circleOverlapsRect(p.x, p.z, p.radius, LANTERN_PLAZA)) {
      issues.push({ a: p.id, b: LANTERN_PLAZA.id, reason: 'Perimeter item overlaps illuminated plaza' });
    }
    for (let j = i + 1; j < roundItems.length; j++) {
      const q = roundItems[j];
      if (Math.hypot(p.x - q.x, p.z - q.z) < p.radius + q.radius) {
        issues.push({ a: p.id, b: q.id, reason: 'Lantern City items overlap' });
      }
    }
  }

  return issues;
}
