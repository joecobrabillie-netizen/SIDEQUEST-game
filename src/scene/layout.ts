export type RoofTone = 'lavender' | 'rose' | 'brown';

export type BuildingArchetype =
  | 'guildhall'
  | 'apothecary'
  | 'bakery'
  | 'inn'
  | 'atelier'
  | 'library';

export interface BuildingSpec {
  id: string;
  name: string;
  archetype: BuildingArchetype;
  x: number;
  z: number;
  rotationY: number;
  width: number;
  depth: number;
  wallHeight: number;
  roofHeight: number;
  roofTone: RoofTone;
  hasJetty: boolean;
  hasChimney: boolean;
  hasDormer: boolean;
}

export interface StallSpec {
  id: string;
  name: string;
  x: number;
  z: number;
  rotationY: number;
  width: number;
  depth: number;
  awningTone: 'lavender' | 'rose';
  goodsType: 'potions' | 'bakery';
}

export interface PointPropSpec {
  id: string;
  x: number;
  z: number;
  rotationY: number;
  radius: number;
}

export interface FlowerPotSpec extends PointPropSpec {
  flowerTone: 'rose' | 'cream' | 'mixed';
  scale: number;
}

export interface TreeSpec {
  id: string;
  x: number;
  z: number;
  scale: number;
  canopyRadius: number;
  seed: number;
}

export interface BushSpec {
  id: string;
  x: number;
  z: number;
  scale: number;
  seed: number;
}

export interface CameraPreset {
  id: 'isometric' | 'fountain' | 'market' | 'overview';
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export const WORLD_CONFIG = {
  terrainSize: 80,
  terrainHalf: 40,
  plazaSize: 30,
  plazaHalf: 15,
  fountainDiameter: 6,
  fountainRadius: 3,
  pathWidth: 4,
  pathHalfWidth: 2,
  cameraFov: 35,
  cameraDefaultPosition: [45, 55, 45] as [number, number, number],
  cameraDefaultTarget: [0, 1.2, 0] as [number, number, number],
} as const;

export const CAMERA_PRESETS: readonly CameraPreset[] = [
  {
    id: 'isometric',
    label: 'Vue isométrique',
    position: [45, 55, 45],
    target: [0, 1.2, 0],
  },
  {
    id: 'fountain',
    label: 'Fontaine',
    position: [15, 13, 18],
    target: [0, 2.0, 0],
  },
  {
    id: 'market',
    label: 'Boutiques',
    position: [22, 18, 26],
    target: [-3, 2.2, 2],
  },
  {
    id: 'overview',
    label: 'Panoramique',
    position: [-52, 62, 52],
    target: [0, 0, 0],
  },
] as const;

/**
 * 6 medieval half-timbered buildings arranged around the 30x30 central plaza
 * with generous clearance from each other, the plaza, and the 4-unit cardinal paths.
 * Roof distribution: 2 lavender (#B8A6D9), 2 dusty rose (#E8A0B4), 2 walnut brown (#7A5236).
 */
export const BUILDINGS: readonly BuildingSpec[] = [
  {
    id: 'bldg-nw',
    name: 'Halle des Quêtes',
    archetype: 'guildhall',
    x: -11.5,
    z: -22.5,
    rotationY: 0, // Faces +Z (toward plaza)
    width: 11.0,
    depth: 8.2,
    wallHeight: 6.4,
    roofHeight: 4.8,
    roofTone: 'lavender',
    hasJetty: true,
    hasChimney: true,
    hasDormer: true,
  },
  {
    id: 'bldg-ne',
    name: 'Herboristerie',
    archetype: 'apothecary',
    x: 11.5,
    z: -22.2,
    rotationY: 0, // Faces +Z (toward plaza)
    width: 9.6,
    depth: 7.8,
    wallHeight: 5.8,
    roofHeight: 4.4,
    roofTone: 'rose',
    hasJetty: true,
    hasChimney: true,
    hasDormer: false,
  },
  {
    id: 'bldg-w',
    name: 'Boulangerie du Levant',
    archetype: 'bakery',
    x: -22.5,
    z: -10.5,
    rotationY: Math.PI / 2, // Faces +X (toward plaza)
    width: 9.2,
    depth: 7.6,
    wallHeight: 5.4,
    roofHeight: 4.0,
    roofTone: 'brown',
    hasJetty: false,
    hasChimney: true,
    hasDormer: true,
  },
  {
    id: 'bldg-e',
    name: 'Auberge de la Fontaine',
    archetype: 'inn',
    x: 22.8,
    z: -10.8,
    rotationY: -Math.PI / 2, // Faces -X (toward plaza)
    width: 10.2,
    depth: 8.0,
    wallHeight: 6.0,
    roofHeight: 4.5,
    roofTone: 'lavender',
    hasJetty: true,
    hasChimney: true,
    hasDormer: true,
  },
  {
    id: 'bldg-sw',
    name: 'Atelier du Relieur',
    archetype: 'atelier',
    x: -22.2,
    z: 11.2,
    rotationY: Math.PI / 2, // Faces +X (toward plaza)
    width: 9.0,
    depth: 7.4,
    wallHeight: 5.2,
    roofHeight: 3.9,
    roofTone: 'rose',
    hasJetty: false,
    hasChimney: false,
    hasDormer: true,
  },
  {
    id: 'bldg-se',
    name: 'Maison des Cartographes',
    archetype: 'library',
    x: 12.0,
    z: 22.5,
    rotationY: Math.PI, // Faces -Z (toward plaza)
    width: 9.8,
    depth: 7.8,
    wallHeight: 5.7,
    roofHeight: 4.3,
    roofTone: 'brown',
    hasJetty: true,
    hasChimney: true,
    hasDormer: false,
  },
] as const;

/**
 * 2 market boutiques with wooden stalls placed along the sunlit edges of the plaza,
 * facing inward toward the fountain with wide promenade clearance.
 */
export const MARKET_STALLS: readonly StallSpec[] = [
  {
    id: 'stall-west',
    name: 'Étal de Potions & Fleurs',
    x: -10.8,
    z: -5.8,
    rotationY: Math.PI / 2,
    width: 4.6,
    depth: 2.6,
    awningTone: 'lavender',
    goodsType: 'potions',
  },
  {
    id: 'stall-east',
    name: 'Étal de Pains & Épices',
    x: 10.8,
    z: 5.8,
    rotationY: -Math.PI / 2,
    width: 4.6,
    depth: 2.6,
    awningTone: 'rose',
    goodsType: 'bakery',
  },
] as const;

/**
 * 4 gilded lanterns (#D9A441) framing the four plaza quadrants with generous clearance.
 */
export const LANTERNS: readonly PointPropSpec[] = [
  { id: 'lantern-nw', x: -11.4, z: -11.4, rotationY: Math.PI / 4, radius: 0.55 },
  { id: 'lantern-ne', x: 11.4, z: -11.4, rotationY: -Math.PI / 4, radius: 0.55 },
  { id: 'lantern-sw', x: -11.4, z: 11.4, rotationY: (3 * Math.PI) / 4, radius: 0.55 },
  { id: 'lantern-se', x: 11.4, z: 11.4, rotationY: -(3 * Math.PI) / 4, radius: 0.55 },
] as const;

/**
 * 4 benches oriented around the central fountain promenade.
 */
export const BENCHES: readonly PointPropSpec[] = [
  { id: 'bench-nw', x: -5.4, z: -5.4, rotationY: Math.PI / 4, radius: 1.1 },
  { id: 'bench-ne', x: 5.4, z: -5.4, rotationY: -Math.PI / 4, radius: 1.1 },
  { id: 'bench-sw', x: -5.4, z: 5.4, rotationY: (3 * Math.PI) / 4, radius: 1.1 },
  { id: 'bench-se', x: 5.4, z: 5.4, rotationY: -(3 * Math.PI) / 4, radius: 1.1 },
] as const;

/**
 * Decorative flower pots in dusty rose (#E8A0B4) and cream (#F2E4C9),
 * anchored neatly by plaza entrances, stall corners, and building thresholds.
 */
export const FLOWER_POTS: readonly FlowerPotSpec[] = [
  { id: 'pot-1', x: -3.2, z: -13.6, rotationY: 0, radius: 0.55, flowerTone: 'rose', scale: 1.05 },
  { id: 'pot-2', x: 3.2, z: -13.6, rotationY: 0.4, radius: 0.55, flowerTone: 'cream', scale: 1.0 },
  { id: 'pot-3', x: -3.2, z: 13.6, rotationY: 0.9, radius: 0.55, flowerTone: 'cream', scale: 1.05 },
  { id: 'pot-4', x: 3.2, z: 13.6, rotationY: 1.4, radius: 0.55, flowerTone: 'rose', scale: 1.0 },
  { id: 'pot-5', x: -13.6, z: -3.2, rotationY: 0.2, radius: 0.55, flowerTone: 'mixed', scale: 1.0 },
  { id: 'pot-6', x: -13.6, z: 3.2, rotationY: 1.1, radius: 0.55, flowerTone: 'rose', scale: 0.95 },
  { id: 'pot-7', x: 13.6, z: -3.2, rotationY: 2.0, radius: 0.55, flowerTone: 'cream', scale: 1.0 },
  { id: 'pot-8', x: 13.6, z: 3.2, rotationY: 2.7, radius: 0.55, flowerTone: 'mixed', scale: 0.95 },
  { id: 'pot-9', x: -10.8, z: -9.0, rotationY: 0.5, radius: 0.5, flowerTone: 'rose', scale: 0.9 },
  { id: 'pot-10', x: 10.8, z: 9.0, rotationY: 1.8, radius: 0.5, flowerTone: 'cream', scale: 0.9 },
  { id: 'pot-11', x: -11.4, z: -16.6, rotationY: 0.7, radius: 0.5, flowerTone: 'mixed', scale: 1.0 },
  { id: 'pot-12', x: 11.4, z: -16.6, rotationY: 2.2, radius: 0.5, flowerTone: 'rose', scale: 1.0 },
] as const;

/**
 * 8 rounded stylized trees (#6FA85B) placed with breathing room around the village
 * quadrants—framing the plaza and buildings without obstructing paths or facades.
 */
export const TREES: readonly TreeSpec[] = [
  { id: 'tree-1', x: -32.0, z: -28.0, scale: 1.12, canopyRadius: 3.6, seed: 11 },
  { id: 'tree-2', x: -6.5, z: -33.5, scale: 1.0, canopyRadius: 3.2, seed: 23 },
  { id: 'tree-3', x: 28.5, z: -30.0, scale: 1.15, canopyRadius: 3.7, seed: 37 },
  { id: 'tree-4', x: 33.5, z: -6.5, scale: 0.96, canopyRadius: 3.1, seed: 49 },
  { id: 'tree-5', x: 31.0, z: 14.5, scale: 1.1, canopyRadius: 3.5, seed: 61 },
  { id: 'tree-6', x: 28.0, z: 31.5, scale: 1.02, canopyRadius: 3.3, seed: 73 },
  { id: 'tree-7', x: -10.5, z: 27.0, scale: 1.16, canopyRadius: 3.7, seed: 89 },
  { id: 'tree-8', x: -32.5, z: 26.0, scale: 1.05, canopyRadius: 3.4, seed: 101 },
] as const;

/**
 * Rounded bushes nestled near tree bases, building corners, and meadow edges.
 */
export const BUSHES: readonly BushSpec[] = [
  { id: 'bush-1', x: -27.2, z: -24.5, scale: 1.1, seed: 3 },
  { id: 'bush-2', x: -34.0, z: -18.5, scale: 0.95, seed: 7 },
  { id: 'bush-3', x: -4.2, z: -29.2, scale: 0.85, seed: 13 },
  { id: 'bush-4', x: 22.8, z: -28.0, scale: 1.05, seed: 19 },
  { id: 'bush-5', x: 32.2, z: -21.5, scale: 1.15, seed: 29 },
  { id: 'bush-6', x: 29.8, z: 6.2, scale: 0.95, seed: 31 },
  { id: 'bush-7', x: 25.0, z: 18.8, scale: 1.0, seed: 41 },
  { id: 'bush-8', x: 22.2, z: 29.5, scale: 0.9, seed: 43 },
  { id: 'bush-9', x: -5.6, z: 23.8, scale: 1.05, seed: 53 },
  { id: 'bush-10', x: -16.0, z: 29.5, scale: 1.15, seed: 59 },
  { id: 'bush-11', x: -28.0, z: 21.5, scale: 0.95, seed: 67 },
  { id: 'bush-12', x: -31.8, z: 5.5, scale: 1.0, seed: 71 },
  { id: 'bush-13', x: -17.8, z: -28.2, scale: 0.9, seed: 79 },
  { id: 'bush-14', x: 4.6, z: 32.0, scale: 0.9, seed: 83 },
] as const;

export interface FootprintRect {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/**
 * Computes axis-aligned bounding footprint on XZ plane for a rotated rectangle.
 */
export function getFootprintRect(
  id: string,
  x: number,
  z: number,
  width: number,
  depth: number,
  rotationY: number,
  margin = 0,
): FootprintRect {
  const c = Math.abs(Math.cos(rotationY));
  const s = Math.abs(Math.sin(rotationY));
  const halfW = (width * c + depth * s) * 0.5 + margin;
  const halfD = (width * s + depth * c) * 0.5 + margin;
  return {
    id,
    minX: x - halfW,
    maxX: x + halfW,
    minZ: z - halfD,
    maxZ: z + halfD,
  };
}

export function rectsOverlap(a: FootprintRect, b: FootprintRect): boolean {
  return a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ;
}

export function circleOverlapsRect(
  cx: number,
  cz: number,
  radius: number,
  rect: FootprintRect,
): boolean {
  const closestX = Math.max(rect.minX, Math.min(cx, rect.maxX));
  const closestZ = Math.max(rect.minZ, Math.min(cz, rect.maxZ));
  const dx = cx - closestX;
  const dz = cz - closestZ;
  return dx * dx + dz * dz < radius * radius;
}

export interface OverlapIssue {
  a: string;
  b: string;
  reason: string;
}

/**
 * Validates that no buildings overlap each other, the central plaza, the cardinal
 * 4-unit stone paths, market stalls, or trees, and that all objects fit cleanly
 * inside the 80x80 terrain.
 */
export function validateSceneLayout(): OverlapIssue[] {
  const issues: OverlapIssue[] = [];
  const half = WORLD_CONFIG.terrainHalf;
  const plazaRect: FootprintRect = {
    id: 'plaza',
    minX: -WORLD_CONFIG.plazaHalf,
    maxX: WORLD_CONFIG.plazaHalf,
    minZ: -WORLD_CONFIG.plazaHalf,
    maxZ: WORLD_CONFIG.plazaHalf,
  };

  const pathRects: FootprintRect[] = [
    {
      id: 'path-north',
      minX: -WORLD_CONFIG.pathHalfWidth,
      maxX: WORLD_CONFIG.pathHalfWidth,
      minZ: -half,
      maxZ: -WORLD_CONFIG.plazaHalf,
    },
    {
      id: 'path-south',
      minX: -WORLD_CONFIG.pathHalfWidth,
      maxX: WORLD_CONFIG.pathHalfWidth,
      minZ: WORLD_CONFIG.plazaHalf,
      maxZ: half,
    },
    {
      id: 'path-west',
      minX: -half,
      maxX: -WORLD_CONFIG.plazaHalf,
      minZ: -WORLD_CONFIG.pathHalfWidth,
      maxZ: WORLD_CONFIG.pathHalfWidth,
    },
    {
      id: 'path-east',
      minX: WORLD_CONFIG.plazaHalf,
      maxX: half,
      minZ: -WORLD_CONFIG.pathHalfWidth,
      maxZ: WORLD_CONFIG.pathHalfWidth,
    },
  ];

  const buildingRects = BUILDINGS.map((b) =>
    getFootprintRect(b.id, b.x, b.z, b.width, b.depth, b.rotationY, 0.4),
  );

  // Building-to-building & boundary & plaza & path checks
  for (let i = 0; i < buildingRects.length; i++) {
    const a = buildingRects[i];
    if (a.minX < -half || a.maxX > half || a.minZ < -half || a.maxZ > half) {
      issues.push({ a: a.id, b: 'terrain', reason: 'Building exceeds 80x80 terrain' });
    }
    if (rectsOverlap(a, plazaRect)) {
      issues.push({ a: a.id, b: 'plaza', reason: 'Building encroaches on 30x30 plaza' });
    }
    for (const p of pathRects) {
      if (rectsOverlap(a, p)) {
        issues.push({ a: a.id, b: p.id, reason: 'Building blocks stone path' });
      }
    }
    for (let j = i + 1; j < buildingRects.length; j++) {
      const b = buildingRects[j];
      if (rectsOverlap(a, b)) {
        issues.push({ a: a.id, b: b.id, reason: 'Buildings overlap' });
      }
    }
  }

  // Stalls vs fountain, paths, buildings, and each other
  const stallRects = MARKET_STALLS.map((s) =>
    getFootprintRect(s.id, s.x, s.z, s.width, s.depth, s.rotationY, 0.2),
  );
  for (let i = 0; i < stallRects.length; i++) {
    const sr = stallRects[i];
    if (circleOverlapsRect(0, 0, WORLD_CONFIG.fountainRadius + 1.0, sr)) {
      issues.push({ a: sr.id, b: 'fountain', reason: 'Stall overlaps fountain clearance' });
    }
    for (const br of buildingRects) {
      if (rectsOverlap(sr, br)) {
        issues.push({ a: sr.id, b: br.id, reason: 'Stall overlaps building' });
      }
    }
    for (let j = i + 1; j < stallRects.length; j++) {
      if (rectsOverlap(sr, stallRects[j])) {
        issues.push({ a: sr.id, b: stallRects[j].id, reason: 'Stalls overlap' });
      }
    }
  }

  // Plaza props vs fountain & stalls
  const plazaProps: PointPropSpec[] = [...LANTERNS, ...BENCHES, ...FLOWER_POTS];
  for (let i = 0; i < plazaProps.length; i++) {
    const p = plazaProps[i];
    const distOrigin = Math.hypot(p.x, p.z);
    if (distOrigin < WORLD_CONFIG.fountainRadius + p.radius + 0.5) {
      issues.push({ a: p.id, b: 'fountain', reason: 'Prop overlaps fountain' });
    }
    for (const sr of stallRects) {
      if (circleOverlapsRect(p.x, p.z, p.radius, sr)) {
        issues.push({ a: p.id, b: sr.id, reason: 'Prop overlaps market stall' });
      }
    }
    for (let j = i + 1; j < plazaProps.length; j++) {
      const q = plazaProps[j];
      if (Math.hypot(p.x - q.x, p.z - q.z) < p.radius + q.radius) {
        issues.push({ a: p.id, b: q.id, reason: 'Plaza props overlap' });
      }
    }
  }

  // Trees vs buildings, plaza, paths, terrain, and each other
  for (let i = 0; i < TREES.length; i++) {
    const t = TREES[i];
    if (
      t.x - t.canopyRadius < -half ||
      t.x + t.canopyRadius > half ||
      t.z - t.canopyRadius < -half ||
      t.z + t.canopyRadius > half
    ) {
      issues.push({ a: t.id, b: 'terrain', reason: 'Tree exceeds 80x80 terrain' });
    }
    if (circleOverlapsRect(t.x, t.z, t.canopyRadius * 0.75, plazaRect)) {
      issues.push({ a: t.id, b: 'plaza', reason: 'Tree overlaps plaza' });
    }
    for (const p of pathRects) {
      if (circleOverlapsRect(t.x, t.z, t.canopyRadius * 0.8, p)) {
        issues.push({ a: t.id, b: p.id, reason: 'Tree overlaps stone path' });
      }
    }
    for (const br of buildingRects) {
      if (circleOverlapsRect(t.x, t.z, t.canopyRadius * 0.85, br)) {
        issues.push({ a: t.id, b: br.id, reason: 'Tree overlaps building' });
      }
    }
    for (let j = i + 1; j < TREES.length; j++) {
      const u = TREES[j];
      if (Math.hypot(t.x - u.x, t.z - u.z) < t.canopyRadius + u.canopyRadius) {
        issues.push({ a: t.id, b: u.id, reason: 'Trees overlap' });
      }
    }
  }

  return issues;
}
