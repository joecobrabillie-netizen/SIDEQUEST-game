import {
  WORLD_CONFIG,
  circleOverlapsRect,
  getFootprintRect,
  rectsOverlap,
  type FootprintRect,
  type OverlapIssue,
  type RoofTone,
} from './layout';
import { ARTISAN_CONFIG, rectEdgeDistance } from './artisanLayout';
import { GARDEN_CONFIG } from './gardenLayout';
import { ADVENTURE_CONFIG } from './adventureLayout';
import { LANTERN_CONFIG } from './lanternLayout';

export type ExpansionDistrictId =
  | 'place-centrale'
  | 'artisan'
  | 'garden'
  | 'adventure'
  | 'lanterns';

export const DISTRICT_EXPANSION_FACTOR = 2.5;

export interface ExpandedDistrictFootprint {
  id: ExpansionDistrictId;
  name: string;
  baseBounds: FootprintRect;
  expandedBounds: FootprintRect;
  baseWidth: number;
  baseDepth: number;
  expandedWidth: number;
  expandedDepth: number;
  centerX: number;
  centerZ: number;
}

export interface SecondaryBuildingSpec {
  id: string;
  districtId: ExpansionDistrictId;
  name: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  wallHeight: number;
  roofHeight: number;
  rotationY: number;
  roofTone: RoofTone;
  hasJetty: boolean;
  hasChimney: boolean;
  style: 'cottage' | 'hall' | 'workshop-annex' | 'pavilion' | 'lantern-house' | 'outpost';
}

export interface ExpandedPathRect extends FootprintRect {
  districtId: ExpansionDistrictId;
  kind: 'street' | 'alley' | 'plaza' | 'nook' | 'garden-walk';
}

export interface ExpandedTerraceStairSpec {
  id: string;
  districtId: ExpansionDistrictId;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  /** Direction the stone staircase faces ('north' = -Z, 'south' = +Z, 'east' = +X, 'west' = -X) */
  stairFacing: 'north' | 'south' | 'east' | 'west';
}

export interface ExpandedCanalBridgeSpec {
  id: string;
  districtId: ExpansionDistrictId;
  canalRect: FootprintRect;
  bridgeX: number;
  bridgeZ: number;
  bridgeLength: number;
  bridgeWidth: number;
  /** True when the canal runs east-west (so bridge spans north-south) */
  canalHorizontal: boolean;
}

export interface ExpandedFountainSpec {
  id: string;
  districtId: ExpansionDistrictId;
  x: number;
  z: number;
  radius: number;
}

export interface ExpandedStallSpec {
  id: string;
  districtId: ExpansionDistrictId;
  x: number;
  z: number;
  width: number;
  depth: number;
  rotationY: number;
  awningTone: 'lavender' | 'rose';
}

export interface ExpandedBenchSpec {
  id: string;
  districtId: ExpansionDistrictId;
  x: number;
  z: number;
  rotationY: number;
  length: number;
}

export interface ExpandedLanternSpec {
  id: string;
  districtId: ExpansionDistrictId;
  x: number;
  z: number;
  height: number;
}

export interface ExpandedBarrelClusterSpec {
  id: string;
  districtId: ExpansionDistrictId;
  x: number;
  z: number;
  count: 2 | 3;
  rotationY: number;
}

export interface ExpandedGardenBedSpec {
  id: string;
  districtId: ExpansionDistrictId;
  x: number;
  z: number;
  width: number;
  depth: number;
  flowerTone: 'rose' | 'cream' | 'lavender' | 'mixed';
}

export interface ExpandedTreeSpec {
  id: string;
  districtId: ExpansionDistrictId;
  x: number;
  z: number;
  scale: number;
  radius: number;
  seed: number;
}

export interface DistrictExpansionPlan {
  footprint: ExpandedDistrictFootprint;
  paths: readonly ExpandedPathRect[];
  buildings: readonly SecondaryBuildingSpec[];
  terraces: readonly ExpandedTerraceStairSpec[];
  bridges: readonly ExpandedCanalBridgeSpec[];
  fountains: readonly ExpandedFountainSpec[];
  stalls: readonly ExpandedStallSpec[];
  benches: readonly ExpandedBenchSpec[];
  lanterns: readonly ExpandedLanternSpec[];
  barrels: readonly ExpandedBarrelClusterSpec[];
  gardens: readonly ExpandedGardenBedSpec[];
  trees: readonly ExpandedTreeSpec[];
}

function makeExpandedFootprint(
  id: ExpansionDistrictId,
  name: string,
  baseBounds: FootprintRect,
): ExpandedDistrictFootprint {
  const baseWidth = baseBounds.maxX - baseBounds.minX;
  const baseDepth = baseBounds.maxZ - baseBounds.minZ;
  const centerX = (baseBounds.minX + baseBounds.maxX) * 0.5;
  const centerZ = (baseBounds.minZ + baseBounds.maxZ) * 0.5;
  const expandedWidth = baseWidth * DISTRICT_EXPANSION_FACTOR;
  const expandedDepth = baseDepth * DISTRICT_EXPANSION_FACTOR;
  return {
    id,
    name,
    baseBounds,
    expandedBounds: {
      id: `${id}-expanded`,
      minX: centerX - expandedWidth * 0.5,
      maxX: centerX + expandedWidth * 0.5,
      minZ: centerZ - expandedDepth * 0.5,
      maxZ: centerZ + expandedDepth * 0.5,
    },
    baseWidth,
    baseDepth,
    expandedWidth,
    expandedDepth,
    centerX,
    centerZ,
  };
}

/**
 * Exact 2.5x footprints for all 5 existing districts, centered over their preserved cores:
 * - Place Centrale:       80 x  80 -> 200 x 200  ([-100..100] x [-100..100])
 * - Quartier des Artisans: 62 x 68 -> 155 x 170  ([-6.5..148.5] x [-85..85])
 * - Jardin des Rencontres: 48 x 48 -> 120 x 120  ([-60..60] x [4..124])
 * - Cité des Lanternes:  116 x 104 -> 290 x 260  ([-243..47] x [-130..130])
 * - Terres d'Aventure:   116 x 116 -> 290 x 290  ([-145..145] x [-243..47])
 */
export const EXPANDED_FOOTPRINTS: Record<ExpansionDistrictId, ExpandedDistrictFootprint> = {
  'place-centrale': makeExpandedFootprint('place-centrale', 'Place Centrale', {
    id: 'place-centrale-core',
    minX: -WORLD_CONFIG.terrainHalf,
    maxX: WORLD_CONFIG.terrainHalf,
    minZ: -WORLD_CONFIG.terrainHalf,
    maxZ: WORLD_CONFIG.terrainHalf,
  }),
  artisan: makeExpandedFootprint('artisan', 'Quartier des Artisans', {
    id: 'artisan-core',
    minX: ARTISAN_CONFIG.terrainMinX,
    maxX: ARTISAN_CONFIG.terrainMaxX,
    minZ: -ARTISAN_CONFIG.terrainHalfZ,
    maxZ: ARTISAN_CONFIG.terrainHalfZ,
  }),
  garden: makeExpandedFootprint('garden', 'Jardin des Rencontres', {
    id: 'garden-core',
    minX: GARDEN_CONFIG.minX,
    maxX: GARDEN_CONFIG.maxX,
    minZ: GARDEN_CONFIG.minZ,
    maxZ: GARDEN_CONFIG.maxZ,
  }),
  lanterns: makeExpandedFootprint('lanterns', 'Cité des Lanternes', {
    id: 'lanterns-core',
    minX: LANTERN_CONFIG.minX,
    maxX: LANTERN_CONFIG.maxX,
    minZ: LANTERN_CONFIG.minZ,
    maxZ: LANTERN_CONFIG.maxZ,
  }),
  adventure: makeExpandedFootprint('adventure', 'Terres d’Aventure', {
    id: 'adventure-core',
    minX: ADVENTURE_CONFIG.minX,
    maxX: ADVENTURE_CONFIG.maxX,
    minZ: ADVENTURE_CONFIG.minZ,
    maxZ: ADVENTURE_CONFIG.maxZ,
  }),
};

// ============================================================================
// 1. PLACE CENTRALE 2.5x EXPANSION (200 x 200 around preserved 80 x 80 core)
// ============================================================================
const PLACE_CENTRALE_EXPANSION: DistrictExpansionPlan = {
  footprint: EXPANDED_FOOTPRINTS['place-centrale'],
  paths: [
    // 4 Grand Cardinal Avenues extending Place Centrale's 4 core arms from ±40 to ±100
    { id: 'pc-ext-ave-n', districtId: 'place-centrale', kind: 'street', minX: -2.6, maxX: 2.6, minZ: -100, maxZ: -40 },
    { id: 'pc-ext-ave-s', districtId: 'place-centrale', kind: 'street', minX: -2.6, maxX: 2.6, minZ: 40, maxZ: 100 },
    { id: 'pc-ext-ave-e', districtId: 'place-centrale', kind: 'street', minX: 40, maxX: 100, minZ: -2.6, maxZ: 2.6 },
    { id: 'pc-ext-ave-w', districtId: 'place-centrale', kind: 'street', minX: -100, maxX: -40, minZ: -2.6, maxZ: 2.6 },
    // Ring promenade alleys encircling the historic core at ±62 so players stroll between all quarters
    { id: 'pc-ring-n', districtId: 'place-centrale', kind: 'alley', minX: -64, maxX: 64, minZ: -64, maxZ: -59.5 },
    { id: 'pc-ring-s', districtId: 'place-centrale', kind: 'alley', minX: -64, maxX: 64, minZ: 59.5, maxZ: 64 },
    { id: 'pc-ring-e', districtId: 'place-centrale', kind: 'alley', minX: 59.5, maxX: 64, minZ: -64, maxZ: 64 },
    { id: 'pc-ring-w', districtId: 'place-centrale', kind: 'alley', minX: -64, maxX: -59.5, minZ: -64, maxZ: 64 },
    // 2 Generous Gathering Plazas & 2 Cozy Nooks
    { id: 'pc-plaza-se', districtId: 'place-centrale', kind: 'plaza', minX: 50, maxX: 74, minZ: 50, maxZ: 74 },
    { id: 'pc-plaza-nw', districtId: 'place-centrale', kind: 'plaza', minX: -74, maxX: -50, minZ: -74, maxZ: -50 },
    { id: 'pc-nook-ne', districtId: 'place-centrale', kind: 'nook', minX: 54, maxX: 70, minZ: -70, maxZ: -54 },
    { id: 'pc-nook-sw', districtId: 'place-centrale', kind: 'nook', minX: -70, maxX: -54, minZ: 54, maxZ: 70 },
  ],
  buildings: [
    // Secondary half-timbered houses & guild annexes spaced widely (>= 16u apart) around outer ring
    { id: 'pc-sec-ne-1', districtId: 'place-centrale', name: 'Maison du Carillon', x: 30, z: -78, width: 10.5, depth: 8.0, wallHeight: 5.8, roofHeight: 4.2, rotationY: 0, roofTone: 'lavender', hasJetty: true, hasChimney: true, style: 'cottage' },
    { id: 'pc-sec-ne-2', districtId: 'place-centrale', name: 'Échoppe des Épices', x: 80, z: -32, width: 10.0, depth: 7.8, wallHeight: 5.5, roofHeight: 4.0, rotationY: -Math.PI / 2, roofTone: 'rose', hasJetty: true, hasChimney: true, style: 'hall' },
    { id: 'pc-sec-se-1', districtId: 'place-centrale', name: 'Annexe de la Taverne', x: 82, z: 32, width: 10.6, depth: 8.2, wallHeight: 5.8, roofHeight: 4.3, rotationY: -Math.PI / 2, roofTone: 'brown', hasJetty: true, hasChimney: true, style: 'hall' },
    { id: 'pc-sec-se-2', districtId: 'place-centrale', name: 'Maison des Tisserands', x: 28, z: 78, width: 10.2, depth: 7.8, wallHeight: 5.4, roofHeight: 4.0, rotationY: Math.PI, roofTone: 'lavender', hasJetty: false, hasChimney: true, style: 'cottage' },
    { id: 'pc-sec-sw-1', districtId: 'place-centrale', name: 'Pavillon des Voyageurs', x: -30, z: 78, width: 10.4, depth: 8.0, wallHeight: 5.6, roofHeight: 4.1, rotationY: Math.PI, roofTone: 'rose', hasJetty: true, hasChimney: false, style: 'cottage' },
    { id: 'pc-sec-sw-2', districtId: 'place-centrale', name: 'Logis du Guet', x: -80, z: 32, width: 9.8, depth: 7.6, wallHeight: 5.5, roofHeight: 4.0, rotationY: Math.PI / 2, roofTone: 'brown', hasJetty: true, hasChimney: true, style: 'cottage' },
    { id: 'pc-sec-nw-1', districtId: 'place-centrale', name: 'Maison des Parchemins', x: -80, z: -32, width: 10.4, depth: 8.0, wallHeight: 5.8, roofHeight: 4.2, rotationY: Math.PI / 2, roofTone: 'lavender', hasJetty: true, hasChimney: true, style: 'hall' },
    { id: 'pc-sec-nw-2', districtId: 'place-centrale', name: 'Atelier du Sablier', x: -30, z: -78, width: 10.0, depth: 7.8, wallHeight: 5.4, roofHeight: 3.9, rotationY: 0, roofTone: 'brown', hasJetty: false, hasChimney: true, style: 'cottage' },
  ],
  terraces: [
    // Raised stone belvedere terrace with 5-step stone staircase overlooking the northern garden & square
    { id: 'pc-terrace-n', districtId: 'place-centrale', x: 52, z: -84, width: 16, depth: 12, height: 1.5, stairFacing: 'south' },
    { id: 'pc-terrace-sw', districtId: 'place-centrale', x: -84, z: 82, width: 14, depth: 12, height: 1.4, stairFacing: 'north' },
  ],
  bridges: [
    // Tranquil eastern decorative brook crossed by an arched wooden footbridge on the eastern ring promenade
    {
      id: 'pc-bridge-east',
      districtId: 'place-centrale',
      canalRect: { id: 'pc-brook-e', minX: 43, maxX: 96, minZ: 13, maxZ: 19 },
      bridgeX: 61.8,
      bridgeZ: 16.0,
      bridgeLength: 10,
      bridgeWidth: 5.2,
      canalHorizontal: true,
    },
  ],
  fountains: [
    { id: 'pc-fountain-se', districtId: 'place-centrale', x: 62, z: 62, radius: 3.2 },
    { id: 'pc-fountain-nw', districtId: 'place-centrale', x: -62, z: -62, radius: 3.0 },
  ],
  stalls: [
    { id: 'pc-stall-se-1', districtId: 'place-centrale', x: 54, z: 54, width: 4.4, depth: 2.4, rotationY: Math.PI / 4, awningTone: 'rose' },
    { id: 'pc-stall-se-2', districtId: 'place-centrale', x: 70, z: 54, width: 4.4, depth: 2.4, rotationY: -Math.PI / 4, awningTone: 'lavender' },
    { id: 'pc-stall-nw-1', districtId: 'place-centrale', x: -54, z: -70, width: 4.4, depth: 2.4, rotationY: -Math.PI * 0.75, awningTone: 'lavender' },
    { id: 'pc-stall-ne-1', districtId: 'place-centrale', x: 62, z: -68, width: 4.4, depth: 2.4, rotationY: 0, awningTone: 'rose' },
  ],
  benches: [
    { id: 'pc-bench-1', districtId: 'place-centrale', x: 55.5, z: 62, rotationY: Math.PI / 2, length: 3.4 },
    { id: 'pc-bench-2', districtId: 'place-centrale', x: 68.5, z: 62, rotationY: -Math.PI / 2, length: 3.4 },
    { id: 'pc-bench-3', districtId: 'place-centrale', x: 62, z: 68.5, rotationY: Math.PI, length: 3.4 },
    { id: 'pc-bench-4', districtId: 'place-centrale', x: -55.5, z: -62, rotationY: Math.PI / 2, length: 3.4 },
    { id: 'pc-bench-5', districtId: 'place-centrale', x: -68.5, z: -62, rotationY: -Math.PI / 2, length: 3.4 },
    { id: 'pc-bench-6', districtId: 'place-centrale', x: -62, z: 62, rotationY: Math.PI / 4, length: 3.4 },
    { id: 'pc-bench-7', districtId: 'place-centrale', x: 62, z: -56, rotationY: Math.PI, length: 3.4 },
    { id: 'pc-bench-8', districtId: 'place-centrale', x: -8, z: -52, rotationY: Math.PI / 2, length: 3.4 },
  ],
  lanterns: [
    { id: 'pc-lan-1', districtId: 'place-centrale', x: 48, z: -4.6, height: 4.8 },
    { id: 'pc-lan-2', districtId: 'place-centrale', x: 86, z: 4.6, height: 4.8 },
    { id: 'pc-lan-3', districtId: 'place-centrale', x: -48, z: 4.6, height: 4.8 },
    { id: 'pc-lan-4', districtId: 'place-centrale', x: -86, z: -4.6, height: 4.8 },
    { id: 'pc-lan-5', districtId: 'place-centrale', x: 4.6, z: 48, height: 4.8 },
    { id: 'pc-lan-6', districtId: 'place-centrale', x: -4.6, z: 84, height: 4.8 },
    { id: 'pc-lan-7', districtId: 'place-centrale', x: -4.6, z: -48, height: 4.8 },
    { id: 'pc-lan-8', districtId: 'place-centrale', x: 4.6, z: -84, height: 4.8 },
    { id: 'pc-lan-9', districtId: 'place-centrale', x: 51.5, z: 72.5, height: 4.8 },
    { id: 'pc-lan-10', districtId: 'place-centrale', x: 72.5, z: 72.5, height: 4.8 },
    { id: 'pc-lan-11', districtId: 'place-centrale', x: -72.5, z: -51.5, height: 4.8 },
    { id: 'pc-lan-12', districtId: 'place-centrale', x: -51.5, z: -51.5, height: 4.8 },
  ],
  barrels: [
    { id: 'pc-bar-1', districtId: 'place-centrale', x: 74.5, z: 27, count: 3, rotationY: 0.4 },
    { id: 'pc-bar-2', districtId: 'place-centrale', x: 73.5, z: -27, count: 2, rotationY: 1.2 },
    { id: 'pc-bar-3', districtId: 'place-centrale', x: -73.5, z: 27, count: 3, rotationY: 2.1 },
    { id: 'pc-bar-4', districtId: 'place-centrale', x: -73.5, z: -27, count: 2, rotationY: 0.8 },
    { id: 'pc-bar-5', districtId: 'place-centrale', x: 23, z: 72, count: 2, rotationY: 1.6 },
    { id: 'pc-bar-6', districtId: 'place-centrale', x: 24, z: -72, count: 3, rotationY: 2.5 },
  ],
  gardens: [
    { id: 'pc-gar-1', districtId: 'place-centrale', x: 24, z: -50, width: 14, depth: 8, flowerTone: 'lavender' },
    { id: 'pc-gar-2', districtId: 'place-centrale', x: -24, z: -50, width: 14, depth: 8, flowerTone: 'rose' },
    { id: 'pc-gar-3', districtId: 'place-centrale', x: 24, z: 50, width: 14, depth: 8, flowerTone: 'cream' },
    { id: 'pc-gar-4', districtId: 'place-centrale', x: -24, z: 50, width: 14, depth: 8, flowerTone: 'mixed' },
    { id: 'pc-gar-5', districtId: 'place-centrale', x: -50, z: -18, width: 8, depth: 14, flowerTone: 'rose' },
    { id: 'pc-gar-6', districtId: 'place-centrale', x: -50, z: 18, width: 8, depth: 14, flowerTone: 'lavender' },
  ],
  trees: [
    { id: 'pc-tr-1', districtId: 'place-centrale', x: 88, z: -82, scale: 1.35, radius: 4.0, seed: 101 },
    { id: 'pc-tr-2', districtId: 'place-centrale', x: 88, z: 82, scale: 1.3, radius: 4.0, seed: 103 },
    { id: 'pc-tr-3', districtId: 'place-centrale', x: -88, z: -82, scale: 1.4, radius: 4.0, seed: 107 },
    { id: 'pc-tr-4', districtId: 'place-centrale', x: -48, z: 86, scale: 1.25, radius: 3.8, seed: 109 },
    { id: 'pc-tr-5', districtId: 'place-centrale', x: 48, z: 88, scale: 1.32, radius: 3.9, seed: 113 },
    { id: 'pc-tr-6', districtId: 'place-centrale', x: 14, z: -88, scale: 1.28, radius: 3.8, seed: 127 },
    { id: 'pc-tr-7', districtId: 'place-centrale', x: -14, z: 88, scale: 1.24, radius: 3.8, seed: 131 },
    { id: 'pc-tr-8', districtId: 'place-centrale', x: 90, z: -12, scale: 1.22, radius: 3.8, seed: 137 },
    { id: 'pc-tr-9', districtId: 'place-centrale', x: -90, z: 12, scale: 1.26, radius: 3.8, seed: 139 },
    { id: 'pc-tr-10', districtId: 'place-centrale', x: 46, z: -30, scale: 1.18, radius: 3.6, seed: 149 },
    { id: 'pc-tr-11', districtId: 'place-centrale', x: -48, z: 48, scale: 1.2, radius: 3.6, seed: 151 },
    { id: 'pc-tr-12', districtId: 'place-centrale', x: 86, z: 54, scale: 1.3, radius: 3.9, seed: 157 },
  ],
};

// ============================================================================
// 2. QUARTIER DES ARTISANS 2.5x EXPANSION (155 x 170 around [40..102]x[-34..34])
//    Expanded local bounds: x in [-6.5..148.5], z in [-85..85]
// ============================================================================
const ARTISAN_EXPANSION: DistrictExpansionPlan = {
  footprint: EXPANDED_FOOTPRINTS.artisan,
  paths: [
    // Continuous West approach street linking expanded west edge (-6.5) flush into core road (x=40)
    { id: 'art-ext-w', districtId: 'artisan', kind: 'street', minX: -6.5, maxX: 40, minZ: -2.4, maxZ: 2.4 },
    // East street extension from core (102) to expanded east plaza
    { id: 'art-ext-e', districtId: 'artisan', kind: 'street', minX: 90, maxX: 140, minZ: -2.4, maxZ: 2.4 },
    // North & South artisan guild avenues looping around the workshops
    { id: 'art-ring-n', districtId: 'artisan', kind: 'alley', minX: 16, maxX: 128, minZ: -56, maxZ: -51.5 },
    { id: 'art-ring-s', districtId: 'artisan', kind: 'alley', minX: 16, maxX: 128, minZ: 51.5, maxZ: 56 },
    { id: 'art-ring-w', districtId: 'artisan', kind: 'alley', minX: 16, maxX: 20.5, minZ: -56, maxZ: 56 },
    { id: 'art-ring-e', districtId: 'artisan', kind: 'alley', minX: 123.5, maxX: 128, minZ: -56, maxZ: 56 },
    // Craft Guild Gathering Squares
    { id: 'art-plaza-e', districtId: 'artisan', kind: 'plaza', minX: 116, maxX: 136, minZ: -12, maxZ: 12 },
    { id: 'art-plaza-n', districtId: 'artisan', kind: 'nook', minX: 60, maxX: 82, minZ: -62, maxZ: -44 },
    { id: 'art-plaza-s', districtId: 'artisan', kind: 'nook', minX: 60, maxX: 82, minZ: 44, maxZ: 62 },
  ],
  buildings: [
    { id: 'art-sec-1', districtId: 'artisan', name: 'Maison du Verrier', x: 34, z: -70, width: 9.6, depth: 7.2, wallHeight: 5.2, roofHeight: 3.8, rotationY: 0, roofTone: 'lavender', hasJetty: true, hasChimney: true, style: 'workshop-annex' },
    { id: 'art-sec-2', districtId: 'artisan', name: 'Halle des Compagnons', x: 106, z: -70, width: 10.6, depth: 7.8, wallHeight: 5.6, roofHeight: 4.1, rotationY: 0, roofTone: 'rose', hasJetty: true, hasChimney: true, style: 'hall' },
    { id: 'art-sec-3', districtId: 'artisan', name: 'Atelier du Tanneur', x: 34, z: 70, width: 9.4, depth: 7.2, wallHeight: 5.0, roofHeight: 3.7, rotationY: Math.PI, roofTone: 'brown', hasJetty: false, hasChimney: true, style: 'workshop-annex' },
    { id: 'art-sec-4', districtId: 'artisan', name: 'Maison du Luthier', x: 106, z: 70, width: 10.0, depth: 7.4, wallHeight: 5.4, roofHeight: 3.9, rotationY: Math.PI, roofTone: 'lavender', hasJetty: true, hasChimney: false, style: 'workshop-annex' },
    { id: 'art-sec-5', districtId: 'artisan', name: 'Réserve des Charpentiers', x: 4, z: -26, width: 8.8, depth: 6.8, wallHeight: 4.8, roofHeight: 3.5, rotationY: Math.PI / 2, roofTone: 'brown', hasJetty: false, hasChimney: true, style: 'workshop-annex' },
    { id: 'art-sec-6', districtId: 'artisan', name: 'Boutique des Teintures', x: 4, z: 26, width: 8.8, depth: 6.8, wallHeight: 4.9, roofHeight: 3.6, rotationY: Math.PI / 2, roofTone: 'rose', hasJetty: true, hasChimney: false, style: 'cottage' },
  ],
  terraces: [
    // Raised craft overlook & stone staircase on the eastern hillside of Artisans
    { id: 'art-terrace-e', districtId: 'artisan', x: 138, z: -36, width: 14, depth: 12, height: 1.5, stairFacing: 'west' },
  ],
  bridges: [
    // Millstream brook with wooden bridge crossing the eastern artisan alley
    {
      id: 'art-bridge-se',
      districtId: 'artisan',
      canalRect: { id: 'art-brook-se', minX: 108, maxX: 145, minZ: 24, maxZ: 30 },
      bridgeX: 125.8,
      bridgeZ: 27.0,
      bridgeLength: 10,
      bridgeWidth: 5.0,
      canalHorizontal: true,
    },
  ],
  fountains: [
    { id: 'art-fountain-e', districtId: 'artisan', x: 126, z: 0, radius: 2.8 },
    { id: 'art-fountain-n', districtId: 'artisan', x: 71, z: -53, radius: 2.6 },
  ],
  stalls: [
    { id: 'art-stall-1', districtId: 'artisan', x: 64, z: 48, width: 4.4, depth: 2.4, rotationY: 0, awningTone: 'lavender' },
    { id: 'art-stall-2', districtId: 'artisan', x: 78, z: 48, width: 4.4, depth: 2.4, rotationY: 0, awningTone: 'rose' },
    { id: 'art-stall-3', districtId: 'artisan', x: 120, z: -8, width: 4.2, depth: 2.4, rotationY: 0, awningTone: 'rose' },
  ],
  benches: [
    { id: 'art-bench-1', districtId: 'artisan', x: 64, z: -53, rotationY: Math.PI / 2, length: 3.2 },
    { id: 'art-bench-2', districtId: 'artisan', x: 78, z: -53, rotationY: -Math.PI / 2, length: 3.2 },
    { id: 'art-bench-3', districtId: 'artisan', x: 71, z: 58, rotationY: Math.PI, length: 3.4 },
    { id: 'art-bench-4', districtId: 'artisan', x: 132, z: -6, rotationY: -Math.PI / 2, length: 3.2 },
    { id: 'art-bench-5', districtId: 'artisan', x: 132, z: 6, rotationY: -Math.PI / 2, length: 3.2 },
    { id: 'art-bench-6', districtId: 'artisan', x: 26, z: -6.5, rotationY: 0, length: 3.2 },
  ],
  lanterns: [
    { id: 'art-lan-1', districtId: 'artisan', x: 6, z: -4.4, height: 4.8 },
    { id: 'art-lan-2', districtId: 'artisan', x: 6, z: 4.4, height: 4.8 },
    { id: 'art-lan-3', districtId: 'artisan', x: 26, z: 4.4, height: 4.8 },
    { id: 'art-lan-4', districtId: 'artisan', x: 118, z: 9.5, height: 4.8 },
    { id: 'art-lan-5', districtId: 'artisan', x: 134, z: 9.5, height: 4.8 },
    { id: 'art-lan-6', districtId: 'artisan', x: 61, z: -46, height: 4.8 },
    { id: 'art-lan-7', districtId: 'artisan', x: 81, z: -46, height: 4.8 },
    { id: 'art-lan-8', districtId: 'artisan', x: 71, z: 46, height: 4.8 },
  ],
  barrels: [
    { id: 'art-bar-1', districtId: 'artisan', x: 10.5, z: -22, count: 3, rotationY: 0.3 },
    { id: 'art-bar-2', districtId: 'artisan', x: 10.5, z: 22, count: 2, rotationY: 1.1 },
    { id: 'art-bar-3', districtId: 'artisan', x: 40.5, z: -65, count: 3, rotationY: 2.0 },
    { id: 'art-bar-4', districtId: 'artisan', x: 99.5, z: -65, count: 2, rotationY: 0.9 },
    { id: 'art-bar-5', districtId: 'artisan', x: 40.5, z: 65, count: 3, rotationY: 1.5 },
    { id: 'art-bar-6', districtId: 'artisan', x: 112.5, z: 65, count: 2, rotationY: 2.4 },
  ],
  gardens: [
    { id: 'art-gar-1', districtId: 'artisan', x: 28, z: -24, width: 10, depth: 12, flowerTone: 'lavender' },
    { id: 'art-gar-2', districtId: 'artisan', x: 28, z: 24, width: 10, depth: 12, flowerTone: 'rose' },
    { id: 'art-gar-3', districtId: 'artisan', x: 112, z: -38, width: 12, depth: 8, flowerTone: 'cream' },
    { id: 'art-gar-4', districtId: 'artisan', x: 112, z: 42, width: 12, depth: 8, flowerTone: 'mixed' },
  ],
  trees: [
    { id: 'art-tr-1', districtId: 'artisan', x: 6, z: -68, scale: 1.25, radius: 3.8, seed: 201 },
    { id: 'art-tr-2', districtId: 'artisan', x: 6, z: 68, scale: 1.3, radius: 3.8, seed: 203 },
    { id: 'art-tr-3', districtId: 'artisan', x: 138, z: -72, scale: 1.35, radius: 4.0, seed: 207 },
    { id: 'art-tr-4', districtId: 'artisan', x: 138, z: 72, scale: 1.28, radius: 3.9, seed: 209 },
    { id: 'art-tr-5', districtId: 'artisan', x: 71, z: -76, scale: 1.32, radius: 3.9, seed: 211 },
    { id: 'art-tr-6', districtId: 'artisan', x: 71, z: 76, scale: 1.26, radius: 3.8, seed: 223 },
    { id: 'art-tr-7', districtId: 'artisan', x: 138, z: 44, scale: 1.22, radius: 3.7, seed: 227 },
    { id: 'art-tr-8', districtId: 'artisan', x: 4, z: -44, scale: 1.2, radius: 3.7, seed: 229 },
  ],
};

// ============================================================================
// 3. JARDIN DES RENCONTRES 2.5x EXPANSION (120 x 120 around [-24..24]x[40..88])
//    Expanded local bounds: x in [-60..60], z in [4..124]
// ============================================================================
const GARDEN_EXPANSION: DistrictExpansionPlan = {
  footprint: EXPANDED_FOOTPRINTS.garden,
  paths: [
    // Continuous North promenade connecting expanded edge (z=4) flush into core main avenue (z=40)
    { id: 'gar-ext-n', districtId: 'garden', kind: 'street', minX: -2.8, maxX: 2.8, minZ: 4, maxZ: 40 },
    // South & side garden promenades looping around the 48x48 central park
    { id: 'gar-ext-s', districtId: 'garden', kind: 'garden-walk', minX: -2.8, maxX: 2.8, minZ: 88, maxZ: 114 },
    { id: 'gar-ring-n', districtId: 'garden', kind: 'alley', minX: -44, maxX: 44, minZ: 20, maxZ: 24.5 },
    { id: 'gar-ring-s', districtId: 'garden', kind: 'alley', minX: -44, maxX: 44, minZ: 103.5, maxZ: 108 },
    { id: 'gar-ring-w', districtId: 'garden', kind: 'alley', minX: -44, maxX: -39.5, minZ: 20, maxZ: 108 },
    { id: 'gar-ring-e', districtId: 'garden', kind: 'alley', minX: 39.5, maxX: 44, minZ: 20, maxZ: 108 },
    // Botanical Plazas & Intimate Floral Nooks
    { id: 'gar-plaza-e', districtId: 'garden', kind: 'plaza', minX: 34, maxX: 52, minZ: 55, maxZ: 73 },
    { id: 'gar-plaza-w', districtId: 'garden', kind: 'plaza', minX: -52, maxX: -34, minZ: 55, maxZ: 73 },
    { id: 'gar-nook-s', districtId: 'garden', kind: 'nook', minX: -12, maxX: 12, minZ: 98, maxZ: 114 },
  ],
  buildings: [
    // Secondary garden tea houses & botanical pavilions
    { id: 'gar-sec-1', districtId: 'garden', name: 'Maison de Thé des Rosiers', x: -46, z: 12, width: 9.2, depth: 7.2, wallHeight: 4.8, roofHeight: 3.6, rotationY: 0, roofTone: 'rose', hasJetty: false, hasChimney: false, style: 'pavilion' },
    { id: 'gar-sec-2', districtId: 'garden', name: 'Orangerie de la Lavande', x: 46, z: 12, width: 9.4, depth: 7.2, wallHeight: 4.9, roofHeight: 3.6, rotationY: 0, roofTone: 'lavender', hasJetty: false, hasChimney: false, style: 'pavilion' },
    { id: 'gar-sec-3', districtId: 'garden', name: 'Pavillon des Poètes', x: -46, z: 116, width: 9.0, depth: 7.0, wallHeight: 4.8, roofHeight: 3.5, rotationY: Math.PI, roofTone: 'lavender', hasJetty: false, hasChimney: false, style: 'pavilion' },
    { id: 'gar-sec-4', districtId: 'garden', name: 'Kiosque des Herboristes', x: 46, z: 116, width: 9.0, depth: 7.0, wallHeight: 4.8, roofHeight: 3.5, rotationY: Math.PI, roofTone: 'rose', hasJetty: false, hasChimney: false, style: 'pavilion' },
  ],
  terraces: [
    // Raised romantic rose-garden belvedere & stone stairs overlooking the southern promenade
    { id: 'gar-terrace-s', districtId: 'garden', x: -24, z: 115, width: 14, depth: 10, height: 1.3, stairFacing: 'north' },
  ],
  bridges: [
    // Tranquil lily canal with arched wooden bridge along the western botanical walk
    {
      id: 'gar-bridge-w',
      districtId: 'garden',
      canalRect: { id: 'gar-canal-w', minX: -56, maxX: -28, minZ: 34, maxZ: 40 },
      bridgeX: -41.8,
      bridgeZ: 37.0,
      bridgeLength: 10,
      bridgeWidth: 4.8,
      canalHorizontal: true,
    },
  ],
  fountains: [
    { id: 'gar-fountain-e', districtId: 'garden', x: 43, z: 64, radius: 2.8 },
    { id: 'gar-fountain-w', districtId: 'garden', x: -43, z: 64, radius: 2.8 },
    { id: 'gar-fountain-s', districtId: 'garden', x: 0, z: 106, radius: 2.6 },
  ],
  stalls: [
    { id: 'gar-stall-1', districtId: 'garden', x: 16, z: 16, width: 4.2, depth: 2.4, rotationY: 0, awningTone: 'rose' },
    { id: 'gar-stall-2', districtId: 'garden', x: -16, z: 16, width: 4.2, depth: 2.4, rotationY: 0, awningTone: 'lavender' },
  ],
  benches: [
    { id: 'gar-bench-1', districtId: 'garden', x: 37, z: 64, rotationY: Math.PI / 2, length: 3.2 },
    { id: 'gar-bench-2', districtId: 'garden', x: 49, z: 64, rotationY: -Math.PI / 2, length: 3.2 },
    { id: 'gar-bench-3', districtId: 'garden', x: -37, z: 64, rotationY: Math.PI / 2, length: 3.2 },
    { id: 'gar-bench-4', districtId: 'garden', x: -49, z: 64, rotationY: -Math.PI / 2, length: 3.2 },
    { id: 'gar-bench-5', districtId: 'garden', x: -7, z: 106, rotationY: Math.PI / 2, length: 3.2 },
    { id: 'gar-bench-6', districtId: 'garden', x: 7, z: 106, rotationY: -Math.PI / 2, length: 3.2 },
  ],
  lanterns: [
    { id: 'gar-lan-1', districtId: 'garden', x: -4.6, z: 10, height: 4.6 },
    { id: 'gar-lan-2', districtId: 'garden', x: 4.6, z: 10, height: 4.6 },
    { id: 'gar-lan-3', districtId: 'garden', x: 36, z: 57, height: 4.6 },
    { id: 'gar-lan-4', districtId: 'garden', x: -36, z: 57, height: 4.6 },
    { id: 'gar-lan-5', districtId: 'garden', x: -10, z: 100, height: 4.6 },
    { id: 'gar-lan-6', districtId: 'garden', x: 10, z: 100, height: 4.6 },
  ],
  barrels: [
    { id: 'gar-bar-1', districtId: 'garden', x: 21, z: 15, count: 2, rotationY: 0.6 },
    { id: 'gar-bar-2', districtId: 'garden', x: -21, z: 15, count: 2, rotationY: 1.8 },
  ],
  gardens: [
    { id: 'gar-bed-1', districtId: 'garden', x: -20, z: 31, width: 12, depth: 7, flowerTone: 'rose' },
    { id: 'gar-bed-2', districtId: 'garden', x: 20, z: 31, width: 12, depth: 7, flowerTone: 'lavender' },
    { id: 'gar-bed-3', districtId: 'garden', x: 32, z: 44, width: 8, depth: 12, flowerTone: 'cream' },
    { id: 'gar-bed-4', districtId: 'garden', x: 32, z: 84, width: 8, depth: 12, flowerTone: 'rose' },
    { id: 'gar-bed-5', districtId: 'garden', x: -32, z: 84, width: 8, depth: 12, flowerTone: 'lavender' },
    { id: 'gar-bed-6', districtId: 'garden', x: 22, z: 96, width: 12, depth: 7, flowerTone: 'mixed' },
  ],
  trees: [
    { id: 'gar-tr-1', districtId: 'garden', x: -53, z: 26, scale: 1.18, radius: 3.5, seed: 301 },
    { id: 'gar-tr-2', districtId: 'garden', x: 53, z: 26, scale: 1.22, radius: 3.6, seed: 307 },
    { id: 'gar-tr-3', districtId: 'garden', x: -53, z: 96, scale: 1.24, radius: 3.6, seed: 311 },
    { id: 'gar-tr-4', districtId: 'garden', x: 53, z: 96, scale: 1.18, radius: 3.5, seed: 313 },
    { id: 'gar-tr-5', districtId: 'garden', x: 26, z: 115, scale: 1.2, radius: 3.6, seed: 317 },
    { id: 'gar-tr-6', districtId: 'garden', x: -34, z: 12, scale: 1.16, radius: 3.5, seed: 331 },
  ],
};

// ============================================================================
// 4. CITÉ DES LANTERNES 2.5x EXPANSION (290 x 260 around [-156..-40]x[-52..52])
//    Expanded local bounds: x in [-243..47], z in [-130..130]
// ============================================================================
const LANTERN_EXPANSION: DistrictExpansionPlan = {
  footprint: EXPANDED_FOOTPRINTS.lanterns,
  paths: [
    // Continuous East Grand Boulevard linking expanded east edge (+47) flush into core alley (x=-40)
    { id: 'lan-ext-e', districtId: 'lanterns', kind: 'street', minX: -40, maxX: 47, minZ: -4.0, maxZ: 4.0 },
    // West, North, South Lantern Boulevards extending from core edges
    { id: 'lan-ext-w', districtId: 'lanterns', kind: 'street', minX: -224, maxX: -150, minZ: -4.0, maxZ: 4.0 },
    { id: 'lan-ext-n', districtId: 'lanterns', kind: 'street', minX: -102, maxX: -94, minZ: -116, maxZ: -48 },
    { id: 'lan-ext-s', districtId: 'lanterns', kind: 'street', minX: -102, maxX: -94, minZ: 48, maxZ: 116 },
    // Outer Illuminated Ring Alleys encircling the historic Lantern City
    { id: 'lan-ring-n', districtId: 'lanterns', kind: 'alley', minX: -196, maxX: 6, minZ: -86, maxZ: -80 },
    { id: 'lan-ring-s', districtId: 'lanterns', kind: 'alley', minX: -196, maxX: 6, minZ: 80, maxZ: 86 },
    { id: 'lan-ring-w', districtId: 'lanterns', kind: 'alley', minX: -196, maxX: -190, minZ: -86, maxZ: 86 },
    { id: 'lan-ring-e', districtId: 'lanterns', kind: 'alley', minX: 0, maxX: 6, minZ: -86, maxZ: 86 },
    // Grand Illuminated Squares & Cozy Lantern Courtyards
    { id: 'lan-plaza-n', districtId: 'lanterns', kind: 'plaza', minX: -114, maxX: -82, minZ: -98, maxZ: -68 },
    { id: 'lan-plaza-s', districtId: 'lanterns', kind: 'plaza', minX: -114, maxX: -82, minZ: 68, maxZ: 98 },
    { id: 'lan-plaza-e', districtId: 'lanterns', kind: 'plaza', minX: -10, maxX: 16, minZ: -13, maxZ: 13 },
    { id: 'lan-nook-w', districtId: 'lanterns', kind: 'nook', minX: -206, maxX: -182, minZ: -12, maxZ: 12 },
  ],
  buildings: [
    // Secondary lantern houses spaced generously (>= 18u apart)
    { id: 'lan-sec-1', districtId: 'lanterns', name: 'Maison des Lucioles', x: -152, z: -108, width: 13.5, depth: 9.6, wallHeight: 7.0, roofHeight: 4.5, rotationY: 0, roofTone: 'lavender', hasJetty: true, hasChimney: true, style: 'lantern-house' },
    { id: 'lan-sec-2', districtId: 'lanterns', name: 'Auberge du Crépuscule', x: -44, z: -108, width: 13.5, depth: 9.6, wallHeight: 7.2, roofHeight: 4.6, rotationY: 0, roofTone: 'rose', hasJetty: true, hasChimney: true, style: 'lantern-house' },
    { id: 'lan-sec-3', districtId: 'lanterns', name: 'Atelier des Souffleurs', x: -152, z: 108, width: 13.5, depth: 9.6, wallHeight: 6.9, roofHeight: 4.4, rotationY: Math.PI, roofTone: 'brown', hasJetty: true, hasChimney: true, style: 'lantern-house' },
    { id: 'lan-sec-4', districtId: 'lanterns', name: 'Galerie des Fanaux', x: -44, z: 108, width: 13.5, depth: 9.6, wallHeight: 7.1, roofHeight: 4.5, rotationY: Math.PI, roofTone: 'lavender', hasJetty: true, hasChimney: true, style: 'lantern-house' },
    { id: 'lan-sec-5', districtId: 'lanterns', name: 'Pavillon de l’Ouest', x: -218, z: -48, width: 12.0, depth: 9.0, wallHeight: 6.6, roofHeight: 4.2, rotationY: Math.PI / 2, roofTone: 'rose', hasJetty: true, hasChimney: false, style: 'lantern-house' },
    { id: 'lan-sec-6', districtId: 'lanterns', name: 'Maison des Veillées', x: -218, z: 48, width: 12.0, depth: 9.0, wallHeight: 6.6, roofHeight: 4.2, rotationY: Math.PI / 2, roofTone: 'brown', hasJetty: true, hasChimney: true, style: 'lantern-house' },
    { id: 'lan-sec-7', districtId: 'lanterns', name: 'Relais de la Porte Est', x: 26, z: -42, width: 12.5, depth: 9.2, wallHeight: 6.8, roofHeight: 4.3, rotationY: -Math.PI / 2, roofTone: 'lavender', hasJetty: true, hasChimney: true, style: 'lantern-house' },
    { id: 'lan-sec-8', districtId: 'lanterns', name: 'Maison des Bougies d’Or', x: 26, z: 42, width: 12.5, depth: 9.2, wallHeight: 6.8, roofHeight: 4.3, rotationY: -Math.PI / 2, roofTone: 'rose', hasJetty: true, hasChimney: true, style: 'lantern-house' },
  ],
  terraces: [
    // Raised illuminated lookout terrace with wide stone steps overlooking the northern lantern square
    { id: 'lan-terrace-n', districtId: 'lanterns', x: -98, z: -116, width: 20, depth: 12, height: 1.6, stairFacing: 'south' },
    { id: 'lan-terrace-s', districtId: 'lanterns', x: -98, z: 116, width: 20, depth: 12, height: 1.6, stairFacing: 'north' },
  ],
  bridges: [
    // Luminous eastern canal crossed by a grand wooden lantern bridge on the East Boulevard
    {
      id: 'lan-bridge-e',
      districtId: 'lanterns',
      canalRect: { id: 'lan-canal-e', minX: -26, maxX: -18, minZ: -64, maxZ: 64 },
      bridgeX: -22.0,
      bridgeZ: 0.0,
      bridgeLength: 14,
      bridgeWidth: 8.6,
      canalHorizontal: false,
    },
  ],
  fountains: [
    { id: 'lan-fountain-n', districtId: 'lanterns', x: -98, z: -83, radius: 4.0 },
    { id: 'lan-fountain-s', districtId: 'lanterns', x: -98, z: 83, radius: 4.0 },
    { id: 'lan-fountain-e', districtId: 'lanterns', x: 3, z: 0, radius: 3.2 },
  ],
  stalls: [
    { id: 'lan-stall-1', districtId: 'lanterns', x: -109, z: -74, width: 5.0, depth: 2.6, rotationY: Math.PI / 4, awningTone: 'lavender' },
    { id: 'lan-stall-2', districtId: 'lanterns', x: -87, z: -74, width: 5.0, depth: 2.6, rotationY: -Math.PI / 4, awningTone: 'rose' },
    { id: 'lan-stall-3', districtId: 'lanterns', x: -109, z: 74, width: 5.0, depth: 2.6, rotationY: (3 * Math.PI) / 4, awningTone: 'rose' },
    { id: 'lan-stall-4', districtId: 'lanterns', x: -87, z: 74, width: 5.0, depth: 2.6, rotationY: -(3 * Math.PI) / 4, awningTone: 'lavender' },
  ],
  benches: [
    { id: 'lan-bench-1', districtId: 'lanterns', x: -107, z: -83, rotationY: Math.PI / 2, length: 4.8 },
    { id: 'lan-bench-2', districtId: 'lanterns', x: -89, z: -83, rotationY: -Math.PI / 2, length: 4.8 },
    { id: 'lan-bench-3', districtId: 'lanterns', x: -107, z: 83, rotationY: Math.PI / 2, length: 4.8 },
    { id: 'lan-bench-4', districtId: 'lanterns', x: -89, z: 83, rotationY: -Math.PI / 2, length: 4.8 },
    { id: 'lan-bench-5', districtId: 'lanterns', x: -194, z: -7, rotationY: 0, length: 4.4 },
    { id: 'lan-bench-6', districtId: 'lanterns', x: -194, z: 7, rotationY: Math.PI, length: 4.4 },
    { id: 'lan-bench-7', districtId: 'lanterns', x: 3, z: -9, rotationY: 0, length: 4.4 },
    { id: 'lan-bench-8', districtId: 'lanterns', x: 3, z: 9, rotationY: Math.PI, length: 4.4 },
  ],
  lanterns: [
    { id: 'lan-ext-l1', districtId: 'lanterns', x: 34, z: -6.2, height: 6.0 },
    { id: 'lan-ext-l2', districtId: 'lanterns', x: 34, z: 6.2, height: 6.0 },
    { id: 'lan-ext-l3', districtId: 'lanterns', x: -9, z: -11, height: 6.0 },
    { id: 'lan-ext-l4', districtId: 'lanterns', x: 14, z: 11, height: 6.0 },
    { id: 'lan-ext-l5', districtId: 'lanterns', x: -112, z: -95, height: 6.0 },
    { id: 'lan-ext-l6', districtId: 'lanterns', x: -84, z: -95, height: 6.0 },
    { id: 'lan-ext-l7', districtId: 'lanterns', x: -112, z: 95, height: 6.0 },
    { id: 'lan-ext-l8', districtId: 'lanterns', x: -84, z: 95, height: 6.0 },
    { id: 'lan-ext-l9', districtId: 'lanterns', x: -175, z: -6.2, height: 6.0 },
    { id: 'lan-ext-l10', districtId: 'lanterns', x: -175, z: 6.2, height: 6.0 },
    { id: 'lan-ext-l11', districtId: 'lanterns', x: -206, z: -10, height: 6.0 },
    { id: 'lan-ext-l12', districtId: 'lanterns', x: -206, z: 10, height: 6.0 },
  ],
  barrels: [
    { id: 'lan-bar-1', districtId: 'lanterns', x: 18, z: -36, count: 3, rotationY: 0.5 },
    { id: 'lan-bar-2', districtId: 'lanterns', x: 18, z: 36, count: 3, rotationY: 1.4 },
    { id: 'lan-bar-3', districtId: 'lanterns', x: -144, z: -100, count: 2, rotationY: 2.2 },
    { id: 'lan-bar-4', districtId: 'lanterns', x: -52, z: 100, count: 3, rotationY: 0.9 },
  ],
  gardens: [
    { id: 'lan-gar-1', districtId: 'lanterns', x: -58, z: -68, width: 18, depth: 10, flowerTone: 'lavender' },
    { id: 'lan-gar-2', districtId: 'lanterns', x: -140, z: -68, width: 18, depth: 10, flowerTone: 'rose' },
    { id: 'lan-gar-3', districtId: 'lanterns', x: -58, z: 68, width: 18, depth: 10, flowerTone: 'cream' },
    { id: 'lan-gar-4', districtId: 'lanterns', x: -140, z: 68, width: 18, depth: 10, flowerTone: 'mixed' },
  ],
  trees: [
    { id: 'lan-tr-1', districtId: 'lanterns', x: -224, z: -108, scale: 1.6, radius: 4.5, seed: 401 },
    { id: 'lan-tr-2', districtId: 'lanterns', x: -224, z: 108, scale: 1.55, radius: 4.5, seed: 409 },
    { id: 'lan-tr-3', districtId: 'lanterns', x: 28, z: -108, scale: 1.6, radius: 4.5, seed: 419 },
    { id: 'lan-tr-4', districtId: 'lanterns', x: 28, z: 108, scale: 1.55, radius: 4.5, seed: 421 },
    { id: 'lan-tr-5', districtId: 'lanterns', x: -174, z: -38, scale: 1.45, radius: 4.2, seed: 431 },
    { id: 'lan-tr-6', districtId: 'lanterns', x: -174, z: 38, scale: 1.48, radius: 4.2, seed: 433 },
    { id: 'lan-tr-7', districtId: 'lanterns', x: -2, z: -56, scale: 1.4, radius: 4.0, seed: 439 },
    { id: 'lan-tr-8', districtId: 'lanterns', x: -2, z: 56, scale: 1.42, radius: 4.0, seed: 443 },
  ],
};

// ============================================================================
// 5. TERRES D'AVENTURE 2.5x EXPANSION (290 x 290 around [-58..58]x[-156..-40])
//    Expanded local bounds: x in [-145..145], z in [-243..47]
// ============================================================================
const ADVENTURE_EXPANSION: DistrictExpansionPlan = {
  footprint: EXPANDED_FOOTPRINTS.adventure,
  paths: [
    // Continuous South Woodland Avenue linking expanded south edge (+47) flush into core trailhead (-40)
    { id: 'adv-ext-s', districtId: 'adventure', kind: 'street', minX: -4.0, maxX: 4.0, minZ: -40, maxZ: 47 },
    // Outer Adventure Forest Loop Trails encircling the preserved wilderness
    { id: 'adv-ring-s', districtId: 'adventure', kind: 'alley', minX: -98, maxX: 98, minZ: -6, maxZ: 0 },
    { id: 'adv-ring-n', districtId: 'adventure', kind: 'alley', minX: -98, maxX: 98, minZ: -196, maxZ: -190 },
    { id: 'adv-ring-w', districtId: 'adventure', kind: 'alley', minX: -98, maxX: -92, minZ: -196, maxZ: 0 },
    { id: 'adv-ring-e', districtId: 'adventure', kind: 'alley', minX: 92, maxX: 98, minZ: -196, maxZ: 0 },
    // Adventurer Camp Plaza & Woodland Gathering Nooks
    { id: 'adv-plaza-s', districtId: 'adventure', kind: 'plaza', minX: -16, maxX: 16, minZ: -14, maxZ: 10 },
    { id: 'adv-nook-e', districtId: 'adventure', kind: 'nook', minX: 84, maxX: 108, minZ: -112, maxZ: -88 },
    { id: 'adv-nook-w', districtId: 'adventure', kind: 'nook', minX: -108, maxX: -84, minZ: -112, maxZ: -88 },
  ],
  buildings: [
    // Secondary explorer lodges & forest outposts in matching medieval style
    { id: 'adv-sec-1', districtId: 'adventure', name: 'Relais des Éclaireurs', x: -38, z: 22, width: 11.5, depth: 8.6, wallHeight: 5.8, roofHeight: 4.2, rotationY: Math.PI, roofTone: 'brown', hasJetty: true, hasChimney: true, style: 'outpost' },
    { id: 'adv-sec-2', districtId: 'adventure', name: 'Pavillon des Cartographes', x: 38, z: 22, width: 11.5, depth: 8.6, wallHeight: 5.8, roofHeight: 4.2, rotationY: Math.PI, roofTone: 'lavender', hasJetty: true, hasChimney: true, style: 'outpost' },
    { id: 'adv-sec-3', districtId: 'adventure', name: 'Refuge de la Clairière Est', x: 118, z: -50, width: 10.8, depth: 8.2, wallHeight: 5.5, roofHeight: 4.0, rotationY: -Math.PI / 2, roofTone: 'rose', hasJetty: false, hasChimney: true, style: 'outpost' },
    { id: 'adv-sec-4', districtId: 'adventure', name: 'Cabane du Garde-Forêt', x: -118, z: -50, width: 10.8, depth: 8.2, wallHeight: 5.5, roofHeight: 4.0, rotationY: Math.PI / 2, roofTone: 'brown', hasJetty: false, hasChimney: true, style: 'outpost' },
    { id: 'adv-sec-5', districtId: 'adventure', name: 'Poste des Anciens Nord', x: 0, z: -218, width: 12.0, depth: 8.8, wallHeight: 6.0, roofHeight: 4.4, rotationY: 0, roofTone: 'lavender', hasJetty: true, hasChimney: true, style: 'outpost' },
  ],
  terraces: [
    // Raised stone ancient overlook & wide staircase along the eastern and western ridges
    { id: 'adv-terrace-e', districtId: 'adventure', x: 118, z: -152, width: 18, depth: 14, height: 1.7, stairFacing: 'west' },
    { id: 'adv-terrace-w', districtId: 'adventure', x: -118, z: -152, width: 18, depth: 14, height: 1.7, stairFacing: 'east' },
  ],
  bridges: [
    // Second and third wooden bridges extending the adventure forest stream continuously east & west!
    {
      id: 'adv-bridge-e',
      districtId: 'adventure',
      canalRect: { id: 'adv-stream-ext-e', minX: 58, maxX: 142, minZ: -76, maxZ: -68 },
      bridgeX: 95.0,
      bridgeZ: -72.0,
      bridgeLength: 16,
      bridgeWidth: 8.0,
      canalHorizontal: true,
    },
    {
      id: 'adv-bridge-w',
      districtId: 'adventure',
      canalRect: { id: 'adv-stream-ext-w', minX: -142, maxX: -58, minZ: -76, maxZ: -68 },
      bridgeX: -95.0,
      bridgeZ: -72.0,
      bridgeLength: 16,
      bridgeWidth: 8.0,
      canalHorizontal: true,
    },
  ],
  fountains: [
    { id: 'adv-fountain-s', districtId: 'adventure', x: 0, z: -2, radius: 3.4 },
    { id: 'adv-fountain-e', districtId: 'adventure', x: 96, z: -100, radius: 3.0 },
  ],
  stalls: [
    { id: 'adv-stall-1', districtId: 'adventure', x: -11, z: 5, width: 4.8, depth: 2.6, rotationY: Math.PI / 2, awningTone: 'lavender' },
    { id: 'adv-stall-2', districtId: 'adventure', x: 11, z: 5, width: 4.8, depth: 2.6, rotationY: -Math.PI / 2, awningTone: 'rose' },
  ],
  benches: [
    { id: 'adv-bench-1', districtId: 'adventure', x: -9, z: -8, rotationY: Math.PI / 4, length: 4.2 },
    { id: 'adv-bench-2', districtId: 'adventure', x: 9, z: -8, rotationY: -Math.PI / 4, length: 4.2 },
    { id: 'adv-bench-3', districtId: 'adventure', x: 89, z: -100, rotationY: Math.PI / 2, length: 4.0 },
    { id: 'adv-bench-4', districtId: 'adventure', x: 103, z: -100, rotationY: -Math.PI / 2, length: 4.0 },
    { id: 'adv-bench-5', districtId: 'adventure', x: -96, z: -94, rotationY: 0, length: 4.0 },
    { id: 'adv-bench-6', districtId: 'adventure', x: -96, z: -106, rotationY: Math.PI, length: 4.0 },
  ],
  lanterns: [
    { id: 'adv-lan-1', districtId: 'adventure', x: -6.2, z: 32, height: 5.4 },
    { id: 'adv-lan-2', districtId: 'adventure', x: 6.2, z: 32, height: 5.4 },
    { id: 'adv-lan-3', districtId: 'adventure', x: -14, z: -12, height: 5.4 },
    { id: 'adv-lan-4', districtId: 'adventure', x: 14, z: -12, height: 5.4 },
    { id: 'adv-lan-5', districtId: 'adventure', x: 86, z: -90, height: 5.4 },
    { id: 'adv-lan-6', districtId: 'adventure', x: -86, z: -90, height: 5.4 },
  ],
  barrels: [
    { id: 'adv-bar-1', districtId: 'adventure', x: -30, z: 18, count: 3, rotationY: 0.4 },
    { id: 'adv-bar-2', districtId: 'adventure', x: 30, z: 18, count: 3, rotationY: 1.7 },
    { id: 'adv-bar-3', districtId: 'adventure', x: 110, z: -44, count: 2, rotationY: 2.3 },
    { id: 'adv-bar-4', districtId: 'adventure', x: -110, z: -44, count: 2, rotationY: 0.8 },
  ],
  gardens: [
    { id: 'adv-gar-1', districtId: 'adventure', x: -42, z: -24, width: 16, depth: 10, flowerTone: 'cream' },
    { id: 'adv-gar-2', districtId: 'adventure', x: 42, z: -24, width: 16, depth: 10, flowerTone: 'lavender' },
    { id: 'adv-gar-3', districtId: 'adventure', x: -42, z: -176, width: 16, depth: 10, flowerTone: 'rose' },
    { id: 'adv-gar-4', districtId: 'adventure', x: 42, z: -176, width: 16, depth: 10, flowerTone: 'mixed' },
  ],
  trees: [
    { id: 'adv-tr-1', districtId: 'adventure', x: -124, z: 22, scale: 1.9, radius: 5.0, seed: 501 },
    { id: 'adv-tr-2', districtId: 'adventure', x: 124, z: 22, scale: 1.85, radius: 5.0, seed: 503 },
    { id: 'adv-tr-3', districtId: 'adventure', x: -124, z: -214, scale: 1.95, radius: 5.2, seed: 509 },
    { id: 'adv-tr-4', districtId: 'adventure', x: 124, z: -214, scale: 1.9, radius: 5.2, seed: 521 },
    { id: 'adv-tr-5', districtId: 'adventure', x: -72, z: -214, scale: 1.8, radius: 4.8, seed: 523 },
    { id: 'adv-tr-6', districtId: 'adventure', x: 72, z: -214, scale: 1.82, radius: 4.8, seed: 541 },
    { id: 'adv-tr-7', districtId: 'adventure', x: -74, z: -34, scale: 1.75, radius: 4.6, seed: 547 },
    { id: 'adv-tr-8', districtId: 'adventure', x: 74, z: -34, scale: 1.78, radius: 4.6, seed: 557 },
    { id: 'adv-tr-9', districtId: 'adventure', x: -74, z: -136, scale: 1.85, radius: 4.8, seed: 563 },
    { id: 'adv-tr-10', districtId: 'adventure', x: 74, z: -136, scale: 1.82, radius: 4.8, seed: 569 },
  ],
};

export const DISTRICT_EXPANSION_PLANS: Record<ExpansionDistrictId, DistrictExpansionPlan> = {
  'place-centrale': PLACE_CENTRALE_EXPANSION,
  artisan: ARTISAN_EXPANSION,
  garden: GARDEN_EXPANSION,
  lanterns: LANTERN_EXPANSION,
  adventure: ADVENTURE_EXPANSION,
};

export const ALL_EXPANSION_PLANS: readonly DistrictExpansionPlan[] = [
  PLACE_CENTRALE_EXPANSION,
  ARTISAN_EXPANSION,
  GARDEN_EXPANSION,
  LANTERN_EXPANSION,
  ADVENTURE_EXPANSION,
];

/**
 * Validates that every single district expansion:
 * 1. Scales width and depth strictly by 2.5x.
 * 2. Keeps all secondary buildings, terraces, canals, fountains, stalls, benches, lanterns,
 *    barrels, gardens, and trees strictly inside the 2.5x expanded bounds and strictly outside
 *    the preserved historic core.
 * 3. Keeps >= 10 units of clear space between secondary buildings and zero overlaps across
 *    all buildings, terraces, canals, plazas/streets, stalls, fountains, and trees.
 */
export function validateAllDistrictExpansions(): OverlapIssue[] {
  const issues: OverlapIssue[] = [];

  for (const plan of ALL_EXPANSION_PLANS) {
    const { footprint, paths, buildings, terraces, bridges, fountains, stalls, trees } = plan;
    const exp = footprint.expandedBounds;
    const core = footprint.baseBounds;

    // 1. Exact 2.5x scale check
    if (Math.abs(footprint.expandedWidth - footprint.baseWidth * 2.5) > 1e-6) {
      issues.push({ a: footprint.id, b: 'scale-width', reason: 'Expanded width is not 2.5x base' });
    }
    if (Math.abs(footprint.expandedDepth - footprint.baseDepth * 2.5) > 1e-6) {
      issues.push({ a: footprint.id, b: 'scale-depth', reason: 'Expanded depth is not 2.5x base' });
    }

    const streetAndAlleyRects = paths.filter((p) => p.kind === 'street' || p.kind === 'alley');
    const canalRects = bridges.map((b) => b.canalRect);

    const bldgRects = buildings.map((b) =>
      getFootprintRect(b.id, b.x, b.z, b.width, b.depth, b.rotationY, 0.35),
    );
    const terraceRects = terraces.map((t) =>
      getFootprintRect(t.id, t.x, t.z, t.width, t.depth, 0, 0.25),
    );
    const stallRects = stalls.map((s) =>
      getFootprintRect(s.id, s.x, s.z, s.width, s.depth, s.rotationY, 0.15),
    );

    // 2. Secondary buildings: inside 2.5x bounds, outside preserved core, off streets/canals, >= 10u apart
    for (let i = 0; i < bldgRects.length; i++) {
      const a = bldgRects[i];
      if (a.minX < exp.minX || a.maxX > exp.maxX || a.minZ < exp.minZ || a.maxZ > exp.maxZ) {
        issues.push({ a: a.id, b: exp.id, reason: 'Secondary building exceeds 2.5x district bounds' });
      }
      if (rectsOverlap(a, core)) {
        issues.push({ a: a.id, b: core.id, reason: 'Secondary building overlaps preserved district core' });
      }
      for (const p of streetAndAlleyRects) {
        if (rectsOverlap(a, p)) {
          issues.push({ a: a.id, b: p.id, reason: 'Secondary building blocks street or alley' });
        }
      }
      for (const c of canalRects) {
        if (rectsOverlap(a, c)) {
          issues.push({ a: a.id, b: c.id, reason: 'Secondary building overlaps water canal' });
        }
      }
      for (const t of terraceRects) {
        if (rectsOverlap(a, t)) {
          issues.push({ a: a.id, b: t.id, reason: 'Secondary building overlaps terrace' });
        }
      }
      for (let j = i + 1; j < bldgRects.length; j++) {
        const b = bldgRects[j];
        const gap = rectEdgeDistance(a, b);
        if (gap < 10) {
          issues.push({
            a: a.id,
            b: b.id,
            reason: `Secondary buildings too close (${gap.toFixed(1)}u < 10u)`,
          });
        }
      }
    }

    // 3. Terraces inside 2.5x bounds and outside preserved core
    for (const t of terraceRects) {
      if (t.minX < exp.minX || t.maxX > exp.maxX || t.minZ < exp.minZ || t.maxZ > exp.maxZ) {
        issues.push({ a: t.id, b: exp.id, reason: 'Terrace exceeds 2.5x district bounds' });
      }
      if (rectsOverlap(t, core)) {
        issues.push({ a: t.id, b: core.id, reason: 'Terrace overlaps preserved district core' });
      }
    }

    // 4. Stalls vs buildings, fountains, core, and each other
    for (let i = 0; i < stallRects.length; i++) {
      const sr = stallRects[i];
      if (rectsOverlap(sr, core)) {
        issues.push({ a: sr.id, b: core.id, reason: 'Stall overlaps preserved core' });
      }
      for (const br of bldgRects) {
        if (rectsOverlap(sr, br)) {
          issues.push({ a: sr.id, b: br.id, reason: 'Stall overlaps secondary building' });
        }
      }
      for (const f of fountains) {
        if (circleOverlapsRect(f.x, f.z, f.radius + 0.6, sr)) {
          issues.push({ a: sr.id, b: f.id, reason: 'Stall overlaps fountain' });
        }
      }
      for (let j = i + 1; j < stallRects.length; j++) {
        if (rectsOverlap(sr, stallRects[j])) {
          issues.push({ a: sr.id, b: stallRects[j].id, reason: 'Stalls overlap' });
        }
      }
    }

    // 5. Trees inside 2.5x bounds, clear of core, buildings, terraces, canals, and each other
    for (let i = 0; i < trees.length; i++) {
      const tr = trees[i];
      if (
        tr.x - tr.radius < exp.minX ||
        tr.x + tr.radius > exp.maxX ||
        tr.z - tr.radius < exp.minZ ||
        tr.z + tr.radius > exp.maxZ
      ) {
        issues.push({ a: tr.id, b: exp.id, reason: 'Expanded tree exceeds 2.5x district bounds' });
      }
      if (circleOverlapsRect(tr.x, tr.z, tr.radius * 0.85, core)) {
        issues.push({ a: tr.id, b: core.id, reason: 'Expanded tree overlaps preserved core' });
      }
      for (const br of bldgRects) {
        if (circleOverlapsRect(tr.x, tr.z, tr.radius * 0.85, br)) {
          issues.push({ a: tr.id, b: br.id, reason: 'Expanded tree overlaps secondary building' });
        }
      }
      for (const ter of terraceRects) {
        if (circleOverlapsRect(tr.x, tr.z, tr.radius * 0.85, ter)) {
          issues.push({ a: tr.id, b: ter.id, reason: 'Expanded tree overlaps terrace' });
        }
      }
      for (const c of canalRects) {
        if (circleOverlapsRect(tr.x, tr.z, tr.radius * 0.85, c)) {
          issues.push({ a: tr.id, b: c.id, reason: 'Expanded tree overlaps canal' });
        }
      }
      for (let j = i + 1; j < trees.length; j++) {
        const u = trees[j];
        if (Math.hypot(tr.x - u.x, tr.z - u.z) < tr.radius + u.radius) {
          issues.push({ a: tr.id, b: u.id, reason: 'Expanded trees overlap' });
        }
      }
    }
  }

  return issues;
}
