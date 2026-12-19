export type ActiveWorldScene = 'universe' | 'artisan-scene';

export interface UniverseCameraSnapshot {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
  minDistance: number;
  maxDistance: number;
  fogNear: number;
  fogFar: number;
}

export interface ArtisanImmersiveCameraView {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
  pitchDownDeg: number;
  height: number;
  isPortraitPhone: boolean;
  minDistance: number;
  maxDistance: number;
}

export interface ArtisanSceneTransition {
  from: ActiveWorldScene;
  to: ActiveWorldScene;
  startedAtMs: number;
  durationMs: number;
  swapped: boolean;
}

export interface TransitionSample {
  progress: number;
  opacity: number;
  shouldSwap: boolean;
  completed: boolean;
  phase: 'fading-out' | 'fading-in' | 'idle';
}

export const ARTISAN_IMMERSIVE_CAMERA_CONFIG = {
  /** Human-height camera elevation strictly 2.0 units above ground */
  cameraHeight: 2.0,
  /** Strictly 5 degrees downward tilt */
  pitchDownDeg: 5.0,
  /** PC and tablet vertical field of view */
  desktopTabletFov: 55,
  /** Portrait phone vertical field of view */
  portraitPhoneFov: 65,
  /** Viewport width threshold below which a vertical viewport is treated as portrait phone */
  portraitPhoneMaxWidth: 600,
  /** Orbit target distance along the -5deg ray so targetY = 2.0 - 20 * tan(5deg) ~= 0.25 */
  focusDistance: 20.0,
  /** Minimum viewport occupancy target (90%) */
  minViewportOccupancy: 0.9,
  /** Comfortable human-scale orbit zoom bounds */
  minDistance: 6,
  maxDistance: 95,
} as const;

export const ARTISAN_SCENE_CONFIG = {
  /** Exact 1.0-second progressive fade transition duration */
  transitionDurationMs: 1000,
  /** Midpoint where universe has fully faded out and solo Artisan scene swaps in */
  swapProgressThreshold: 0.5,
  /** Minimum interactive touch target size in CSS pixels for the return button */
  returnButtonMinPx: 48,
  /** Solo Artisan Quarter walking bounds (includes welcoming cobbled street approach) */
  soloWalkBounds: {
    minX: 43,
    maxX: 160,
    minZ: -31,
    maxZ: 31,
  },
} as const;

/**
 * Smooth cosine-eased fade opacity curve over [0, 1]:
 * - 0.0 -> 0.0 (start)
 * - 0.5 -> 1.0 (peak fade at midpoint swap)
 * - 1.0 -> 0.0 (new scene fully visible)
 */
export function computeFadeTransitionOpacity(progress: number): number {
  const t = Math.max(0, Math.min(1, progress));
  if (t <= 0.5) {
    const local = t * 2; // 0 -> 1
    return 0.5 - 0.5 * Math.cos(Math.PI * local);
  }
  const local = (t - 0.5) * 2; // 0 -> 1
  return 0.5 + 0.5 * Math.cos(Math.PI * local);
}

/**
 * Creates a fresh 1-second progressive transition descriptor between Universe and Solo Artisan scenes.
 */
export function createArtisanSceneTransition(
  from: ActiveWorldScene,
  to: ActiveWorldScene,
  nowMs: number,
  durationMs: number = ARTISAN_SCENE_CONFIG.transitionDurationMs,
): ArtisanSceneTransition {
  return {
    from,
    to,
    startedAtMs: nowMs,
    durationMs: Math.max(1, durationMs),
    swapped: false,
  };
}

/**
 * Evaluates a running 1-second transition at timestamp `nowMs`.
 * Signals `shouldSwap = true` exactly once as soon as progress crosses the 0.5 midpoint.
 */
export function sampleArtisanSceneTransition(
  transition: ArtisanSceneTransition | null,
  nowMs: number,
): TransitionSample {
  if (!transition) {
    return {
      progress: 0,
      opacity: 0,
      shouldSwap: false,
      completed: true,
      phase: 'idle',
    };
  }

  const elapsed = Math.max(0, nowMs - transition.startedAtMs);
  const progress = Math.min(1, elapsed / transition.durationMs);
  const opacity = computeFadeTransitionOpacity(progress);
  const shouldSwap = !transition.swapped && progress >= ARTISAN_SCENE_CONFIG.swapProgressThreshold;
  const completed = progress >= 1;
  const phase = completed ? 'idle' : progress < 0.5 ? 'fading-out' : 'fading-in';

  return {
    progress,
    opacity,
    shouldSwap,
    completed,
    phase,
  };
}

/**
 * Computes the human-height immersive street camera for the standalone Quartier des Artisans scene:
 * - Strictly 2.0 units above ground, pitched 5.0° downward (never isometric).
 * - FOV 55° on PC & tablet; FOV 65° on portrait phone (width < 600 && height > width).
 * - Looks west down the sunlit cobbled Artisan Avenue toward all 4 workshops, 3 market boutiques,
 *   outdoor forge, hanging guild signs, golden lanterns, flower pots, and the welcoming timber archway.
 * - Automatically adjusts camera pullback and subtle lateral alignment on narrow/portrait screens
 *   so no important workshop or boutique is cropped and foreground buildings keep breathing room.
 */
export function computeArtisanImmersiveCamera(
  viewportWidth: number,
  viewportHeight: number,
): ArtisanImmersiveCameraView {
  const safeW = Math.max(1, Number.isFinite(viewportWidth) ? viewportWidth : 1280);
  const safeH = Math.max(1, Number.isFinite(viewportHeight) ? viewportHeight : 720);
  const aspect = safeW / safeH;

  const isPortraitPhone =
    safeW < ARTISAN_IMMERSIVE_CAMERA_CONFIG.portraitPhoneMaxWidth && safeH > safeW;
  const fov = isPortraitPhone
    ? ARTISAN_IMMERSIVE_CAMERA_CONFIG.portraitPhoneFov
    : ARTISAN_IMMERSIVE_CAMERA_CONFIG.desktopTabletFov;

  const halfVRad = ((fov * 0.5) * Math.PI) / 180;
  const tanHalfH = Math.tan(halfVRad) * aspect;

  // Frame both near workshops (Forge & Atelier de Poterie at x in [74, 82], z in [-18, +18])
  // with comfortable outer roof & gable breathing room on every viewport ratio.
  const requiredSpanHalfZ = 21.0;
  const requiredDistFromNearWorkshops = requiredSpanHalfZ / Math.max(0.24, tanHalfH);
  const rawCamX = Math.max(107.5, 80.5 + requiredDistFromNearWorkshops);
  const camX = Math.min(156.0, rawCamX);

  // Subtle lateral alignment on narrow portrait viewports keeps both sides balanced
  // while leaving the sunlit cobbled street flowing straight down the center.
  const portraitShiftT = Math.max(0, Math.min(1, (camX - 116) / 28));
  const camZ = -1.6 * portraitShiftT;

  const aimX = 67.0;
  const aimZ = 0.0;
  const dx = aimX - camX;
  const dz = aimZ - camZ;
  const horizLen = Math.hypot(dx, dz) || 1;
  const dirX = dx / horizLen;
  const dirZ = dz / horizLen;

  const height = ARTISAN_IMMERSIVE_CAMERA_CONFIG.cameraHeight;
  const pitchDownDeg = ARTISAN_IMMERSIVE_CAMERA_CONFIG.pitchDownDeg;
  const pitchRad = (pitchDownDeg * Math.PI) / 180;
  const focusDist = ARTISAN_IMMERSIVE_CAMERA_CONFIG.focusDistance;

  const targetX = camX + dirX * focusDist;
  const targetZ = camZ + dirZ * focusDist;
  const targetY = height - focusDist * Math.tan(pitchRad);

  return {
    position: [Number(camX.toFixed(3)), height, Number(camZ.toFixed(3))],
    target: [Number(targetX.toFixed(3)), Number(targetY.toFixed(4)), Number(targetZ.toFixed(3))],
    fov,
    pitchDownDeg,
    height,
    isPortraitPhone,
    minDistance: ARTISAN_IMMERSIVE_CAMERA_CONFIG.minDistance,
    maxDistance: ARTISAN_IMMERSIVE_CAMERA_CONFIG.maxDistance,
  };
}

/**
 * Clamps horizontal movement strictly inside the standalone Quartier des Artisans bounds.
 */
export function clampTargetToArtisanSoloScene(x: number, z: number): { x: number; z: number } {
  const { minX, maxX, minZ, maxZ } = ARTISAN_SCENE_CONFIG.soloWalkBounds;
  return {
    x: Math.max(minX, Math.min(maxX, x)),
    z: Math.max(minZ, Math.min(maxZ, z)),
  };
}

/**
 * Clones a Universe camera snapshot cleanly so later camera mutations never corrupt the saved view.
 */
export function cloneUniverseCameraSnapshot(
  snapshot: UniverseCameraSnapshot,
): UniverseCameraSnapshot {
  return {
    position: [snapshot.position[0], snapshot.position[1], snapshot.position[2]],
    target: [snapshot.target[0], snapshot.target[1], snapshot.target[2]],
    fov: snapshot.fov,
    minDistance: snapshot.minDistance,
    maxDistance: snapshot.maxDistance,
    fogNear: snapshot.fogNear,
    fogFar: snapshot.fogFar,
  };
}
