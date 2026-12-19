import {
  ARTISAN_STALLS,
  ARTISAN_WORKSHOPS,
  OUTDOOR_WORKSHOPS,
} from './artisanLayout';
import { getElementById, type ElementCategory } from './explorationCatalog';
import { hasAccessibleInterior } from './interiors/interiorRegistry';
import { PALETTE } from './palette';

export type ArtisanPlaceKind = 'workshop' | 'stall' | 'outdoor';

export interface ArtisanSelectablePlace {
  id: string;
  name: string;
  category: ElementCategory;
  description: string;
  kind: ArtisanPlaceKind;
  x: number;
  z: number;
  width: number;
  depth: number;
  wallHeight: number;
  roofHeight: number;
  rotationY: number;
  labelY: number;
  hasInterior: boolean;
}

export interface ProjectedArtisanPlace {
  id: string;
  name: string;
  category: ElementCategory;
  screenX: number;
  screenY: number;
  labelX: number;
  labelY: number;
  hitMinX: number;
  hitMaxX: number;
  hitMinY: number;
  hitMaxY: number;
  depth: number;
  visible: boolean;
}

export interface ArtisanPlaceLabelOverlay {
  id: string;
  name: string;
  category: ElementCategory;
  x: number;
  y: number;
  state: 'hovered' | 'selected';
}

export interface ArtisanSelectionSnapshot {
  hoveredId: string | null;
  selectedId: string | null;
  activeLabels: ArtisanPlaceLabelOverlay[];
}

export interface ArtisanSelectionState {
  hoveredId: string | null;
  selectedId: string | null;
}

export type ArtisanSelectionAction =
  | { type: 'HOVER'; placeId: string | null }
  | { type: 'SELECT'; placeId: string | null }
  | { type: 'CLEAR' };

export const ARTISAN_SELECTION_CONFIG = {
  /** Required golden highlight color (#D9A441) */
  outlineHex: PALETTE.lanternGold,
  outlineCssHex: '#D9A441',
  /** Minimum interactive touch target width & height in CSS pixels */
  minTouchTargetPx: 48,
  /** Selecting a place in Quartier des Artisans must NEVER trigger additional camera zoom */
  zoomOnSelect: false,
} as const;

export const INITIAL_ARTISAN_SELECTION_STATE: ArtisanSelectionState = {
  hoveredId: null,
  selectedId: null,
};

function buildArtisanSelectablePlaces(): ArtisanSelectablePlace[] {
  const places: ArtisanSelectablePlace[] = [];

  for (const w of ARTISAN_WORKSHOPS) {
    const meta = getElementById(w.id);
    places.push({
      id: w.id,
      name: meta?.name ?? w.name,
      category: meta?.category ?? 'Atelier',
      description:
        meta?.description ?? 'Atelier d’artisanat médiéval ouvrant sur la place pavée.',
      kind: 'workshop',
      x: w.x,
      z: w.z,
      width: w.width,
      depth: w.depth,
      wallHeight: w.wallHeight,
      roofHeight: w.roofHeight,
      rotationY: w.rotationY,
      labelY: w.wallHeight + w.roofHeight + 0.8,
      hasInterior: hasAccessibleInterior(w.id),
    });
  }

  for (const s of ARTISAN_STALLS) {
    const meta = getElementById(s.id);
    places.push({
      id: s.id,
      name: meta?.name ?? s.name,
      category: meta?.category ?? 'Échoppe',
      description:
        meta?.description ??
        'Boutique en bois présentant les créations des artisans sous son auvent rayé.',
      kind: 'stall',
      x: s.x,
      z: s.z,
      width: s.width,
      depth: s.depth,
      wallHeight: 3.1,
      roofHeight: 0,
      rotationY: s.rotationY,
      labelY: 3.7,
      hasInterior: hasAccessibleInterior(s.id),
    });
  }

  for (const o of OUTDOOR_WORKSHOPS) {
    const meta = getElementById(o.id);
    places.push({
      id: o.id,
      name: meta?.name ?? o.name,
      category: meta?.category ?? 'Atelier',
      description:
        meta?.description ?? 'Espace de travail extérieur équipé d’outils et de matériaux.',
      kind: 'outdoor',
      x: o.x,
      z: o.z,
      width: o.width,
      depth: o.depth,
      wallHeight: 2.25,
      roofHeight: 0,
      rotationY: o.rotationY,
      labelY: 2.95,
      hasInterior: hasAccessibleInterior(o.id),
    });
  }

  return places;
}

export const ARTISAN_SELECTABLE_PLACES: readonly ArtisanSelectablePlace[] =
  buildArtisanSelectablePlaces();

const ARTISAN_PLACE_MAP = new Map<string, ArtisanSelectablePlace>(
  ARTISAN_SELECTABLE_PLACES.map((p) => [p.id, p]),
);

export function getArtisanPlaceById(
  id: string | null | undefined,
): ArtisanSelectablePlace | null {
  if (!id) return null;
  return ARTISAN_PLACE_MAP.get(id) ?? null;
}

/**
 * Expands any projected 2D bounding rectangle around its center so its width and height
 * are ALWAYS at least `minSizePx` (strictly >= 48px for comfortable mobile & tablet touch).
 */
export function ensureMinimumTouchBounds(
  rawMinX: number,
  rawMaxX: number,
  rawMinY: number,
  rawMaxY: number,
  minSizePx: number = ARTISAN_SELECTION_CONFIG.minTouchTargetPx,
): { minX: number; maxX: number; minY: number; maxY: number } {
  const cx = (rawMinX + rawMaxX) * 0.5;
  const cy = (rawMinY + rawMaxY) * 0.5;
  const halfW = Math.max((rawMaxX - rawMinX) * 0.5, minSizePx * 0.5);
  const halfH = Math.max((rawMaxY - rawMinY) * 0.5, minSizePx * 0.5);
  return {
    minX: cx - halfW,
    maxX: cx + halfW,
    minY: cy - halfH,
    maxY: cy + halfH,
  };
}

/**
 * Clamps a floating place name label comfortably inside the visible viewport so it stays
 * legible on PC, tablet, and portrait phone without colliding with the top bar.
 */
export function clampPlaceLabelToViewport(
  rawX: number,
  rawY: number,
  viewportWidth: number,
  viewportHeight: number,
): { x: number; y: number } {
  const safeW = Math.max(240, viewportWidth);
  const safeH = Math.max(240, viewportHeight);
  const padX = safeW < 520 ? 96 : 124;
  const minY = safeW < 520 ? 94 : 84;
  const maxY = safeH - 72;
  return {
    x: Math.round(Math.max(padX, Math.min(safeW - padX, rawX))),
    y: Math.round(Math.max(minY, Math.min(maxY, rawY))),
  };
}

/**
 * Picks the best visible Artisan place whose >= 48px projected hit box contains (clientX, clientY).
 * Prefers the closest match to the pointer center, breaking ties by nearer camera depth.
 */
export function pickProjectedArtisanPlace(
  clientX: number,
  clientY: number,
  projected: readonly ProjectedArtisanPlace[],
): ProjectedArtisanPlace | null {
  let best: ProjectedArtisanPlace | null = null;
  let bestScore = Infinity;

  for (let i = 0; i < projected.length; i++) {
    const p = projected[i];
    if (!p.visible) continue;
    if (
      clientX >= p.hitMinX &&
      clientX <= p.hitMaxX &&
      clientY >= p.hitMinY &&
      clientY <= p.hitMaxY
    ) {
      const distPx = Math.hypot(clientX - p.screenX, clientY - p.screenY);
      const score = distPx + p.depth * 14;
      if (score < bestScore) {
        bestScore = score;
        best = p;
      }
    }
  }

  return best;
}

/**
 * Pure reducer for hover and selection inside the standalone Quartier des Artisans scene.
 */
export function reduceArtisanSelectionState(
  state: ArtisanSelectionState,
  action: ArtisanSelectionAction,
): ArtisanSelectionState {
  switch (action.type) {
    case 'HOVER': {
      const nextHover =
        action.placeId && ARTISAN_PLACE_MAP.has(action.placeId) ? action.placeId : null;
      if (nextHover === state.hoveredId) return state;
      return { ...state, hoveredId: nextHover };
    }
    case 'SELECT': {
      const nextSelected =
        action.placeId && ARTISAN_PLACE_MAP.has(action.placeId) ? action.placeId : null;
      if (nextSelected === state.selectedId) return state;
      return { ...state, selectedId: nextSelected };
    }
    case 'CLEAR':
      if (state.hoveredId === null && state.selectedId === null) return state;
      return INITIAL_ARTISAN_SELECTION_STATE;
  }
}
