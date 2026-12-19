export type MoveDirectionKey = 'forward' | 'backward' | 'left' | 'right';

export interface TouchEnvProbe {
  coarsePointer: boolean;
  hoverNone: boolean;
  maxTouchPoints: number;
  viewportWidth: number;
}

export interface JoystickState {
  /** Normalized horizontal axis in [-1, 1] (+1 = right) */
  x: number;
  /** Normalized vertical axis in [-1, 1] (+1 = forward / up on screen) */
  y: number;
  /** Visual thumb offset X in pixels */
  knobX: number;
  /** Visual thumb offset Y in pixels */
  knobY: number;
  active: boolean;
}

export const PLAYER_CONTROLS_CONFIG = {
  moveSpeed: 10, // units per second
  minZoomDistance: 40,
  maxZoomDistance: 180,
  joystickDiameterPx: 120,
  joystickKnobPx: 52, // >= 48px minimum touch target
  minTouchTargetPx: 48,
  joystickDeadzone: 0.1,
  worldBounds: {
    minX: -152,
    maxX: 98,
    minZ: -152,
    maxZ: 84,
  },
} as const;

/**
 * Determines whether the current environment is a touch screen (phone/tablet/mobile emulation)
 * so the virtual joystick is hidden on desktop PCs and visible only on touch devices.
 */
export function detectTouchEnvironment(probe: TouchEnvProbe): boolean {
  if (probe.coarsePointer || probe.hoverNone) return true;
  if (probe.maxTouchPoints > 0 && probe.viewportWidth <= 1024) return true;
  return false;
}

/**
 * Maps ZQSD (AZERTY), WASD (QWERTY), and Arrow keys to directional movement axes.
 */
export function mapKeyToMoveDirection(key: string): MoveDirectionKey | null {
  switch (key.toLowerCase()) {
    case 'z':
    case 'w':
    case 'arrowup':
      return 'forward';
    case 's':
    case 'arrowdown':
      return 'backward';
    case 'q':
    case 'a':
    case 'arrowleft':
      return 'left';
    case 'd':
    case 'arrowright':
      return 'right';
    default:
      return null;
  }
}

/**
 * Computes circularly clamped virtual joystick vector and pixel knob offset.
 * Screen-up (negative dyPx) maps to forward (+y).
 */
export function computeJoystickState(
  dxPx: number,
  dyPx: number,
  maxRadiusPx: number,
): JoystickState {
  const safeRadius = Math.max(1, maxRadiusPx);
  const dist = Math.hypot(dxPx, dyPx);
  const clampedDist = Math.min(dist, safeRadius);
  const ratio = dist > 1e-6 ? clampedDist / dist : 0;

  const knobX = dxPx * ratio;
  const knobY = dyPx * ratio;
  const normMag = clampedDist / safeRadius;

  if (normMag < PLAYER_CONTROLS_CONFIG.joystickDeadzone) {
    return { x: 0, y: 0, knobX, knobY, active: false };
  }

  // Smoothly rescale beyond deadzone so movement starts softly at 0 and reaches 1 at rim
  const rescaled =
    (normMag - PLAYER_CONTROLS_CONFIG.joystickDeadzone) /
    (1 - PLAYER_CONTROLS_CONFIG.joystickDeadzone);
  const unitX = dist > 1e-6 ? dxPx / dist : 0;
  const unitY = dist > 1e-6 ? dyPx / dist : 0;

  return {
    x: unitX * rescaled,
    y: -unitY * rescaled,
    knobX,
    knobY,
    active: true,
  };
}

/**
 * Computes horizontal XZ displacement at exact moveSpeed (10 u/s) aligned with the camera's
 * horizontal look direction. Diagonal input is normalized so speed never exceeds 10 u/s.
 */
export function computeCameraRelativeMoveDelta(
  inputRight: number,
  inputForward: number,
  cameraPos: readonly [number, number, number],
  targetPos: readonly [number, number, number],
  dtSeconds: number,
  speed: number = PLAYER_CONTROLS_CONFIG.moveSpeed,
): { dx: number; dz: number } {
  if (dtSeconds <= 0) return { dx: 0, dz: 0 };

  let ix = Math.max(-1, Math.min(1, inputRight));
  let iy = Math.max(-1, Math.min(1, inputForward));
  const inputLen = Math.hypot(ix, iy);
  if (inputLen < 1e-4) return { dx: 0, dz: 0 };
  if (inputLen > 1) {
    ix /= inputLen;
    iy /= inputLen;
  }

  // Horizontal forward vector from camera to target on XZ plane
  let fx = targetPos[0] - cameraPos[0];
  let fz = targetPos[2] - cameraPos[2];
  const fLen = Math.hypot(fx, fz);
  if (fLen < 1e-5) {
    fx = 0;
    fz = -1;
  } else {
    fx /= fLen;
    fz /= fLen;
  }

  // Right vector = forward x up(0, 1, 0) = (-fz, 0, fx)
  const rx = -fz;
  const rz = fx;

  const step = speed * dtSeconds;
  return {
    dx: (rx * ix + fx * iy) * step,
    dz: (rz * ix + fz * iy) * step,
  };
}

export function clampTargetToWorld(x: number, z: number): { x: number; z: number } {
  const { minX, maxX, minZ, maxZ } = PLAYER_CONTROLS_CONFIG.worldBounds;
  return {
    x: Math.max(minX, Math.min(maxX, x)),
    z: Math.max(minZ, Math.min(maxZ, z)),
  };
}

export function clampZoomDistance(distance: number): number {
  return Math.max(
    PLAYER_CONTROLS_CONFIG.minZoomDistance,
    Math.min(PLAYER_CONTROLS_CONFIG.maxZoomDistance, distance),
  );
}
