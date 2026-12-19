import {
  BUILDINGS as PLAZA_BUILDINGS,
  WORLD_CONFIG,
  getFootprintRect,
  rectsOverlap,
  circleOverlapsRect,
  type FootprintRect,
  type OverlapIssue,
  type PointPropSpec,
  type FlowerPotSpec,
  type TreeSpec,
  type BushSpec,
} from './layout';

export type ArtisanRoofTone = 'lavender' | 'rose';

export type WorkshopCraft = 'menuiserie' | 'forge' | 'tissage' | 'poterie';

export interface WorkshopSpec {
  id: string;
  name: string;
  craft: WorkshopCraft;
  x: number;
  z: number;
  rotationY: number;
  width: number;
  depth: number;
  wallHeight: number;
  roofHeight: number;
  roofTone: ArtisanRoofTone;
}

export interface ArtisanStallSpec {
  id: string;
  name: string;
  craft: 'menuiserie' | 'tissage' | 'poterie';
  x: number;
  z: number;
  rotationY: number;
  width: number;
  depth: number;
  awningTone: 'lavender' | 'rose';
}

export interface OutdoorWorkshopSpec {
  id: string;
  name: string;
  craft: 'menuiserie' | 'forge';
  x: number;
  z: number;
  rotationY: number;
  width: number;
  depth: number;
}

export const ARTISAN_CONFIG = {
  /** East terrain extension starts flush at x = 40 (east edge of the 80x80 Central Plaza plot) */
  terrainMinX: WORLD_CONFIG.terrainHalf, // 40
  terrainMaxX: 102,
  terrainHalfZ: 34,
  /** Main stone road continues from x = 40 along z in [-2, 2] into the Artisan Square */
  roadStartX: WORLD_CONFIG.terrainHalf, // 40
  roadEndX: 90,
  roadWidth: WORLD_CONFIG.pathWidth, // 4
  /** Central Artisan cobbled square */
  squareMinX: 56,
  squareMaxX: 80,
  squareMinZ: -9,
  squareMaxZ: 9,
  /** Workshop dimensions (strictly 8 x 6 units) */
  workshopWidth: 8,
  workshopDepth: 6,
  /** Minimum clear distance between buildings */
  minBuildingGap: 8,
  /** Forge chimney smoke particle count */
  forgeSmokeCount: 5,
  /** Camera preset framing the Artisan Quarter and its link to the Central Plaza */
  cameraPreset: {
    id: 'artisan' as const,
    label: 'Quartier Artisans',
    position: [106, 44, 42] as [number, number, number],
    target: [67, 1.5, 0] as [number, number, number],
  },
} as const;

/**
 * 4 identifiable medieval workshops of strictly 8 x 6 units:
 * menuiserie, forge, tissage, poterie.
 * Pairwise gaps:
 *  - X gap between west pair (x in [52,60]) and east pair (x in [74,82]): 14 units (>= 8)
 *  - Z gap between north pair (z in [-18,-12]) and south pair (z in [12,18]): 24 units (>= 8)
 *  - X gap from Central Plaza eastern buildings (maxX = 26.8): 25.2 units (>= 8)
 */
export const ARTISAN_WORKSHOPS: readonly WorkshopSpec[] = [
  {
    id: 'workshop-menuiserie',
    name: 'Menuiserie',
    craft: 'menuiserie',
    x: 56,
    z: -15,
    rotationY: 0, // Faces +Z (south toward Artisan Square)
    width: ARTISAN_CONFIG.workshopWidth,
    depth: ARTISAN_CONFIG.workshopDepth,
    wallHeight: 4.8,
    roofHeight: 3.4,
    roofTone: 'lavender',
  },
  {
    id: 'workshop-forge',
    name: 'Forge',
    craft: 'forge',
    x: 78,
    z: -15,
    rotationY: 0, // Faces +Z (south toward Artisan Square)
    width: ARTISAN_CONFIG.workshopWidth,
    depth: ARTISAN_CONFIG.workshopDepth,
    wallHeight: 4.9,
    roofHeight: 3.5,
    roofTone: 'rose',
  },
  {
    id: 'workshop-tissage',
    name: 'Atelier de Tissage',
    craft: 'tissage',
    x: 56,
    z: 15,
    rotationY: Math.PI, // Faces -Z (north toward Artisan Square)
    width: ARTISAN_CONFIG.workshopWidth,
    depth: ARTISAN_CONFIG.workshopDepth,
    wallHeight: 4.8,
    roofHeight: 3.4,
    roofTone: 'rose',
  },
  {
    id: 'workshop-poterie',
    name: 'Atelier de Poterie',
    craft: 'poterie',
    x: 78,
    z: 15,
    rotationY: Math.PI, // Faces -Z (north toward Artisan Square)
    width: ARTISAN_CONFIG.workshopWidth,
    depth: ARTISAN_CONFIG.workshopDepth,
    wallHeight: 4.7,
    roofHeight: 3.3,
    roofTone: 'lavender',
  },
] as const;

/**
 * 3 artisan market stalls (échoppes) with wooden counters and hanging wooden signs.
 */
export const ARTISAN_STALLS: readonly ArtisanStallSpec[] = [
  {
    id: 'artisan-stall-menuiserie',
    name: 'Échoppe du Menuisier',
    craft: 'menuiserie',
    x: 61.5,
    z: -5.8,
    rotationY: 0,
    width: 4.2,
    depth: 2.4,
    awningTone: 'lavender',
  },
  {
    id: 'artisan-stall-tissage',
    name: 'Échoppe du Tisserand',
    craft: 'tissage',
    x: 61.5,
    z: 5.8,
    rotationY: Math.PI,
    width: 4.2,
    depth: 2.4,
    awningTone: 'rose',
  },
  {
    id: 'artisan-stall-poterie',
    name: 'Échoppe du Potier',
    craft: 'poterie',
    x: 73.5,
    z: 5.8,
    rotationY: Math.PI,
    width: 4.2,
    depth: 2.4,
    awningTone: 'lavender',
  },
] as const;

/**
 * 2 outdoor work areas with workbenches, tools, and raw materials.
 */
export const OUTDOOR_WORKSHOPS: readonly OutdoorWorkshopSpec[] = [
  {
    id: 'outdoor-carpentry',
    name: 'Établi extérieur de Menuiserie',
    craft: 'menuiserie',
    x: 47.2,
    z: -14.8,
    rotationY: 0,
    width: 4.4,
    depth: 3.4,
  },
  {
    id: 'outdoor-smithy',
    name: 'Aire extérieure de Forge',
    craft: 'forge',
    x: 73.5,
    z: -5.8,
    rotationY: 0,
    width: 4.4,
    depth: 3.0,
  },
] as const;

/**
 * 6 golden lanterns (#D9A441) visually linking the East road entrance and Artisan Square.
 */
export const ARTISAN_LANTERNS: readonly PointPropSpec[] = [
  { id: 'artisan-lantern-entry-n', x: 45.0, z: -3.2, rotationY: -Math.PI / 2, radius: 0.55 },
  { id: 'artisan-lantern-entry-s', x: 45.0, z: 3.2, rotationY: Math.PI / 2, radius: 0.55 },
  { id: 'artisan-lantern-nw', x: 56.8, z: -8.2, rotationY: Math.PI / 4, radius: 0.55 },
  { id: 'artisan-lantern-ne', x: 79.2, z: -8.2, rotationY: (3 * Math.PI) / 4, radius: 0.55 },
  { id: 'artisan-lantern-sw', x: 56.8, z: 8.2, rotationY: -Math.PI / 4, radius: 0.55 },
  { id: 'artisan-lantern-se', x: 79.2, z: 8.2, rotationY: -(3 * Math.PI) / 4, radius: 0.55 },
] as const;

/**
 * Flower pots in dusty rose (#E8A0B4) and warm cream (#F2E4C9).
 */
export const ARTISAN_FLOWER_POTS: readonly FlowerPotSpec[] = [
  { id: 'artisan-pot-1', x: 52.8, z: -11.1, rotationY: 0.2, radius: 0.5, flowerTone: 'rose', scale: 0.95 },
  { id: 'artisan-pot-2', x: 59.2, z: -11.1, rotationY: 1.1, radius: 0.5, flowerTone: 'cream', scale: 0.95 },
  { id: 'artisan-pot-3', x: 74.8, z: -11.1, rotationY: 0.7, radius: 0.5, flowerTone: 'cream', scale: 0.95 },
  { id: 'artisan-pot-4', x: 81.2, z: -11.1, rotationY: 2.0, radius: 0.5, flowerTone: 'rose', scale: 0.95 },
  { id: 'artisan-pot-5', x: 52.8, z: 11.1, rotationY: 1.4, radius: 0.5, flowerTone: 'mixed', scale: 0.95 },
  { id: 'artisan-pot-6', x: 59.2, z: 11.1, rotationY: 2.5, radius: 0.5, flowerTone: 'rose', scale: 0.95 },
  { id: 'artisan-pot-7', x: 74.8, z: 11.1, rotationY: 0.4, radius: 0.5, flowerTone: 'cream', scale: 0.95 },
  { id: 'artisan-pot-8', x: 81.2, z: 11.1, rotationY: 1.8, radius: 0.5, flowerTone: 'mixed', scale: 0.95 },
] as const;

/**
 * 6 rounded stylized trees (#6FA85B) bridging the meadow to the Place Centrale and framing the Artisan Quarter.
 */
export const ARTISAN_TREES: readonly TreeSpec[] = [
  { id: 'artisan-tree-1', x: 46.5, z: -24.5, scale: 1.08, canopyRadius: 3.4, seed: 211 },
  { id: 'artisan-tree-2', x: 46.8, z: 10.2, scale: 1.02, canopyRadius: 3.2, seed: 223 },
  { id: 'artisan-tree-3', x: 67.0, z: -25.0, scale: 1.12, canopyRadius: 3.5, seed: 239 },
  { id: 'artisan-tree-4', x: 91.5, z: -22.5, scale: 1.06, canopyRadius: 3.4, seed: 251 },
  { id: 'artisan-tree-5', x: 93.0, z: 11.5, scale: 1.1, canopyRadius: 3.5, seed: 263 },
  { id: 'artisan-tree-6', x: 67.0, z: 25.5, scale: 1.04, canopyRadius: 3.3, seed: 277 },
] as const;

/**
 * Rounded bushes linking the greenery smoothly from x = 40 into the Artisan Quarter.
 */
export const ARTISAN_BUSHES: readonly BushSpec[] = [
  { id: 'artisan-bush-1', x: 42.5, z: -7.5, scale: 1.0, seed: 301 },
  { id: 'artisan-bush-2', x: 42.8, z: 7.2, scale: 0.95, seed: 307 },
  { id: 'artisan-bush-3', x: 51.0, z: -22.0, scale: 1.05, seed: 313 },
  { id: 'artisan-bush-4', x: 65.5, z: -18.5, scale: 0.9, seed: 319 },
  { id: 'artisan-bush-5', x: 86.5, z: -15.5, scale: 1.05, seed: 325 },
  { id: 'artisan-bush-6', x: 88.0, z: -6.5, scale: 0.95, seed: 331 },
  { id: 'artisan-bush-7', x: 88.0, z: 6.5, scale: 1.0, seed: 337 },
  { id: 'artisan-bush-8', x: 86.5, z: 17.0, scale: 1.05, seed: 343 },
  { id: 'artisan-bush-9', x: 67.5, z: 19.2, scale: 0.9, seed: 349 },
  { id: 'artisan-bush-10', x: 49.5, z: 21.5, scale: 1.0, seed: 355 },
  { id: 'artisan-bush-11', x: 42.2, z: -19.5, scale: 0.95, seed: 361 },
  { id: 'artisan-bush-12', x: 42.5, z: 18.5, scale: 0.9, seed: 367 },
] as const;

/**
 * Computes minimum Euclidean edge-to-edge distance between two axis-aligned rectangles.
 */
export function rectEdgeDistance(a: FootprintRect, b: FootprintRect): number {
  const dx = Math.max(0, Math.max(a.minX - b.maxX, b.minX - a.maxX));
  const dz = Math.max(0, Math.max(a.minZ - b.maxZ, b.minZ - a.maxZ));
  return Math.hypot(dx, dz);
}

/**
 * Validates that the Artisan Quarter has zero overlaps, >= 8 units spacing between
 * all workshops (and between workshops and Central Plaza buildings), clear paths,
 * and stays cleanly inside the east terrain extension.
 */
export function validateArtisanDistrict(): OverlapIssue[] {
  const issues: OverlapIssue[] = [];
  const { terrainMinX, terrainMaxX, terrainHalfZ, roadStartX, roadEndX, roadWidth, minBuildingGap } =
    ARTISAN_CONFIG;

  const mainRoadRect: FootprintRect = {
    id: 'artisan-main-road',
    minX: roadStartX,
    maxX: roadEndX,
    minZ: -roadWidth * 0.5,
    maxZ: roadWidth * 0.5,
  };

  const workshopRects = ARTISAN_WORKSHOPS.map((w) =>
    getFootprintRect(w.id, w.x, w.z, w.width, w.depth, w.rotationY, 0),
  );
  const plazaBuildingRects = PLAZA_BUILDINGS.map((b) =>
    getFootprintRect(b.id, b.x, b.z, b.width, b.depth, b.rotationY, 0),
  );

  // 1. Workshop bounds, road clearance, pairwise >= 8-unit spacing, and separation from Place Centrale
  for (let i = 0; i < workshopRects.length; i++) {
    const a = workshopRects[i];
    if (
      a.minX < terrainMinX ||
      a.maxX > terrainMaxX ||
      a.minZ < -terrainHalfZ ||
      a.maxZ > terrainHalfZ
    ) {
      issues.push({ a: a.id, b: 'artisan-terrain', reason: 'Workshop exceeds east district bounds' });
    }
    if (rectsOverlap(a, mainRoadRect)) {
      issues.push({ a: a.id, b: mainRoadRect.id, reason: 'Workshop blocks main east road' });
    }
    for (let j = i + 1; j < workshopRects.length; j++) {
      const b = workshopRects[j];
      const gap = rectEdgeDistance(a, b);
      if (gap < minBuildingGap) {
        issues.push({
          a: a.id,
          b: b.id,
          reason: `Workshops gap ${gap.toFixed(2)} is less than ${minBuildingGap} units`,
        });
      }
    }
    for (const pb of plazaBuildingRects) {
      const gap = rectEdgeDistance(a, pb);
      if (gap < minBuildingGap) {
        issues.push({
          a: a.id,
          b: pb.id,
          reason: `Workshop too close to existing plaza building (${gap.toFixed(2)} units)`,
        });
      }
    }
  }

  // 2. Stalls & outdoor workshops vs main road, workshops, and each other
  const stallRects = ARTISAN_STALLS.map((s) =>
    getFootprintRect(s.id, s.x, s.z, s.width, s.depth, s.rotationY, 0.2),
  );
  const outdoorRects = OUTDOOR_WORKSHOPS.map((o) =>
    getFootprintRect(o.id, o.x, o.z, o.width, o.depth, o.rotationY, 0.2),
  );
  const subStructures = [...stallRects, ...outdoorRects];

  for (let i = 0; i < subStructures.length; i++) {
    const s = subStructures[i];
    if (rectsOverlap(s, mainRoadRect)) {
      issues.push({ a: s.id, b: mainRoadRect.id, reason: 'Structure blocks main east road' });
    }
    for (const wr of workshopRects) {
      if (rectsOverlap(s, wr)) {
        issues.push({ a: s.id, b: wr.id, reason: 'Structure overlaps workshop' });
      }
    }
    for (let j = i + 1; j < subStructures.length; j++) {
      if (rectsOverlap(s, subStructures[j])) {
        issues.push({ a: s.id, b: subStructures[j].id, reason: 'Stalls/outdoor areas overlap' });
      }
    }
  }

  // 3. Point props (lanterns, flower pots) vs workshops, stalls, outdoor areas, and each other
  const props: PointPropSpec[] = [...ARTISAN_LANTERNS, ...ARTISAN_FLOWER_POTS];
  for (let i = 0; i < props.length; i++) {
    const p = props[i];
    if (circleOverlapsRect(p.x, p.z, p.radius, mainRoadRect)) {
      issues.push({ a: p.id, b: mainRoadRect.id, reason: 'Prop overlaps main east road' });
    }
    for (const wr of workshopRects) {
      if (circleOverlapsRect(p.x, p.z, p.radius, wr)) {
        issues.push({ a: p.id, b: wr.id, reason: 'Prop overlaps workshop' });
      }
    }
    for (const sr of subStructures) {
      if (circleOverlapsRect(p.x, p.z, p.radius, sr)) {
        issues.push({ a: p.id, b: sr.id, reason: 'Prop overlaps stall or outdoor workshop' });
      }
    }
    for (let j = i + 1; j < props.length; j++) {
      const q = props[j];
      if (Math.hypot(p.x - q.x, p.z - q.z) < p.radius + q.radius) {
        issues.push({ a: p.id, b: q.id, reason: 'Props overlap' });
      }
    }
  }

  // 4. Trees vs workshops, subStructures, main road, and each other
  for (let i = 0; i < ARTISAN_TREES.length; i++) {
    const t = ARTISAN_TREES[i];
    if (circleOverlapsRect(t.x, t.z, t.canopyRadius * 0.75, mainRoadRect)) {
      issues.push({ a: t.id, b: mainRoadRect.id, reason: 'Tree overlaps east road' });
    }
    for (const wr of workshopRects) {
      if (circleOverlapsRect(t.x, t.z, t.canopyRadius * 0.85, wr)) {
        issues.push({ a: t.id, b: wr.id, reason: 'Tree overlaps workshop' });
      }
    }
    for (const sr of subStructures) {
      if (circleOverlapsRect(t.x, t.z, t.canopyRadius * 0.8, sr)) {
        issues.push({ a: t.id, b: sr.id, reason: 'Tree overlaps stall or outdoor area' });
      }
    }
    for (let j = i + 1; j < ARTISAN_TREES.length; j++) {
      const u = ARTISAN_TREES[j];
      if (Math.hypot(t.x - u.x, t.z - u.z) < t.canopyRadius + u.canopyRadius) {
        issues.push({ a: t.id, b: u.id, reason: 'Artisan trees overlap' });
      }
    }
  }

  return issues;
}
