import { VirtualJoystick } from './VirtualJoystick';

interface SceneHUDProps {
  currentArea: string;
  isTouchDevice: boolean;
  onJoystickMove: (x: number, y: number) => void;
}

/**
 * Minimal, unobtrusive HUD for continuous open-world exploration:
 * - Passive brand & current area indicator (never a clickable district or teleport menu).
 * - 120px virtual joystick bottom-left on touch devices only.
 * - Subtle keyboard/mouse controls hint on desktop.
 */
export function SceneHUD({
  currentArea,
  isTouchDevice,
  onJoystickMove,
}: SceneHUDProps) {
  return (
    <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
      <div className="pointer-events-none relative flex h-full w-full flex-col justify-between p-3.5 sm:p-6">
        <header className="flex items-start justify-between">
          <div
            data-testid="world-header"
            className="max-w-[min(78vw,360px)] rounded-xl border border-[#7A5236]/22 bg-[#F7F0E2]/92 px-3.5 py-2 shadow-sm backdrop-blur-[2px] sm:px-4 sm:py-2.5"
          >
            <h1 className="text-base font-bold tracking-wide text-[#4A3222] leading-tight sm:text-lg">
              SIDEQUEST
            </h1>
            <p
              data-testid="current-area-label"
              className="font-ui mt-0.5 truncate text-xs font-medium text-[#7A5236]"
            >
              {currentArea}
            </p>
          </div>
        </header>

        <div className="mt-auto flex items-end justify-between pb-1">
          {isTouchDevice ? (
            <VirtualJoystick onMove={onJoystickMove} />
          ) : (
            <div />
          )}

          {!isTouchDevice && (
            <p
              data-testid="controls-hint"
              className="font-ui rounded-xl border border-[#7A5236]/20 bg-[#F7F0E2]/90 px-3.5 py-2 text-xs font-medium text-[#5C3C26] shadow-sm backdrop-blur-[2px]"
            >
              ZQSD / Flèches · Glisser · Molette
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
