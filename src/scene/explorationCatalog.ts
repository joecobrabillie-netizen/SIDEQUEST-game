import { BUILDINGS, MARKET_STALLS, WORLD_CONFIG } from './layout';
import {
  ARTISAN_CONFIG,
  ARTISAN_STALLS,
  ARTISAN_WORKSHOPS,
  OUTDOOR_WORKSHOPS,
} from './artisanLayout';
import { GARDEN_CONFIG, GARDEN_PAVILIONS, GARDEN_PONDS } from './gardenLayout';
import { ADVENTURE_CONFIG, ADVENTURE_RUINS } from './adventureLayout';
import { LANTERN_BUILDINGS, LANTERN_CONFIG, LANTERN_FOUNTAINS } from './lanternLayout';
import { hasAccessibleInterior } from './interiors/interiorRegistry';

export type ExplorationLevel = 'overview' | 'district' | 'element' | 'interior';

export type DistrictId = 'place-centrale' | 'artisan' | 'garden' | 'adventure' | 'lanterns';

export type ElementCategory =
  | 'Bâtiment'
  | 'Atelier'
  | 'Échoppe'
  | 'Fontaine'
  | 'Bassin'
  | 'Pavillon'
  | 'Ruine'
  | 'Lieu secret'
  | 'Pont';

export interface DistrictBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface DistrictDefinition {
  id: DistrictId;
  name: string;
  shortName: string;
  description: string;
  bounds: DistrictBounds;
  center: [number, number, number];
  markerAnchor: [number, number, number];
  boundingRadius: number;
  highlightRadius: number;
  cameraAzimuthRad: number;
  cameraElevationRad: number;
  cameraPadding: number;
}

export interface ExplorationElement {
  id: string;
  districtId: DistrictId;
  name: string;
  category: ElementCategory;
  description: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  focusRadius: number;
  cameraAzimuthRad: number;
  cameraElevationRad: number;
  hasInterior: boolean;
}

export interface ExplorationState {
  level: ExplorationLevel;
  districtId: DistrictId | null;
  elementId: string | null;
}

export type ExplorationAction =
  | { type: 'SELECT_DISTRICT'; districtId: DistrictId }
  | { type: 'SELECT_ELEMENT'; elementId: string }
  | { type: 'ENTER_INTERIOR'; elementId?: string }
  | { type: 'EXIT_INTERIOR' }
  | { type: 'BACK_TO_DISTRICT' }
  | { type: 'BACK_TO_OVERVIEW' }
  | { type: 'GO_BACK' };

export interface CameraFramingResult {
  position: [number, number, number];
  target: [number, number, number];
  distance: number;
}

export interface ZoomBounds {
  minDistance: number;
  maxDistance: number;
}

export const INITIAL_EXPLORATION_STATE: ExplorationState = {
  level: 'overview',
  districtId: null,
  elementId: null,
};

/**
 * Full-world overview framing parameters spanning all 5 districts:
 * X in [-156, 102] (center -27), Z in [-156, 88] (center -34).
 */
export const WORLD_OVERVIEW_CONFIG = {
  center: [-27, 2, -28] as [number, number, number],
  boundingRadius: 132,
  azimuthRad: 0.42, // Slight SE three-quarter angle showcasing facades, roofs, water & paths
  elevationRad: 0.86, // ~49 degrees elevation for clear map legibility without flatness
  padding: 1.08,
} as const;

/**
 * All 5 existing districts of SIDEQUEST with exact world coordinates and generous framing radii.
 */
export const DISTRICTS: readonly DistrictDefinition[] = [
  {
    id: 'place-centrale',
    name: 'Place Centrale',
    shortName: 'Place Centrale',
    description:
      'Le cœur pavé de SIDEQUEST, animé autour de sa fontaine, de ses maisons à colombages et de ses étals colorés.',
    bounds: {
      minX: -WORLD_CONFIG.terrainHalf,
      maxX: WORLD_CONFIG.terrainHalf,
      minZ: -WORLD_CONFIG.terrainHalf,
      maxZ: WORLD_CONFIG.terrainHalf,
    },
    center: [0, 2.0, 0],
    markerAnchor: [0, 12.5, 0],
    boundingRadius: 34,
    highlightRadius: 28,
    cameraAzimuthRad: 0.72,
    cameraElevationRad: 0.74,
    cameraPadding: 1.12,
  },
  {
    id: 'artisan',
    name: 'Quartier des Artisans',
    shortName: 'Artisans',
    description:
      'À l’est de la place, quatre ateliers animés — Forge, Menuiserie, Tissage et Poterie — bordent une place marchande.',
    bounds: {
      minX: ARTISAN_CONFIG.terrainMinX,
      maxX: ARTISAN_CONFIG.terrainMaxX,
      minZ: -ARTISAN_CONFIG.terrainHalfZ,
      maxZ: ARTISAN_CONFIG.terrainHalfZ,
    },
    center: [68, 2.0, 0],
    markerAnchor: [68, 12.0, 0],
    boundingRadius: 27,
    highlightRadius: 23,
    cameraAzimuthRad: 0.68,
    cameraElevationRad: 0.7,
    cameraPadding: 1.14,
  },
  {
    id: 'garden',
    name: 'Jardin des Rencontres',
    shortName: 'Jardin',
    description:
      'Un parc paisible au sud mêlant bassins aux nénuphars, ponts de bois, pavillons fleuris et allées de pierre.',
    bounds: {
      minX: GARDEN_CONFIG.minX,
      maxX: GARDEN_CONFIG.maxX,
      minZ: GARDEN_CONFIG.minZ,
      maxZ: GARDEN_CONFIG.maxZ,
    },
    center: [0, 1.5, GARDEN_CONFIG.centerZ],
    markerAnchor: [0, 11.5, GARDEN_CONFIG.centerZ],
    boundingRadius: 29,
    highlightRadius: 24,
    cameraAzimuthRad: 0.62,
    cameraElevationRad: 0.76,
    cameraPadding: 1.14,
  },
  {
    id: 'adventure',
    name: 'Terres d’Aventure',
    shortName: 'Aventure',
    description:
      'Au nord, des sentiers forestiers franchissent un ruisseau vers une clairière de ruines anciennes et une grotte secrète.',
    bounds: {
      minX: ADVENTURE_CONFIG.minX,
      maxX: ADVENTURE_CONFIG.maxX,
      minZ: ADVENTURE_CONFIG.minZ,
      maxZ: ADVENTURE_CONFIG.maxZ,
    },
    center: [-4, 2.5, -104],
    markerAnchor: [-2, 16.0, -104],
    boundingRadius: 48,
    highlightRadius: 38,
    cameraAzimuthRad: 0.54,
    cameraElevationRad: 0.72,
    cameraPadding: 1.12,
  },
  {
    id: 'lanterns',
    name: 'Cité des Lanternes',
    shortName: 'Lanternes',
    description:
      'À l’ouest, cinq ruelles pavées et douze grandes lanternes dorées illuminent une place entourée de fontaines et de façades chaleureuses.',
    bounds: {
      minX: LANTERN_CONFIG.minX,
      maxX: LANTERN_CONFIG.maxX,
      minZ: LANTERN_CONFIG.minZ,
      maxZ: LANTERN_CONFIG.maxZ,
    },
    center: [LANTERN_CONFIG.plazaCenterX, 2.5, LANTERN_CONFIG.plazaCenterZ],
    markerAnchor: [LANTERN_CONFIG.plazaCenterX, 15.0, LANTERN_CONFIG.plazaCenterZ],
    boundingRadius: 50,
    highlightRadius: 40,
    cameraAzimuthRad: 0.64,
    cameraElevationRad: 0.72,
    cameraPadding: 1.12,
  },
] as const;

const PLAZA_BUILDING_DESCRIPTIONS: Record<string, string> = {
  'bldg-nw':
    'Point de ralliement des aventuriers où s’affichent les cartes, annonces et nouvelles expéditions du royaume.',
  'bldg-ne':
    'Boutique parfumée aux plantes séchées, élixirs apaisants et remèdes cueillis dans les jardins voisins.',
  'bldg-w':
    'Four à pierre toujours tiède d’où s’échappent des pains dorés et brioches destinés à la place.',
  'bldg-e':
    'Maison accueillante à colombages offrant gîte chaleureux, tables conviviales et vue directe sur la fontaine.',
  'bldg-sw':
    'Échoppe minutieuse où manuscrits, carnets de voyage et grimoires sont reliés à la main.',
  'bldg-se':
    'Archive lumineuse conservant les plans des quartiers, chemins forestiers et repères secrets de SIDEQUEST.',
};

const ARTISAN_WORKSHOP_DESCRIPTIONS: Record<string, string> = {
  'workshop-menuiserie':
    'Atelier parfumé au bois fraîchement raboté où charpentes, bancs et enseignes prennent forme.',
  'workshop-forge':
    'Cœur battant du quartier : le foyer ardent et l’enclume façonnent ferrures, lanternes et outils robustes.',
  'workshop-tissage':
    'Métiers à tisser animés produisant les auvents lavande et rose ainsi que des étoffes brodées.',
  'workshop-poterie':
    'Atelier d’argile et de terre cuite façonnant les vasques fleuries, cruches et tuiles du village.',
};

const LANTERN_BUILDING_DESCRIPTIONS: Record<string, string> = {
  'lantern-bldg-nw':
    'Demeure des gardiens chargés d’entretenir et d’allumer les douze grandes lanternes chaque soir.',
  'lantern-bldg-ne':
    'Auberge chaleureuse aux fenêtres dorées, réputée pour son salon paisible illuminé de lampions.',
  'lantern-bldg-sw':
    'Atelier délicat où sont assemblés lanternes de papier, armatures en bois et verres ambrés.',
  'lantern-bldg-se':
    'Grande halle dédiée à la cire dorée, aux bougies parfumées et aux flammes douces de la cité.',
  'lantern-bldg-gate-n':
    'Pavillon d’entrée encadrant l’avenue illuminée qui relie la Cité des Lanternes à la Place Centrale.',
  'lantern-bldg-gate-s':
    'Pavillon jumeau marquant le seuil sud de la ruelle des lanternes face aux jardins.',
};

const RUIN_DESCRIPTIONS: Record<string, string> = {
  'ruin-arch':
    'Arche monumentale de pierre patinée marquant l’entrée ancestrale de la grande clairière forestière.',
  'ruin-wall':
    'Vestige d’un ancien rempart couvert de mousse, témoin discret d’une cité disparue.',
  'ruin-tower-base':
    'Massif socle de pierre dominant l’est de la clairière et offrant un repère visible de loin.',
};

function buildExplorationElements(): ExplorationElement[] {
  const list: ExplorationElement[] = [];

  // 1. Place Centrale: Central Fountain + 6 Buildings + 2 Market Stalls
  list.push({
    id: 'CentralFountain',
    districtId: 'place-centrale',
    name: 'Fontaine Centrale',
    category: 'Fontaine',
    description:
      'Bassin octogonal en pierre claire alimenté par un jet d’eau limpide au croisement des quatre avenues.',
    x: 0,
    y: 2.0,
    z: 0,
    radius: 3.8,
    focusRadius: 6.2,
    cameraAzimuthRad: 0.72,
    cameraElevationRad: 0.58,
    hasInterior: hasAccessibleInterior('CentralFountain'),
  });

  for (const b of BUILDINGS) {
    const footprintRadius = Math.hypot(b.width, b.depth) * 0.5;
    list.push({
      id: b.id,
      districtId: 'place-centrale',
      name: b.name,
      category: 'Bâtiment',
      description:
        PLAZA_BUILDING_DESCRIPTIONS[b.id] ??
        'Maison médiévale à colombages bordant la Place Centrale.',
      x: b.x,
      y: b.wallHeight * 0.55,
      z: b.z,
      radius: footprintRadius,
      focusRadius: Math.max(8.5, footprintRadius * 1.35),
      cameraAzimuthRad: b.rotationY + 0.45,
      cameraElevationRad: 0.56,
      hasInterior: hasAccessibleInterior(b.id),
    });
  }

  for (const s of MARKET_STALLS) {
    list.push({
      id: s.id,
      districtId: 'place-centrale',
      name: s.name,
      category: 'Échoppe',
      description:
        s.goodsType === 'potions'
          ? 'Étal en bois garni de fioles colorées, bouquets frais et herbes odorantes sous un auvent lavande.'
          : 'Étal gourmand proposant miches croustillantes, épices douces et pâtisseries du jour.',
      x: s.x,
      y: 1.8,
      z: s.z,
      radius: 3.0,
      focusRadius: 5.8,
      cameraAzimuthRad: s.rotationY + 0.4,
      cameraElevationRad: 0.55,
      hasInterior: hasAccessibleInterior(s.id),
    });
  }

  // 2. Quartier des Artisans: 4 Workshops + 3 Stalls + 2 Outdoor Work Areas
  for (const w of ARTISAN_WORKSHOPS) {
    const footprintRadius = Math.hypot(w.width, w.depth) * 0.5;
    list.push({
      id: w.id,
      districtId: 'artisan',
      name: w.name,
      category: 'Atelier',
      description:
        ARTISAN_WORKSHOP_DESCRIPTIONS[w.id] ??
        'Atelier d’artisanat médiéval ouvrant sur la place pavée.',
      x: w.x,
      y: w.wallHeight * 0.55,
      z: w.z,
      radius: footprintRadius,
      focusRadius: Math.max(8.0, footprintRadius * 1.45),
      cameraAzimuthRad: w.rotationY + 0.5,
      cameraElevationRad: 0.56,
      hasInterior: hasAccessibleInterior(w.id),
    });
  }

  for (const st of ARTISAN_STALLS) {
    list.push({
      id: st.id,
      districtId: 'artisan',
      name: st.name,
      category: 'Échoppe',
      description:
        'Comptoir en bois présentant les créations fraîches des artisans du quartier sous son auvent rayé.',
      x: st.x,
      y: 1.7,
      z: st.z,
      radius: 2.8,
      focusRadius: 5.5,
      cameraAzimuthRad: st.rotationY + 0.45,
      cameraElevationRad: 0.54,
      hasInterior: hasAccessibleInterior(st.id),
    });
  }

  for (const ow of OUTDOOR_WORKSHOPS) {
    list.push({
      id: ow.id,
      districtId: 'artisan',
      name: ow.name,
      category: 'Atelier',
      description:
        ow.craft === 'forge'
          ? 'Espace de travail en plein air muni d’une enclume, de soufflets et d’outils de ferronnerie.'
          : 'Établi extérieur garni de poutres, copeaux et outils de charpente prêts à l’emploi.',
      x: ow.x,
      y: 1.4,
      z: ow.z,
      radius: 3.1,
      focusRadius: 6.0,
      cameraAzimuthRad: 0.58,
      cameraElevationRad: 0.58,
      hasInterior: hasAccessibleInterior(ow.id),
    });
  }

  // 3. Jardin des Rencontres: 2 Ponds + 4 Open Pavilions
  for (const pond of GARDEN_PONDS) {
    list.push({
      id: pond.id,
      districtId: 'garden',
      name: pond.name,
      category: 'Bassin',
      description:
        'Bassin paisible traversé par un petit pont de bois arqué, parsemé de nénuphars et de reflets clairs.',
      x: pond.x,
      y: 1.2,
      z: pond.z,
      radius: 7.2,
      focusRadius: 10.5,
      cameraAzimuthRad: 0.6,
      cameraElevationRad: 0.62,
      hasInterior: hasAccessibleInterior(pond.id),
    });
  }

  for (const pav of GARDEN_PAVILIONS) {
    list.push({
      id: pav.id,
      districtId: 'garden',
      name: pav.name,
      category: 'Pavillon',
      description:
        'Pavillon ouvert habillé de plantes grimpantes et coiffé d’un toit doux, idéal pour une halte ombragée.',
      x: pav.x,
      y: 2.8,
      z: pav.z,
      radius: 5.6,
      focusRadius: 9.0,
      cameraAzimuthRad: 0.65,
      cameraElevationRad: 0.56,
      hasInterior: hasAccessibleInterior(pav.id),
    });
  }

  // 4. Terres d'Aventure: Wooden Bridge + 3 Ancient Ruins + Secret Grotto
  list.push({
    id: 'AdventureWoodenBridge16x8',
    districtId: 'adventure',
    name: 'Pont de Bois du Ruisseau',
    category: 'Pont',
    description:
      'Grand pont de charpente enjambant le ruisseau clair qui sépare la forêt d’entrée de la clairière des ruines.',
    x: ADVENTURE_CONFIG.bridgeX,
    y: 1.6,
    z: ADVENTURE_CONFIG.streamCenterZ,
    radius: 8.5,
    focusRadius: 12.5,
    cameraAzimuthRad: 0.72,
    cameraElevationRad: 0.58,
    hasInterior: hasAccessibleInterior('AdventureWoodenBridge16x8'),
  });

  for (const r of ADVENTURE_RUINS) {
    const radius = Math.hypot(r.width, r.depth) * 0.5;
    list.push({
      id: r.id,
      districtId: 'adventure',
      name: r.name,
      category: 'Ruine',
      description:
        RUIN_DESCRIPTIONS[r.id] ?? 'Ruine ancienne en pierre sculptée veille sur la clairière.',
      x: r.x,
      y: r.height * 0.42,
      z: r.z,
      radius: Math.max(5.5, radius),
      focusRadius: Math.max(10.5, Math.max(radius, r.height * 0.65) * 1.4),
      cameraAzimuthRad: 0.58,
      cameraElevationRad: 0.56,
      hasInterior: hasAccessibleInterior(r.id),
    });
  }

  const grotto = ADVENTURE_CONFIG.secretGrotto;
  list.push({
    id: grotto.id,
    districtId: 'adventure',
    name: grotto.name,
    category: 'Lieu secret',
    description:
      'Refuge dissimulé au bout d’un sentier boisé entre fougères et buissons fleuris, ouvrant sur un sanctuaire ancien.',
    x: grotto.x,
    y: 3.2,
    z: grotto.z,
    radius: 7.8,
    focusRadius: 11.5,
    cameraAzimuthRad: 0.68,
    cameraElevationRad: 0.56,
    hasInterior: hasAccessibleInterior(grotto.id),
  });

  // 5. Cité des Lanternes: 6 Grand Buildings + 2 Fountains
  for (const lb of LANTERN_BUILDINGS) {
    const radius = Math.hypot(lb.width, lb.depth) * 0.5;
    const facingAzimuth =
      lb.facing === 'south'
        ? 0.48
        : lb.facing === 'north'
          ? Math.PI + 0.48
          : lb.facing === 'east'
            ? Math.PI * 0.5 + 0.4
            : -Math.PI * 0.5 + 0.4;
    list.push({
      id: lb.id,
      districtId: 'lanterns',
      name: lb.name,
      category: 'Bâtiment',
      description:
        LANTERN_BUILDING_DESCRIPTIONS[lb.id] ??
        'Façade en pierre et colombages illuminée par une grande fenêtre dorée.',
      x: lb.x,
      y: lb.height * 0.52,
      z: lb.z,
      radius,
      focusRadius: Math.max(11.5, radius * 1.45),
      cameraAzimuthRad: facingAzimuth,
      cameraElevationRad: 0.56,
      hasInterior: hasAccessibleInterior(lb.id),
    });
  }

  for (const f of LANTERN_FOUNTAINS) {
    list.push({
      id: f.id,
      districtId: 'lanterns',
      name: f.id.includes('west') ? 'Fontaine Ouest des Lanternes' : 'Fontaine Est des Lanternes',
      category: 'Fontaine',
      description:
        'Large fontaine décorative reflétant la lumière chaude des lanternes sur la place illuminée.',
      x: f.x,
      y: 2.0,
      z: f.z,
      radius: f.radius + 0.8,
      focusRadius: 8.5,
      cameraAzimuthRad: 0.62,
      cameraElevationRad: 0.58,
      hasInterior: hasAccessibleInterior(f.id),
    });
  }

  return list;
}

export const EXPLORATION_ELEMENTS: readonly ExplorationElement[] = buildExplorationElements();

const DISTRICT_MAP = new Map<DistrictId, DistrictDefinition>(
  DISTRICTS.map((d) => [d.id, d]),
);
const ELEMENT_MAP = new Map<string, ExplorationElement>(
  EXPLORATION_ELEMENTS.map((e) => [e.id, e]),
);

export function getDistrictById(id: DistrictId | null | undefined): DistrictDefinition | null {
  if (!id) return null;
  return DISTRICT_MAP.get(id) ?? null;
}

export function getElementById(id: string | null | undefined): ExplorationElement | null {
  if (!id) return null;
  return ELEMENT_MAP.get(id) ?? null;
}

export function getElementsForDistrict(districtId: DistrictId): ExplorationElement[] {
  return EXPLORATION_ELEMENTS.filter((el) => el.districtId === districtId);
}

/**
 * Computes a responsive 3D camera placement that keeps a sphere of `boundingRadius`
 * cleanly inside both vertical and horizontal viewport bounds on Desktop, Tablet, and Portrait Phone.
 */
export function computeResponsiveCameraView(params: {
  target: readonly [number, number, number];
  boundingRadius: number;
  aspect: number;
  fovDeg?: number;
  azimuthRad: number;
  elevationRad: number;
  padding?: number;
  minDistance?: number;
  maxDistance?: number;
}): CameraFramingResult {
  const safeAspect = Number.isFinite(params.aspect) && params.aspect > 0.2 ? params.aspect : 16 / 9;
  const fovDeg = params.fovDeg ?? WORLD_CONFIG.cameraFov;
  const padding = params.padding ?? 1.12;

  const vFov = (fovDeg * Math.PI) / 180;
  const hFov = 2 * Math.atan(Math.tan(vFov * 0.5) * safeAspect);
  const limitingHalfFov = Math.max(0.14, Math.min(vFov, hFov) * 0.5);

  let distance = (params.boundingRadius * padding) / Math.sin(limitingHalfFov);
  if (typeof params.minDistance === 'number') {
    distance = Math.max(params.minDistance, distance);
  }
  if (typeof params.maxDistance === 'number') {
    distance = Math.min(params.maxDistance, distance);
  }

  const cosEl = Math.cos(params.elevationRad);
  const sinEl = Math.sin(params.elevationRad);
  const offsetX = distance * cosEl * Math.sin(params.azimuthRad);
  const offsetY = distance * sinEl;
  const offsetZ = distance * cosEl * Math.cos(params.azimuthRad);

  return {
    target: [params.target[0], params.target[1], params.target[2]],
    position: [
      params.target[0] + offsetX,
      params.target[1] + offsetY,
      params.target[2] + offsetZ,
    ],
    distance,
  };
}

export function computeOverviewCameraView(aspect: number): CameraFramingResult {
  return computeResponsiveCameraView({
    target: WORLD_OVERVIEW_CONFIG.center,
    boundingRadius: WORLD_OVERVIEW_CONFIG.boundingRadius,
    aspect,
    azimuthRad: WORLD_OVERVIEW_CONFIG.azimuthRad,
    elevationRad: WORLD_OVERVIEW_CONFIG.elevationRad,
    padding: WORLD_OVERVIEW_CONFIG.padding,
    minDistance: 210,
    maxDistance: 960,
  });
}

export function computeDistrictCameraView(
  districtId: DistrictId,
  aspect: number,
): CameraFramingResult {
  const district = getDistrictById(districtId) ?? DISTRICTS[0];
  return computeResponsiveCameraView({
    target: district.center,
    boundingRadius: district.boundingRadius,
    aspect,
    azimuthRad: district.cameraAzimuthRad,
    elevationRad: district.cameraElevationRad,
    padding: district.cameraPadding,
    minDistance: 46,
    maxDistance: 280,
  });
}

export function computeElementCameraView(
  elementId: string,
  aspect: number,
): CameraFramingResult | null {
  const element = getElementById(elementId);
  if (!element) return null;
  return computeResponsiveCameraView({
    target: [element.x, element.y, element.z],
    boundingRadius: element.focusRadius,
    aspect,
    azimuthRad: element.cameraAzimuthRad,
    elevationRad: element.cameraElevationRad,
    padding: 1.18,
    minDistance: 22,
    maxDistance: 95,
  });
}

export function getZoomBoundsForLevel(level: ExplorationLevel, aspect: number): ZoomBounds {
  switch (level) {
    case 'overview': {
      const overview = computeOverviewCameraView(aspect);
      return {
        minDistance: 40,
        maxDistance: Math.max(460, Math.ceil(overview.distance * 1.22)),
      };
    }
    case 'district': {
      const safeAspect = Number.isFinite(aspect) && aspect > 0.2 ? aspect : 1.5;
      const portraitBoost = safeAspect < 0.85 ? 1.45 : 1.0;
      return {
        minDistance: 24,
        maxDistance: Math.round(220 * portraitBoost),
      };
    }
    case 'element':
      return {
        minDistance: 14,
        maxDistance: 120,
      };
    case 'interior':
      return {
        minDistance: 5.5,
        maxDistance: 18,
      };
  }
}

/**
 * Resolves which of the 5 districts contains or generously borders a world XZ point.
 */
export function resolveDistrictAtPoint(x: number, z: number, margin = 10): DistrictId | null {
  // Exact bounding-box match first
  for (const d of DISTRICTS) {
    if (
      x >= d.bounds.minX &&
      x <= d.bounds.maxX &&
      z >= d.bounds.minZ &&
      z <= d.bounds.maxZ
    ) {
      return d.id;
    }
  }
  // Generous margin fallback for touch ease near meadow edges
  let bestId: DistrictId | null = null;
  let bestDist = margin;
  for (const d of DISTRICTS) {
    const clampedX = Math.max(d.bounds.minX, Math.min(x, d.bounds.maxX));
    const clampedZ = Math.max(d.bounds.minZ, Math.min(z, d.bounds.maxZ));
    const dist = Math.hypot(x - clampedX, z - clampedZ);
    if (dist <= bestDist) {
      bestDist = dist;
      bestId = d.id;
    }
  }
  return bestId;
}

/**
 * Resolves the nearest selectable element within generous touch proximity of a world XZ point.
 */
export function resolveElementNearPoint(
  x: number,
  z: number,
  preferredDistrictId?: DistrictId | null,
  extraMargin = 2.4,
): ExplorationElement | null {
  let best: ExplorationElement | null = null;
  let bestScore = Infinity;

  for (const el of EXPLORATION_ELEMENTS) {
    if (preferredDistrictId && el.districtId !== preferredDistrictId) continue;
    const dist = Math.hypot(x - el.x, z - el.z);
    const hitRadius = el.radius + extraMargin;
    if (dist <= hitRadius && dist < bestScore) {
      bestScore = dist;
      best = el;
    }
  }

  return best;
}

/**
 * Pure 4-level exploration navigation state machine ensuring clear back navigation at every depth.
 */
export function reduceExplorationState(
  state: ExplorationState,
  action: ExplorationAction,
): ExplorationState {
  switch (action.type) {
    case 'SELECT_DISTRICT': {
      if (!getDistrictById(action.districtId)) return state;
      return {
        level: 'district',
        districtId: action.districtId,
        elementId: null,
      };
    }
    case 'SELECT_ELEMENT': {
      const element = getElementById(action.elementId);
      if (!element) return state;
      return {
        level: 'element',
        districtId: element.districtId,
        elementId: element.id,
      };
    }
    case 'ENTER_INTERIOR': {
      const targetId = action.elementId ?? state.elementId;
      const element = getElementById(targetId);
      if (!element || !element.hasInterior) return state;
      return {
        level: 'interior',
        districtId: element.districtId,
        elementId: element.id,
      };
    }
    case 'EXIT_INTERIOR': {
      if (state.level !== 'interior') return state;
      if (state.elementId && state.districtId) {
        return {
          level: 'element',
          districtId: state.districtId,
          elementId: state.elementId,
        };
      }
      return INITIAL_EXPLORATION_STATE;
    }
    case 'BACK_TO_DISTRICT': {
      if (!state.districtId) return INITIAL_EXPLORATION_STATE;
      return {
        level: 'district',
        districtId: state.districtId,
        elementId: null,
      };
    }
    case 'BACK_TO_OVERVIEW':
      return INITIAL_EXPLORATION_STATE;
    case 'GO_BACK': {
      if (state.level === 'interior') {
        return {
          level: 'element',
          districtId: state.districtId,
          elementId: state.elementId,
        };
      }
      if (state.level === 'element') {
        return state.districtId
          ? { level: 'district', districtId: state.districtId, elementId: null }
          : INITIAL_EXPLORATION_STATE;
      }
      return INITIAL_EXPLORATION_STATE;
    }
  }
}
