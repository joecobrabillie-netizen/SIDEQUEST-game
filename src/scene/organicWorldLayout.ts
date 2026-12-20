import {
  BUILDINGS,
  BUSHES,
  MARKET_STALLS,
  TREES,
  WORLD_CONFIG,
  circleOverlapsRect,
  getFootprintRect,
  rectsOverlap,
  type FootprintRect,
  type OverlapIssue,
} from './layout';
import { EXPANDED_FOOTPRINTS } from './districtExpansionLayout';

export type OrganicDistrictId =
  | 'place-centrale'
  | 'artisan'
  | 'garden'
  | 'adventure'
  | 'lanterns';

export interface OrganicDistrictPlacement {
  id: OrganicDistrictId;
  name: string;
  /** Translation applied to the existing district THREE.Group on the XZ plane */
  offsetX: number;
  offsetZ: number;
  /** Local bounding rectangle before translation */
  localBounds: FootprintRect;
  /** World bounding rectangle after translation */
  worldBounds: FootprintRect;
  /** World center of the district */
  worldCenter: readonly [number, number];
  /** World coordinate where the incoming road meets the district's existing road entrance */
  roadEntryPoint: readonly [number, number] | null;
}

export type OrganicRoadSurface = 'cobble' | 'lantern-cobble' | 'garden-stone' | 'forest-trail';

export interface OrganicRoadSpec {
  id: string;
  name: string;
  surface: OrganicRoadSurface;
  width: number;
  /** Ordered XZ control points from start (Place Centrale exit or junction) to target district entry */
  controlPoints: ReadonlyArray<readonly [number, number]>;
  /** Start anchor on Place Centrale (or null for cross-country connector) */
  originExit: 'north' | 'south' | 'east' | 'west' | 'junction';
  targetDistrictId: OrganicDistrictId;
}

export interface ClockTowerSpec {
  id: string;
  name: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
}

export interface TavernLandmarkSpec {
  buildingId: string;
  name: string;
  signX: number;
  signZ: number;
  facingY: number;
}

function translateRect(id: string, rect: FootprintRect, dx: number, dz: number): FootprintRect {
  return {
    id,
    minX: rect.minX + dx,
    maxX: rect.maxX + dx,
    minZ: rect.minZ + dz,
    maxZ: rect.maxZ + dz,
  };
}

function makePlacement(
  id: OrganicDistrictId,
  name: string,
  localBounds: FootprintRect,
  offsetX: number,
  offsetZ: number,
  localEntry: readonly [number, number] | null,
): OrganicDistrictPlacement {
  const worldBounds = translateRect(id, localBounds, offsetX, offsetZ);
  return {
    id,
    name,
    offsetX,
    offsetZ,
    localBounds,
    worldBounds,
    worldCenter: [
      (worldBounds.minX + worldBounds.maxX) * 0.5,
      (worldBounds.minZ + worldBounds.maxZ) * 0.5,
    ],
    roadEntryPoint: localEntry ? [localEntry[0] + offsetX, localEntry[1] + offsetZ] : null,
  };
}

/**
 * Organic, asymmetric, non-circular placement of the 5 SIDEQUEST districts expanded to 2.5x.
 *
 * Every existing district core remains 100% untouched internally while its 2.5x architectural
 * expansion surrounds it cleanly with zero overlaps:
 * - Place Centrale:       200 x 200 ([-100..100] x [-100..100])
 * - Quartier des Artisans: 155 x 170, close East-Northeast (~86 u curving cobbled road)
 * - Cité des Lanternes:   290 x 260, medium West-Southwest (~136 u lantern-lit stone avenue)
 * - Jardin des Rencontres: 120 x 120, medium-long South-Southeast (~168 u sunlit promenade)
 * - Terres d'Aventure:    290 x 290, far North-Northwest (~198 u winding woodland trail)
 */
export const ORGANIC_DISTRICT_PLACEMENTS: Record<OrganicDistrictId, OrganicDistrictPlacement> = {
  'place-centrale': makePlacement(
    'place-centrale',
    'Place Centrale',
    EXPANDED_FOOTPRINTS['place-centrale'].expandedBounds,
    0,
    0,
    null,
  ),
  artisan: makePlacement(
    'artisan',
    'Quartier des Artisans',
    EXPANDED_FOOTPRINTS.artisan.expandedBounds,
    162.5,
    -58,
    [EXPANDED_FOOTPRINTS.artisan.expandedBounds.minX, 0],
  ),
  garden: makePlacement(
    'garden',
    'Jardin des Rencontres',
    EXPANDED_FOOTPRINTS.garden.expandedBounds,
    118,
    194,
    [0, EXPANDED_FOOTPRINTS.garden.expandedBounds.minZ],
  ),
  lanterns: makePlacement(
    'lanterns',
    'Cité des Lanternes',
    EXPANDED_FOOTPRINTS.lanterns.expandedBounds,
    -239,
    92,
    [EXPANDED_FOOTPRINTS.lanterns.expandedBounds.maxX, 0],
  ),
  adventure: makePlacement(
    'adventure',
    'Terres d’Aventure',
    EXPANDED_FOOTPRINTS.adventure.expandedBounds,
    -114,
    -297,
    [0, EXPANDED_FOOTPRINTS.adventure.expandedBounds.maxZ],
  ),
};

export const ORGANIC_DISTRICT_LIST: readonly OrganicDistrictPlacement[] = [
  ORGANIC_DISTRICT_PLACEMENTS['place-centrale'],
  ORGANIC_DISTRICT_PLACEMENTS.artisan,
  ORGANIC_DISTRICT_PLACEMENTS.garden,
  ORGANIC_DISTRICT_PLACEMENTS.lanterns,
  ORGANIC_DISTRICT_PLACEMENTS.adventure,
];

/**
 * Exact road exit coordinates at the perimeter of the 2.5x expanded 200x200 Place Centrale district.
 */
export const PLACE_CENTRALE_EXITS: Record<'north' | 'south' | 'east' | 'west', readonly [number, number]> = {
  north: [0, EXPANDED_FOOTPRINTS['place-centrale'].expandedBounds.minZ],
  south: [0, EXPANDED_FOOTPRINTS['place-centrale'].expandedBounds.maxZ],
  east: [EXPANDED_FOOTPRINTS['place-centrale'].expandedBounds.maxX, 0],
  west: [EXPANDED_FOOTPRINTS['place-centrale'].expandedBounds.minX, 0],
};

/**
 * 5 continuous curving roads of varied lengths and directions connecting the 2.5x expanded
 * Place Centrale seamlessly to every 2.5x district plus a scenic eastern countryside cross-lane.
 */
export const ORGANIC_ROADS: readonly OrganicRoadSpec[] = [
  {
    id: 'road-artisans',
    name: 'Route des Artisans',
    surface: 'cobble',
    width: 5.2,
    originExit: 'east',
    targetDistrictId: 'artisan',
    // Short ENE curving cobbled road (~86 units)
    controlPoints: [
      [99.5, 0],
      [114.0, -4.0],
      [130.0, -24.0],
      [144.0, -48.0],
      [156.5, -58.0],
    ],
  },
  {
    id: 'road-lanterns',
    name: 'Avenue des Lanternes',
    surface: 'lantern-cobble',
    width: 6.8,
    originExit: 'west',
    targetDistrictId: 'lanterns',
    // Medium WSW warm lantern-lined stone avenue (~136 units)
    controlPoints: [
      [-99.5, 0],
      [-120.0, 10.0],
      [-146.0, 38.0],
      [-170.0, 72.0],
      [-192.5, 92.0],
    ],
  },
  {
    id: 'road-garden',
    name: 'Promenade du Jardin',
    surface: 'garden-stone',
    width: 5.4,
    originExit: 'south',
    targetDistrictId: 'garden',
    // Medium-long SSE sunlit stone promenade (~168 units)
    controlPoints: [
      [0, 99.5],
      [14.0, 128.0],
      [48.0, 154.0],
      [88.0, 168.0],
      [112.0, 182.0],
      [118.0, 198.5],
    ],
  },
  {
    id: 'road-adventure',
    name: 'Sentier des Terres d’Aventure',
    surface: 'forest-trail',
    width: 7.2,
    originExit: 'north',
    targetDistrictId: 'adventure',
    // Long NNW winding woodland road (~198 units)
    controlPoints: [
      [0, -99.5],
      [-12.0, -134.0],
      [-44.0, -172.0],
      [-82.0, -206.0],
      [-106.0, -230.0],
      [-114.0, -250.5],
    ],
  },
  {
    id: 'road-orchard-link',
    name: 'Chemin des Vergers',
    surface: 'cobble',
    width: 4.4,
    originExit: 'junction',
    targetDistrictId: 'garden',
    // Scenic countryside lane linking Route des Artisans directly to Promenade du Jardin (~188 units)
    controlPoints: [
      [114.0, -4.0],
      [122.0, 48.0],
      [120.0, 118.0],
      [112.0, 182.0],
    ],
  },
];

/**
 * Iconic medieval Clock Tower (Tour de l'Horloge) positioned cleanly in the open SW perimeter
 * of Place Centrale (zero overlap with existing buildings, plaza, paths, stalls, or trees).
 */
export const CLOCK_TOWER_SPEC: ClockTowerSpec = {
  id: 'place-clock-tower',
  name: 'Tour de l’Horloge',
  x: -12.8,
  z: 19.6,
  width: 4.4,
  depth: 4.4,
  height: 14.2,
};

/**
 * Tavern landmark embellishments attached right beside existing bldg-e (Auberge / Taverne de la Fontaine).
 */
export const TAVERN_LANDMARK_SPEC: TavernLandmarkSpec = {
  buildingId: 'bldg-e',
  name: 'Taverne de la Fontaine',
  signX: 18.2,
  signZ: -10.8,
  facingY: -Math.PI / 2,
};

/**
 * Playable continuous open-world movement bounds enclosing all 5 2.5x expanded districts and every road.
 */
export const CONTINUOUS_WORLD_BOUNDS = {
  minX: -500,
  maxX: 330,
  minZ: -560,
  maxZ: 340,
} as const;

/**
 * Inviting initial village camera framing Place Centrale (Fountain, Clock Tower, Tavern,
 * Market stalls, AND the surrounding 2.5x expanded avenues, secondary houses, and plazas).
 */
export const INITIAL_PLACE_CENTRALE_VIEW = {
  position: [48, 34, 54] as const,
  target: [2.0, 2.2, 4.0] as const,
  fovDesktop: 44,
  fovMobilePortrait: 52,
  minDistance: 14,
  maxDistance: 460,
} as const;

export interface SampledRoadPoint {
  x: number;
  z: number;
  dirX: number;
  dirZ: number;
}

/**
 * Evaluates a smooth Catmull-Rom point between p1 and p2 at parameter t in [0, 1].
 */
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

/**
 * Samples a road's control points into a densely interpolated smooth polyline with unit tangents.
 */
export function sampleOrganicRoad(
  road: OrganicRoadSpec,
  subdivisionsPerSpan = 8,
): SampledRoadPoint[] {
  const pts = road.controlPoints;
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

/**
 * Computes total arc length along a sampled road curve.
 */
export function computeRoadLength(road: OrganicRoadSpec): number {
  const sampled = sampleOrganicRoad(road, 10);
  let total = 0;
  for (let i = 1; i < sampled.length; i++) {
    total += Math.hypot(sampled[i].x - sampled[i - 1].x, sampled[i].z - sampled[i - 1].z);
  }
  return total;
}

/**
 * Clamps player target coordinates inside the full continuous organic world.
 */
export function clampTargetToContinuousWorld(x: number, z: number): { x: number; z: number } {
  return {
    x: Math.max(CONTINUOUS_WORLD_BOUNDS.minX, Math.min(CONTINUOUS_WORLD_BOUNDS.maxX, x)),
    z: Math.max(CONTINUOUS_WORLD_BOUNDS.minZ, Math.min(CONTINUOUS_WORLD_BOUNDS.maxZ, z)),
  };
}

function pointToSegmentDistance(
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

/**
 * Passively resolves the human-readable area name for the player's current world position
 * (used strictly as an informative subtitle — never a clickable teleport menu).
 */
export function getCurrentAreaName(x: number, z: number): string {
  for (const district of ORGANIC_DISTRICT_LIST) {
    const b = district.worldBounds;
    if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) {
      return district.name;
    }
  }

  let closestRoadName: string | null = null;
  let closestDist = 14;
  for (const road of ORGANIC_ROADS) {
    const pts = road.controlPoints;
    for (let i = 1; i < pts.length; i++) {
      const d = pointToSegmentDistance(
        x,
        z,
        pts[i - 1][0],
        pts[i - 1][1],
        pts[i][0],
        pts[i][1],
      );
      if (d < closestDist) {
        closestDist = d;
        closestRoadName = road.name;
      }
    }
  }
  if (closestRoadName) return closestRoadName;

  return 'Vallée de SIDEQUEST';
}

/**
 * Validates the continuous organic world layout:
 * 1. Zero overlap between any pair of the 5 districts' world bounding boxes.
 * 2. Place Centrale is NOT at the center of a circle (varied distances & off-center global footprint).
 * 3. Every road leaving Place Centrale connects flush to its exit and target district's road entrance.
 * 4. Roads departing Place Centrale have genuinely varied lengths.
 * 5. Clock tower has zero overlap with Place Centrale buildings, plaza, paths, stalls, trees, or bushes.
 * 6. CONTINUOUS_WORLD_BOUNDS encloses all 5 districts and all road control points.
 */
export function validateOrganicWorldLayout(): OverlapIssue[] {
  const issues: OverlapIssue[] = [];

  // 1. District-to-district separation
  for (let i = 0; i < ORGANIC_DISTRICT_LIST.length; i++) {
    const a = ORGANIC_DISTRICT_LIST[i];
    for (let j = i + 1; j < ORGANIC_DISTRICT_LIST.length; j++) {
      const b = ORGANIC_DISTRICT_LIST[j];
      if (rectsOverlap(a.worldBounds, b.worldBounds)) {
        issues.push({
          a: a.id,
          b: b.id,
          reason: 'District world bounds overlap in organic layout',
        });
      }
    }
    if (
      a.worldBounds.minX < CONTINUOUS_WORLD_BOUNDS.minX ||
      a.worldBounds.maxX > CONTINUOUS_WORLD_BOUNDS.maxX ||
      a.worldBounds.minZ < CONTINUOUS_WORLD_BOUNDS.minZ ||
      a.worldBounds.maxZ > CONTINUOUS_WORLD_BOUNDS.maxZ
    ) {
      issues.push({
        a: a.id,
        b: 'continuous-world-bounds',
        reason: 'District extends outside CONTINUOUS_WORLD_BOUNDS',
      });
    }
  }

  // 2. Non-circular asymmetry check: outer district distances from Place Centrale must vary significantly
  const outerDistricts = ORGANIC_DISTRICT_LIST.filter((d) => d.id !== 'place-centrale');
  const dists = outerDistricts.map((d) => Math.hypot(d.worldCenter[0], d.worldCenter[1]));
  const minDist = Math.min(...dists);
  const maxDist = Math.max(...dists);
  if (maxDist - minDist < 40) {
    issues.push({
      a: 'place-centrale',
      b: 'outer-districts',
      reason: `Outer districts look circular (distance spread ${(maxDist - minDist).toFixed(1)} < 40)`,
    });
  }

  // Place Centrale must not sit at the geometric center of the world's bounding box
  const globalMinX = Math.min(...ORGANIC_DISTRICT_LIST.map((d) => d.worldBounds.minX));
  const globalMaxX = Math.max(...ORGANIC_DISTRICT_LIST.map((d) => d.worldBounds.maxX));
  const globalMinZ = Math.min(...ORGANIC_DISTRICT_LIST.map((d) => d.worldBounds.minZ));
  const globalMaxZ = Math.max(...ORGANIC_DISTRICT_LIST.map((d) => d.worldBounds.maxZ));
  const globalMidX = (globalMinX + globalMaxX) * 0.5;
  const globalMidZ = (globalMinZ + globalMaxZ) * 0.5;
  if (Math.hypot(globalMidX, globalMidZ) < 25) {
    issues.push({
      a: 'place-centrale',
      b: 'world-center',
      reason: 'Place Centrale is too close to the geometric center of the world',
    });
  }

  // 3. Road continuity checks
  const plazaLengths: number[] = [];
  for (const road of ORGANIC_ROADS) {
    const start = road.controlPoints[0];
    const end = road.controlPoints[road.controlPoints.length - 1];
    if (road.originExit !== 'junction') {
      const exit = PLACE_CENTRALE_EXITS[road.originExit];
      const startErr = Math.hypot(start[0] - exit[0], start[1] - exit[1]);
      if (startErr > 1.0) {
        issues.push({
          a: road.id,
          b: `place-exit-${road.originExit}`,
          reason: `Road start gap ${startErr.toFixed(2)} > 1.0`,
        });
      }
      const target = ORGANIC_DISTRICT_PLACEMENTS[road.targetDistrictId];
      if (target.roadEntryPoint) {
        const endErr = Math.hypot(
          end[0] - target.roadEntryPoint[0],
          end[1] - target.roadEntryPoint[1],
        );
        if (endErr > 1.0) {
          issues.push({
            a: road.id,
            b: target.id,
            reason: `Road end gap ${endErr.toFixed(2)} > 1.0`,
          });
        }
      }
      plazaLengths.push(computeRoadLength(road));
    }

    for (const [px, pz] of road.controlPoints) {
      if (
        px < CONTINUOUS_WORLD_BOUNDS.minX ||
        px > CONTINUOUS_WORLD_BOUNDS.maxX ||
        pz < CONTINUOUS_WORLD_BOUNDS.minZ ||
        pz > CONTINUOUS_WORLD_BOUNDS.maxZ
      ) {
        issues.push({
          a: road.id,
          b: 'continuous-world-bounds',
          reason: 'Road waypoint outside world bounds',
        });
      }
    }
  }

  // Ensure the 4 roads leaving Place Centrale have genuinely varied lengths (spread >= 40 units)
  if (plazaLengths.length < 4 || Math.max(...plazaLengths) - Math.min(...plazaLengths) < 40) {
    issues.push({
      a: 'organic-roads',
      b: 'place-centrale',
      reason: 'Roads departing Place Centrale must have varied lengths',
    });
  }

  // 4. Clock tower clearance on Place Centrale
  const clockRect = getFootprintRect(
    CLOCK_TOWER_SPEC.id,
    CLOCK_TOWER_SPEC.x,
    CLOCK_TOWER_SPEC.z,
    CLOCK_TOWER_SPEC.width,
    CLOCK_TOWER_SPEC.depth,
    0,
    0.35,
  );
  const plazaRect: FootprintRect = {
    id: 'plaza',
    minX: -WORLD_CONFIG.plazaHalf,
    maxX: WORLD_CONFIG.plazaHalf,
    minZ: -WORLD_CONFIG.plazaHalf,
    maxZ: WORLD_CONFIG.plazaHalf,
  };
  if (rectsOverlap(clockRect, plazaRect)) {
    issues.push({ a: CLOCK_TOWER_SPEC.id, b: 'plaza', reason: 'Clock tower overlaps plaza' });
  }
  const southPathRect: FootprintRect = {
    id: 'path-south',
    minX: -WORLD_CONFIG.pathHalfWidth,
    maxX: WORLD_CONFIG.pathHalfWidth,
    minZ: WORLD_CONFIG.plazaHalf,
    maxZ: WORLD_CONFIG.terrainHalf,
  };
  if (rectsOverlap(clockRect, southPathRect)) {
    issues.push({ a: CLOCK_TOWER_SPEC.id, b: 'path-south', reason: 'Clock tower blocks south path' });
  }
  for (const b of BUILDINGS) {
    const br = getFootprintRect(b.id, b.x, b.z, b.width, b.depth, b.rotationY, 0.3);
    if (rectsOverlap(clockRect, br)) {
      issues.push({ a: CLOCK_TOWER_SPEC.id, b: b.id, reason: 'Clock tower overlaps building' });
    }
  }
  for (const s of MARKET_STALLS) {
    const sr = getFootprintRect(s.id, s.x, s.z, s.width, s.depth, s.rotationY, 0.2);
    if (rectsOverlap(clockRect, sr)) {
      issues.push({ a: CLOCK_TOWER_SPEC.id, b: s.id, reason: 'Clock tower overlaps market stall' });
    }
  }
  for (const t of TREES) {
    if (circleOverlapsRect(t.x, t.z, t.canopyRadius * 0.85, clockRect)) {
      issues.push({ a: CLOCK_TOWER_SPEC.id, b: t.id, reason: 'Clock tower overlaps tree' });
    }
  }
  for (const bush of BUSHES) {
    if (circleOverlapsRect(bush.x, bush.z, 1.4, clockRect)) {
      issues.push({ a: CLOCK_TOWER_SPEC.id, b: bush.id, reason: 'Clock tower overlaps bush' });
    }
  }

  return issues;
}
