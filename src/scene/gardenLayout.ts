import {
  WORLD_CONFIG,
  getFootprintRect,
  rectsOverlap,
  circleOverlapsRect,
  type FootprintRect,
  type OverlapIssue,
  type PointPropSpec,
} from './layout';
import { rectEdgeDistance } from './artisanLayout';

export type GardenFlowerTone = 'rose' | 'cream' | 'lavender' | 'mixed';

export interface GardenPondSpec {
  id: string;
  name: string;
  x: number;
  z: number;
  width: number;
  depth: number;
}

export interface GardenPavilionSpec {
  id: string;
  name: string;
  x: number;
  z: number;
  size: number;
  roofTone: 'lavender' | 'rose';
}

export interface GardenTreeSpec {
  id: string;
  x: number;
  z: number;
  height: number;
  radius: number;
  seed: number;
}

export interface GardenPotSpec extends PointPropSpec {
  flowerTone: GardenFlowerTone;
  diameter: number;
}

export interface GardenFlowerBedSpec {
  id: string;
  x: number;
  z: number;
  diameter: number;
  radius: number;
  primaryTone: 'rose' | 'cream' | 'lavender';
  seed: number;
}

export const GARDEN_CONFIG = {
  /** 48 x 48 green terrain extending strictly south from the 80x80 Central Plaza (z = 40..88) */
  size: 48,
  halfWidth: 24,
  minX: -24,
  maxX: 24,
  minZ: WORLD_CONFIG.terrainHalf, // 40
  maxZ: WORLD_CONFIG.terrainHalf + 48, // 88
  centerZ: WORLD_CONFIG.terrainHalf + 24, // 64
  /** 5-unit-wide stone paths linking the garden continuously to the Central Plaza */
  pathWidth: 5,
  pathHalfWidth: 2.5,
  /** 2 ponds of strictly 12 x 8 units */
  pondWidth: 12,
  pondDepth: 8,
  /** 2 wooden bridges of strictly 8 units long x 4 units wide */
  bridgeLength: 8,
  bridgeWidth: 4,
  /** 4 open pavilions of strictly 8 x 8 units */
  pavilionSize: 8,
  /** 8 benches of strictly 5 units long x 2 units deep */
  benchLength: 5,
  benchDepth: 2,
  /** Flower pots strictly 1.5 units in diameter, bushes strictly 2 units wide */
  potDiameter: 1.5,
  bushDiameter: 2.0,
  /** Trees between 6 and 8 units tall */
  treeMinHeight: 6,
  treeMaxHeight: 8,
  /** Minimum clear edge-to-edge gap between major elements (ponds & pavilions) */
  minMajorGap: 10,
  /** Three-quarter camera preset framing the enlarged 48x48 Garden and its link to Place Centrale */
  cameraPreset: {
    id: 'garden' as const,
    label: 'Jardin',
    position: [46, 54, 118] as [number, number, number],
    target: [0, 1.5, 62] as [number, number, number],
  },
} as const;

/**
 * 2 tranquil ponds of strictly 12 x 8 units (#6FB7C9) spanned by arched wooden footbridges (8 x 4, #7A5236).
 * West pond x in [-20.5, -8.5], East pond x in [8.5, 20.5], both z in [60, 68].
 * Pairwise gap between ponds: 17.0 units (>= 10).
 */
export const GARDEN_PONDS: readonly GardenPondSpec[] = [
  {
    id: 'garden-pond-west',
    name: 'Bassin des Nénuphars Ouest',
    x: -14.5,
    z: 64.0,
    width: GARDEN_CONFIG.pondWidth,
    depth: GARDEN_CONFIG.pondDepth,
  },
  {
    id: 'garden-pond-east',
    name: 'Bassin des Nénuphars Est',
    x: 14.5,
    z: 64.0,
    width: GARDEN_CONFIG.pondWidth,
    depth: GARDEN_CONFIG.pondDepth,
  },
] as const;

/**
 * 4 open garden pavilions of strictly 8 x 8 units positioned symmetrically in the 4 garden corners.
 * Edge gap to adjacent pond: 11.0 units (>= 10).
 * Edge gap between pavilions: >= 29.0 units (>= 10).
 */
export const GARDEN_PAVILIONS: readonly GardenPavilionSpec[] = [
  {
    id: 'garden-pavilion-nw',
    name: 'Pavillon Lavande Nord',
    x: -18.5,
    z: 45.0,
    size: GARDEN_CONFIG.pavilionSize,
    roofTone: 'lavender',
  },
  {
    id: 'garden-pavilion-ne',
    name: 'Pavillon Rose Nord',
    x: 18.5,
    z: 45.0,
    size: GARDEN_CONFIG.pavilionSize,
    roofTone: 'rose',
  },
  {
    id: 'garden-pavilion-sw',
    name: 'Pavillon Rose Sud',
    x: -18.5,
    z: 83.0,
    size: GARDEN_CONFIG.pavilionSize,
    roofTone: 'rose',
  },
  {
    id: 'garden-pavilion-se',
    name: 'Pavillon Lavande Sud',
    x: 18.5,
    z: 83.0,
    size: GARDEN_CONFIG.pavilionSize,
    roofTone: 'lavender',
  },
] as const;

/**
 * 5-unit-wide stone paths forming a continuous connected circulation network
 * directly extending south from the existing Central Plaza avenue at z = 40.
 */
export const GARDEN_PATHS: readonly FootprintRect[] = [
  // Main central North-South 5-unit stone avenue from z = 40 to z = 86.2
  {
    id: 'garden-path-main-ns',
    minX: -GARDEN_CONFIG.pathHalfWidth,
    maxX: GARDEN_CONFIG.pathHalfWidth,
    minZ: GARDEN_CONFIG.minZ,
    maxZ: 86.2,
  },
  // North East-West 5-unit stone promenade linking NW/NE pavilions and north bridge landings
  {
    id: 'garden-path-north-ew',
    minX: -19.0,
    maxX: 19.0,
    minZ: 52.0,
    maxZ: 57.0,
  },
  // South East-West 5-unit stone promenade linking SW/SE pavilions and south bridge landings
  {
    id: 'garden-path-south-ew',
    minX: -19.0,
    maxX: 19.0,
    minZ: 71.0,
    maxZ: 76.0,
  },
] as const;

/**
 * 8 tranquil garden benches (strictly 5 units long x 2 units deep) spaced generously along paths and lawns.
 */
export const GARDEN_BENCHES: readonly PointPropSpec[] = [
  { id: 'garden-bench-1', x: -10.8, z: 49.8, rotationY: 0, radius: 2.6 },
  { id: 'garden-bench-2', x: 10.8, z: 49.8, rotationY: 0, radius: 2.6 },
  { id: 'garden-bench-3', x: -5.6, z: 45.2, rotationY: Math.PI / 2, radius: 2.6 },
  { id: 'garden-bench-4', x: 5.6, z: 45.2, rotationY: -Math.PI / 2, radius: 2.6 },
  { id: 'garden-bench-5', x: -5.5, z: 64.0, rotationY: Math.PI / 2, radius: 2.6 },
  { id: 'garden-bench-6', x: 5.5, z: 64.0, rotationY: -Math.PI / 2, radius: 2.6 },
  { id: 'garden-bench-7', x: -8.0, z: 78.6, rotationY: Math.PI, radius: 2.6 },
  { id: 'garden-bench-8', x: 8.0, z: 78.6, rotationY: Math.PI, radius: 2.6 },
] as const;

/**
 * 8 rounded stylized garden trees (6 to 8 units tall, #6FA85B foliage) framing the 48 x 48 park.
 */
export const GARDEN_TREES: readonly GardenTreeSpec[] = [
  { id: 'garden-tree-1', x: -11.2, z: 43.2, height: 7.4, radius: 1.6, seed: 701 },
  { id: 'garden-tree-2', x: 11.2, z: 43.2, height: 6.9, radius: 1.6, seed: 709 },
  { id: 'garden-tree-3', x: -11.4, z: 84.4, height: 7.6, radius: 1.6, seed: 719 },
  { id: 'garden-tree-4', x: 11.4, z: 84.4, height: 6.5, radius: 1.6, seed: 727 },
  { id: 'garden-tree-5', x: -21.4, z: 54.5, height: 6.4, radius: 1.6, seed: 733 },
  { id: 'garden-tree-6', x: 21.4, z: 54.5, height: 7.1, radius: 1.6, seed: 739 },
  { id: 'garden-tree-7', x: -21.4, z: 73.5, height: 6.8, radius: 1.6, seed: 743 },
  { id: 'garden-tree-8', x: 21.4, z: 73.5, height: 7.5, radius: 1.6, seed: 751 },
] as const;

/**
 * 12 sculpted flower pots (strictly 1.5 units diameter) with rose (#E8A0B4), cream (#F2E4C9), and lavender (#B8A6D9) blooms.
 */
export const GARDEN_FLOWER_POTS: readonly GardenPotSpec[] = [
  { id: 'garden-pot-1', x: -3.8, z: 41.4, rotationY: 0.2, radius: 0.75, diameter: GARDEN_CONFIG.potDiameter, flowerTone: 'rose' },
  { id: 'garden-pot-2', x: 3.8, z: 41.4, rotationY: 1.1, radius: 0.75, diameter: GARDEN_CONFIG.potDiameter, flowerTone: 'lavender' },
  { id: 'garden-pot-3', x: -4.4, z: 58.6, rotationY: 0.5, radius: 0.75, diameter: GARDEN_CONFIG.potDiameter, flowerTone: 'cream' },
  { id: 'garden-pot-4', x: 4.4, z: 58.6, rotationY: 1.8, radius: 0.75, diameter: GARDEN_CONFIG.potDiameter, flowerTone: 'rose' },
  { id: 'garden-pot-5', x: -4.4, z: 69.4, rotationY: 2.3, radius: 0.75, diameter: GARDEN_CONFIG.potDiameter, flowerTone: 'lavender' },
  { id: 'garden-pot-6', x: 4.4, z: 69.4, rotationY: 0.9, radius: 0.75, diameter: GARDEN_CONFIG.potDiameter, flowerTone: 'cream' },
  { id: 'garden-pot-7', x: -15.5, z: 50.5, rotationY: 1.4, radius: 0.75, diameter: GARDEN_CONFIG.potDiameter, flowerTone: 'mixed' },
  { id: 'garden-pot-8', x: 15.5, z: 50.5, rotationY: 2.1, radius: 0.75, diameter: GARDEN_CONFIG.potDiameter, flowerTone: 'rose' },
  { id: 'garden-pot-9', x: -15.5, z: 77.5, rotationY: 0.4, radius: 0.75, diameter: GARDEN_CONFIG.potDiameter, flowerTone: 'cream' },
  { id: 'garden-pot-10', x: 15.5, z: 77.5, rotationY: 1.7, radius: 0.75, diameter: GARDEN_CONFIG.potDiameter, flowerTone: 'lavender' },
  { id: 'garden-pot-11', x: -4.0, z: 85.4, rotationY: 0.8, radius: 0.75, diameter: GARDEN_CONFIG.potDiameter, flowerTone: 'mixed' },
  { id: 'garden-pot-12', x: 4.0, z: 85.4, rotationY: 2.5, radius: 0.75, diameter: GARDEN_CONFIG.potDiameter, flowerTone: 'rose' },
] as const;

/**
 * 10 flowering garden bushes (strictly 2 units wide) in rose (#E8A0B4), cream (#F2E4C9), and lavender (#B8A6D9)
 * framing the pond banks and garden lawns softly.
 */
export const GARDEN_FLOWER_BEDS: readonly GardenFlowerBedSpec[] = [
  { id: 'bed-1', x: -20.6, z: 58.5, diameter: GARDEN_CONFIG.bushDiameter, radius: 1.0, primaryTone: 'lavender', seed: 401 },
  { id: 'bed-2', x: -9.5, z: 58.5, diameter: GARDEN_CONFIG.bushDiameter, radius: 1.0, primaryTone: 'rose', seed: 409 },
  { id: 'bed-3', x: 9.5, z: 58.5, diameter: GARDEN_CONFIG.bushDiameter, radius: 1.0, primaryTone: 'cream', seed: 419 },
  { id: 'bed-4', x: 20.6, z: 58.5, diameter: GARDEN_CONFIG.bushDiameter, radius: 1.0, primaryTone: 'rose', seed: 431 },
  { id: 'bed-5', x: -20.6, z: 69.5, diameter: GARDEN_CONFIG.bushDiameter, radius: 1.0, primaryTone: 'cream', seed: 439 },
  { id: 'bed-6', x: -9.5, z: 69.5, diameter: GARDEN_CONFIG.bushDiameter, radius: 1.0, primaryTone: 'lavender', seed: 449 },
  { id: 'bed-7', x: 9.5, z: 69.5, diameter: GARDEN_CONFIG.bushDiameter, radius: 1.0, primaryTone: 'rose', seed: 457 },
  { id: 'bed-8', x: 20.6, z: 69.5, diameter: GARDEN_CONFIG.bushDiameter, radius: 1.0, primaryTone: 'lavender', seed: 467 },
  { id: 'bed-9', x: -6.5, z: 83.8, diameter: GARDEN_CONFIG.bushDiameter, radius: 1.0, primaryTone: 'cream', seed: 479 },
  { id: 'bed-10', x: 6.5, z: 83.8, diameter: GARDEN_CONFIG.bushDiameter, radius: 1.0, primaryTone: 'lavender', seed: 487 },
] as const;

/**
 * Validates that the 48x48 Jardin des Rencontres fits strictly within its southern terrain,
 * keeps >= 10 units between all major elements (2 ponds of 12x8 + 4 pavilions of 8x8),
 * keeps all 5-unit stone paths unobstructed, and has zero overlaps across benches, trees, bushes, and pots.
 */
export function validateGardenDistrict(): OverlapIssue[] {
  const issues: OverlapIssue[] = [];
  const { minX, maxX, minZ, maxZ, minMajorGap } = GARDEN_CONFIG;

  const pondRects = GARDEN_PONDS.map((p) =>
    getFootprintRect(p.id, p.x, p.z, p.width, p.depth, 0, 0),
  );
  const pavilionRects = GARDEN_PAVILIONS.map((pv) =>
    getFootprintRect(pv.id, pv.x, pv.z, pv.size, pv.size, 0, 0),
  );
  const majorRects = [...pondRects, ...pavilionRects];

  // 1. Major elements within 48x48 bounds, off 5-unit stone paths, and >= 10 units apart
  for (let i = 0; i < majorRects.length; i++) {
    const a = majorRects[i];
    if (a.minX < minX || a.maxX > maxX || a.minZ < minZ || a.maxZ > maxZ) {
      issues.push({ a: a.id, b: 'garden-terrain', reason: 'Major element exceeds 48x48 garden' });
    }
    for (const path of GARDEN_PATHS) {
      if (rectsOverlap(a, path)) {
        issues.push({ a: a.id, b: path.id, reason: 'Major element overlaps 5-unit stone path' });
      }
    }
    for (let j = i + 1; j < majorRects.length; j++) {
      const b = majorRects[j];
      const gap = rectEdgeDistance(a, b);
      if (gap < minMajorGap) {
        issues.push({
          a: a.id,
          b: b.id,
          reason: `Major elements gap ${gap.toFixed(2)} is less than ${minMajorGap} units`,
        });
      }
    }
  }

  // 2. Benches checked by their exact oriented 5.0 x 2.0 footprint
  const benchRects = GARDEN_BENCHES.map((b) =>
    getFootprintRect(
      b.id,
      b.x,
      b.z,
      GARDEN_CONFIG.benchLength,
      GARDEN_CONFIG.benchDepth,
      b.rotationY,
      0,
    ),
  );
  for (let i = 0; i < benchRects.length; i++) {
    const br = benchRects[i];
    if (br.minX < minX || br.maxX > maxX || br.minZ < minZ || br.maxZ > maxZ) {
      issues.push({ a: br.id, b: 'garden-terrain', reason: 'Bench exceeds 48x48 garden' });
    }
    for (const mr of majorRects) {
      if (rectsOverlap(br, mr)) {
        issues.push({ a: br.id, b: mr.id, reason: 'Bench overlaps pond or pavilion' });
      }
    }
    for (const path of GARDEN_PATHS) {
      if (rectsOverlap(br, path)) {
        issues.push({ a: br.id, b: path.id, reason: 'Bench blocks 5-unit stone path' });
      }
    }
    for (let j = i + 1; j < benchRects.length; j++) {
      if (rectsOverlap(br, benchRects[j])) {
        issues.push({ a: br.id, b: benchRects[j].id, reason: 'Benches overlap' });
      }
    }
  }

  // 3. Trees, bushes (2u), and flower pots (1.5u) clear of terrain edges, major elements, benches, paths, and each other
  const roundProps: Array<{ id: string; x: number; z: number; radius: number }> = [
    ...GARDEN_TREES.map((t) => ({ id: t.id, x: t.x, z: t.z, radius: t.radius })),
    ...GARDEN_FLOWER_BEDS.map((b) => ({ id: b.id, x: b.x, z: b.z, radius: b.radius })),
    ...GARDEN_FLOWER_POTS.map((p) => ({ id: p.id, x: p.x, z: p.z, radius: p.radius })),
  ];

  for (let i = 0; i < roundProps.length; i++) {
    const p = roundProps[i];
    if (
      p.x - p.radius < minX ||
      p.x + p.radius > maxX ||
      p.z - p.radius < minZ ||
      p.z + p.radius > maxZ
    ) {
      issues.push({ a: p.id, b: 'garden-terrain', reason: 'Garden prop exceeds 48x48 garden' });
    }
    for (const mr of majorRects) {
      if (circleOverlapsRect(p.x, p.z, p.radius, mr)) {
        issues.push({ a: p.id, b: mr.id, reason: 'Garden prop overlaps pond or pavilion' });
      }
    }
    for (const br of benchRects) {
      if (circleOverlapsRect(p.x, p.z, p.radius, br)) {
        issues.push({ a: p.id, b: br.id, reason: 'Garden prop overlaps bench' });
      }
    }
    for (const path of GARDEN_PATHS) {
      if (circleOverlapsRect(p.x, p.z, p.radius, path)) {
        issues.push({ a: p.id, b: path.id, reason: 'Garden prop blocks 5-unit stone path' });
      }
    }
    for (let j = i + 1; j < roundProps.length; j++) {
      const q = roundProps[j];
      if (Math.hypot(p.x - q.x, p.z - q.z) < p.radius + q.radius) {
        issues.push({ a: p.id, b: q.id, reason: 'Garden props overlap' });
      }
    }
  }

  return issues;
}
