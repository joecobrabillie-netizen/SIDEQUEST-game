import {
  WORLD_CONFIG,
  getFootprintRect,
  rectsOverlap,
  circleOverlapsRect,
  type FootprintRect,
  type OverlapIssue,
} from './layout';
import { rectEdgeDistance } from './artisanLayout';

export type RuinKind = 'arch' | 'wall' | 'tower';

export interface AdventureRuinSpec {
  id: string;
  name: string;
  kind: RuinKind;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  rotationY: number;
}

export interface AdventureTreeSpec {
  id: string;
  x: number;
  z: number;
  height: number;
  radius: number;
  seed: number;
}

export interface AdventureBushSpec {
  id: string;
  x: number;
  z: number;
  diameter: number;
  radius: number;
  hasFlowers: boolean;
  flowerTone: 'cream' | 'rose' | 'lavender';
  seed: number;
}

export interface AdventureFernSpec {
  id: string;
  x: number;
  z: number;
  scale: number;
  rotationY: number;
}

export const ADVENTURE_CONFIG = {
  /** Grand 116 x 116 northern adventure wilderness flush with Place Centrale (z = -40..-156) */
  width: 116,
  depth: 116,
  minX: -58,
  maxX: 58,
  minZ: -WORLD_CONFIG.terrainHalf - 116, // -156
  maxZ: -WORLD_CONFIG.terrainHalf, // -40
  centerZ: -WORLD_CONFIG.terrainHalf - 58, // -98
  /** 40 x 40 sunlit forest clearing centered at (0, -110) */
  clearingSize: 40,
  clearingCenterX: 0,
  clearingCenterZ: -110,
  /** 2 forest paths strictly 8 units wide connecting Place Centrale to the 40x40 clearing */
  forestPathWidth: 8,
  /** Secret sanctuary trail strictly 4 units wide */
  secretTrailWidth: 4,
  /** Stream strictly 8 units wide (#6FB7C9) crossed by 1 wooden bridge strictly 16 x 8 (#7A5236) */
  streamWidth: 8,
  streamCenterZ: -72,
  bridgeX: 18.0,
  bridgeLength: 16,
  bridgeWidth: 8,
  /** 10 trees strictly 12 to 16 units tall, bushes strictly 4 units wide */
  treeMinHeight: 12,
  treeMaxHeight: 16,
  bushDiameter: 4,
  /** Minimum clear edge-to-edge separation between the 3 ancient ruins */
  minRuinGap: 12,
  /** Secret hidden grotto strictly 12 x 10 units nestled in the NW woodland */
  secretGrotto: {
    id: 'adventure-secret-grotto',
    name: 'Grotte Secrète des Anciens',
    x: -34.0,
    z: -143.0,
    width: 12,
    depth: 10,
    rotationY: 0.55,
  },
  /** Three-quarter camera preset framing the grand Terres d'Aventure and its link to Place Centrale */
  cameraPreset: {
    id: 'adventure' as const,
    label: 'Aventure',
    position: [86, 98, 22] as [number, number, number],
    target: [-4, 2.0, -98] as [number, number, number],
  },
} as const;

/**
 * The 40 x 40 sunlit forest clearing north of the 8-unit stream.
 */
export const ADVENTURE_CLEARING: FootprintRect = {
  id: 'adventure-clearing-40x40',
  minX: ADVENTURE_CONFIG.clearingCenterX - ADVENTURE_CONFIG.clearingSize * 0.5, // -20
  maxX: ADVENTURE_CONFIG.clearingCenterX + ADVENTURE_CONFIG.clearingSize * 0.5, // 20
  minZ: ADVENTURE_CONFIG.clearingCenterZ - ADVENTURE_CONFIG.clearingSize * 0.5, // -130
  maxZ: ADVENTURE_CONFIG.clearingCenterZ + ADVENTURE_CONFIG.clearingSize * 0.5, // -90
};

/**
 * The 8-unit-wide woodland stream (#6FB7C9) flowing east-west across the Terres d'Aventure.
 */
export const ADVENTURE_STREAM: FootprintRect = {
  id: 'adventure-stream',
  minX: ADVENTURE_CONFIG.minX,
  maxX: ADVENTURE_CONFIG.maxX,
  minZ: ADVENTURE_CONFIG.streamCenterZ - ADVENTURE_CONFIG.streamWidth * 0.5, // -76
  maxZ: ADVENTURE_CONFIG.streamCenterZ + ADVENTURE_CONFIG.streamWidth * 0.5, // -68
};

/**
 * Two 8-unit-wide forest trails linking Place Centrale's northern road (z = -40) continuously
 * across the 8-unit stream (east via 16x8 wooden bridge, west via flat-stone ford) into the 40x40 clearing.
 */
export const ADVENTURE_FOREST_PATHS: readonly FootprintRect[] = [
  // Shared trailhead stem connecting flush to Place Centrale north road at z = -40 (width 8)
  { id: 'adv-path-entry', minX: -4.0, maxX: 4.0, minZ: -58.0, maxZ: -40.0 },
  // Fork horizontal connector (width 8) splitting east toward the 16x8 bridge & west toward mossy ford
  { id: 'adv-path-fork-ew', minX: -22.0, maxX: 22.0, minZ: -58.0, maxZ: -50.0 },
  // Trail 1 (East, width 8): runs north across the 16x8 wooden bridge (x = 18) right into the 40x40 clearing
  { id: 'adv-path-east-bridge', minX: 14.0, maxX: 22.0, minZ: -96.0, maxZ: -50.0 },
  // Trail 2 (West, width 8): runs north across flat river stepping stones right into the 40x40 clearing
  { id: 'adv-path-west-ford', minX: -22.0, maxX: -14.0, minZ: -96.0, maxZ: -50.0 },
] as const;

/**
 * 4-unit-wide woodland trail linking the 40x40 clearing continuously to the 12x10 hidden grotto sanctuary.
 */
export const ADVENTURE_SECRET_TRAIL: readonly FootprintRect[] = [
  // North segment leaving the clearing (width 4)
  { id: 'adv-secret-trail-ns', minX: -9.0, maxX: -5.0, minZ: -134.0, maxZ: -116.0 },
  // West segment winding north of the collapsed wall toward the grotto (width 4)
  { id: 'adv-secret-trail-ew', minX: -34.0, maxX: -5.0, minZ: -134.0, maxZ: -130.0 },
  // Final north spur stepping directly up to the 12x10 secret grotto threshold at z = -138 (width 4)
  { id: 'adv-secret-trail-mouth', minX: -34.0, maxX: -30.0, minZ: -138.0, maxZ: -130.0 },
] as const;

export const ALL_ADVENTURE_PATHS: readonly FootprintRect[] = [
  ...ADVENTURE_FOREST_PATHS,
  ...ADVENTURE_SECRET_TRAIL,
];

/**
 * 3 monumental ancient stone ruins (#D9C8A8):
 * - Archway: 10 wide x 12 tall at (0, -93)
 * - Collapsed Wall: 16 long x 8 tall at (-21, -118)
 * - Ancient Tower Base: 10 x 10 x 12 tall at (18, -120)
 * All pairwise edge gaps >= 20.3 units (>= 12) and completely clear of all trails.
 */
export const ADVENTURE_RUINS: readonly AdventureRuinSpec[] = [
  {
    id: 'ruin-arch',
    name: 'Arche Ancienne',
    kind: 'arch',
    x: 0.0,
    z: -93.0,
    width: 10,
    depth: 4.2,
    height: 12,
    rotationY: 0,
  },
  {
    id: 'ruin-wall',
    name: 'Mur Partiellement Effondré',
    kind: 'wall',
    x: -21.0,
    z: -118.0,
    width: 4.2,
    depth: 16,
    height: 8,
    rotationY: 0,
  },
  {
    id: 'ruin-tower-base',
    name: 'Socle de Tour Ancienne',
    kind: 'tower',
    x: 18.0,
    z: -120.0,
    width: 10,
    depth: 10,
    height: 12,
    rotationY: 0,
  },
] as const;

/**
 * Strictly 10 towering rounded woodland trees (12 to 16 units tall, #6FA85B) framing the grand forest.
 */
export const ADVENTURE_TREES: readonly AdventureTreeSpec[] = [
  { id: 'adv-tree-1', x: -38.0, z: -54.0, height: 13.5, radius: 3.4, seed: 811 },
  { id: 'adv-tree-2', x: 38.0, z: -54.0, height: 14.8, radius: 3.4, seed: 821 },
  { id: 'adv-tree-3', x: -44.0, z: -88.0, height: 15.6, radius: 3.5, seed: 829 },
  { id: 'adv-tree-4', x: 42.0, z: -88.0, height: 13.2, radius: 3.4, seed: 839 },
  { id: 'adv-tree-5', x: -38.0, z: -110.0, height: 14.4, radius: 3.5, seed: 853 },
  { id: 'adv-tree-6', x: 38.0, z: -112.0, height: 15.2, radius: 3.5, seed: 863 },
  { id: 'adv-tree-7', x: -49.0, z: -136.0, height: 14.0, radius: 3.4, seed: 877 },
  { id: 'adv-tree-8', x: -18.0, z: -145.0, height: 15.8, radius: 3.6, seed: 883 },
  { id: 'adv-tree-9', x: 6.0, z: -144.0, height: 12.6, radius: 3.4, seed: 893 },
  { id: 'adv-tree-10', x: 36.0, z: -138.0, height: 14.6, radius: 3.5, seed: 907 },
] as const;

/**
 * 12 lush 4-unit-wide woodland bushes with subtle discrete wildflowers (#F2E4C9, #E8A0B4, #B8A6D9),
 * especially enveloping the 12x10 Secret Grotto and stream banks.
 */
export const ADVENTURE_BUSHES: readonly AdventureBushSpec[] = [
  { id: 'adv-bush-1', x: -29.0, z: -63.0, diameter: 4, radius: 2.0, hasFlowers: true, flowerTone: 'cream', seed: 901 },
  { id: 'adv-bush-2', x: 29.0, z: -63.0, diameter: 4, radius: 2.0, hasFlowers: true, flowerTone: 'lavender', seed: 907 },
  { id: 'adv-bush-3', x: -30.0, z: -82.0, diameter: 4, radius: 2.0, hasFlowers: false, flowerTone: 'cream', seed: 911 },
  { id: 'adv-bush-4', x: 30.0, z: -82.0, diameter: 4, radius: 2.0, hasFlowers: true, flowerTone: 'rose', seed: 919 },
  { id: 'adv-bush-5', x: -31.0, z: -119.0, diameter: 4, radius: 2.0, hasFlowers: true, flowerTone: 'cream', seed: 929 },
  { id: 'adv-bush-6', x: 30.0, z: -120.0, diameter: 4, radius: 2.0, hasFlowers: false, flowerTone: 'lavender', seed: 937 },
  // Lush vegetation enveloping the 12x10 Secret Grotto (-40..-28, -148..-138)
  { id: 'adv-bush-7', x: -24.5, z: -140.0, diameter: 4, radius: 2.0, hasFlowers: true, flowerTone: 'lavender', seed: 941 },
  { id: 'adv-bush-8', x: -26.0, z: -151.0, diameter: 4, radius: 2.0, hasFlowers: true, flowerTone: 'cream', seed: 947 },
  { id: 'adv-bush-9', x: -43.5, z: -144.5, diameter: 4, radius: 2.0, hasFlowers: true, flowerTone: 'rose', seed: 953 },
  { id: 'adv-bush-10', x: -42.0, z: -136.5, diameter: 4, radius: 2.0, hasFlowers: false, flowerTone: 'cream', seed: 967 },
  { id: 'adv-bush-11', x: -6.0, z: -142.0, diameter: 4, radius: 2.0, hasFlowers: true, flowerTone: 'cream', seed: 971 },
  { id: 'adv-bush-12', x: 24.0, z: -136.0, diameter: 4, radius: 2.0, hasFlowers: true, flowerTone: 'rose', seed: 977 },
] as const;

/**
 * 24 generous woodland fern clusters along stream banks, ancient ruin bases, and the hidden grotto trail.
 */
export const ADVENTURE_FERNS: readonly AdventureFernSpec[] = [
  { id: 'adv-fern-1', x: -9.5, z: -65.2, scale: 2.0, rotationY: 0.4 },
  { id: 'adv-fern-2', x: 7.5, z: -65.4, scale: 1.9, rotationY: 1.2 },
  { id: 'adv-fern-3', x: -25.5, z: -79.2, scale: 2.1, rotationY: 2.1 },
  { id: 'adv-fern-4', x: 5.5, z: -79.0, scale: 1.95, rotationY: 0.7 },
  { id: 'adv-fern-5', x: 26.5, z: -79.4, scale: 2.05, rotationY: 1.8 },
  { id: 'adv-fern-6', x: -8.5, z: -79.2, scale: 1.9, rotationY: 2.6 },
  { id: 'adv-fern-7', x: -25.2, z: -112.0, scale: 2.1, rotationY: 0.3 },
  { id: 'adv-fern-8', x: -25.5, z: -124.5, scale: 2.15, rotationY: 1.5 },
  { id: 'adv-fern-9', x: 10.5, z: -124.0, scale: 2.0, rotationY: 2.4 },
  { id: 'adv-fern-10', x: 25.0, z: -116.5, scale: 2.1, rotationY: 0.9 },
  { id: 'adv-fern-11', x: -6.8, z: -96.5, scale: 1.85, rotationY: 1.1 },
  { id: 'adv-fern-12', x: 6.8, z: -96.2, scale: 1.9, rotationY: 2.8 },
  // Ferns framing the 4-unit secret trail and 12x10 hidden grotto entrance
  { id: 'adv-fern-13', x: -14.0, z: -136.2, scale: 2.2, rotationY: 0.5 },
  { id: 'adv-fern-14', x: -22.0, z: -136.2, scale: 2.15, rotationY: 1.7 },
  { id: 'adv-fern-15', x: -27.5, z: -137.0, scale: 2.3, rotationY: 2.3 },
  { id: 'adv-fern-16', x: -37.2, z: -134.5, scale: 2.25, rotationY: 0.8 },
  { id: 'adv-fern-17', x: -26.5, z: -146.5, scale: 2.2, rotationY: 1.4 },
  { id: 'adv-fern-18', x: -41.5, z: -149.2, scale: 2.25, rotationY: 2.5 },
  { id: 'adv-fern-19', x: 36.0, z: -65.0, scale: 2.1, rotationY: 0.2 },
  { id: 'adv-fern-20', x: -38.0, z: -79.2, scale: 2.1, rotationY: 1.9 },
  { id: 'adv-fern-21', x: -36.5, z: -150.0, scale: 2.1, rotationY: 0.6 },
  { id: 'adv-fern-22', x: -16.0, z: -127.5, scale: 1.95, rotationY: 2.2 },
  { id: 'adv-fern-23', x: 11.5, z: -112.5, scale: 2.0, rotationY: 1.3 },
  { id: 'adv-fern-24', x: 35.0, z: -79.2, scale: 2.05, rotationY: 2.9 },
] as const;

/**
 * Validates that the grand Terres d'Aventure fit strictly north of Place Centrale (z in [-156, -40]),
 * maintain >= 12 units between all 3 ruins, keep all 8u forest trails & 4u secret trail unobstructed,
 * and keep all 10 trees, 4u bushes, 3 ruins, and 12x10 secret grotto free of overlaps.
 */
export function validateAdventureDistrict(): OverlapIssue[] {
  const issues: OverlapIssue[] = [];
  const { minX, maxX, minZ, maxZ, minRuinGap, secretGrotto } = ADVENTURE_CONFIG;

  const ruinRects = ADVENTURE_RUINS.map((r) =>
    getFootprintRect(r.id, r.x, r.z, r.width, r.depth, r.rotationY, 0),
  );
  const grottoRect = getFootprintRect(
    secretGrotto.id,
    secretGrotto.x,
    secretGrotto.z,
    secretGrotto.width,
    secretGrotto.depth,
    0,
    0,
  );

  // 1. All 3 ruins within bounds, off 8u stream, off trails, and >= 12 units apart
  for (let i = 0; i < ruinRects.length; i++) {
    const a = ruinRects[i];
    if (a.minX < minX || a.maxX > maxX || a.minZ < minZ || a.maxZ > maxZ) {
      issues.push({ a: a.id, b: 'adventure-terrain', reason: 'Ruin exceeds Adventure terrain' });
    }
    if (rectsOverlap(a, ADVENTURE_STREAM)) {
      issues.push({ a: a.id, b: ADVENTURE_STREAM.id, reason: 'Ruin overlaps forest stream' });
    }
    for (const path of ALL_ADVENTURE_PATHS) {
      if (rectsOverlap(a, path)) {
        issues.push({ a: a.id, b: path.id, reason: 'Ruin blocks a forest or secret trail' });
      }
    }
    for (let j = i + 1; j < ruinRects.length; j++) {
      const b = ruinRects[j];
      const gap = rectEdgeDistance(a, b);
      if (gap < minRuinGap) {
        issues.push({
          a: a.id,
          b: b.id,
          reason: `Ruins gap ${gap.toFixed(2)} is less than ${minRuinGap} units`,
        });
      }
    }
    if (rectsOverlap(a, grottoRect)) {
      issues.push({ a: a.id, b: grottoRect.id, reason: 'Ruin overlaps secret grotto' });
    }
  }

  // 2. Secret grotto within bounds, clear of stream & trails
  if (
    grottoRect.minX < minX ||
    grottoRect.maxX > maxX ||
    grottoRect.minZ < minZ ||
    grottoRect.maxZ > maxZ
  ) {
    issues.push({ a: grottoRect.id, b: 'adventure-terrain', reason: 'Secret grotto exceeds bounds' });
  }
  if (rectsOverlap(grottoRect, ADVENTURE_STREAM)) {
    issues.push({ a: grottoRect.id, b: ADVENTURE_STREAM.id, reason: 'Secret grotto overlaps stream' });
  }
  for (const path of ALL_ADVENTURE_PATHS) {
    if (rectsOverlap(grottoRect, path)) {
      issues.push({ a: grottoRect.id, b: path.id, reason: 'Secret grotto blocks trail' });
    }
  }

  // 3. Trees (10) & 4u bushes clear of ruins, grotto, stream, trails, and each other
  const foliageProps = [
    ...ADVENTURE_TREES.map((t) => ({ id: t.id, x: t.x, z: t.z, radius: t.radius })),
    ...ADVENTURE_BUSHES.map((b) => ({ id: b.id, x: b.x, z: b.z, radius: b.radius })),
  ];

  for (let i = 0; i < foliageProps.length; i++) {
    const p = foliageProps[i];
    if (
      p.x - p.radius < minX ||
      p.x + p.radius > maxX ||
      p.z - p.radius < minZ ||
      p.z + p.radius > maxZ
    ) {
      issues.push({ a: p.id, b: 'adventure-terrain', reason: 'Foliage exceeds Adventure terrain' });
    }
    if (circleOverlapsRect(p.x, p.z, p.radius, ADVENTURE_STREAM)) {
      issues.push({ a: p.id, b: ADVENTURE_STREAM.id, reason: 'Foliage overlaps forest stream' });
    }
    for (const r of [...ruinRects, grottoRect]) {
      if (circleOverlapsRect(p.x, p.z, p.radius, r)) {
        issues.push({ a: p.id, b: r.id, reason: 'Foliage overlaps ruin or secret grotto' });
      }
    }
    for (const path of ALL_ADVENTURE_PATHS) {
      if (circleOverlapsRect(p.x, p.z, p.radius, path)) {
        issues.push({ a: p.id, b: path.id, reason: 'Foliage blocks trail' });
      }
    }
    for (let j = i + 1; j < foliageProps.length; j++) {
      const q = foliageProps[j];
      if (Math.hypot(p.x - q.x, p.z - q.z) < p.radius + q.radius) {
        issues.push({ a: p.id, b: q.id, reason: 'Adventure foliage items overlap' });
      }
    }
  }

  return issues;
}
