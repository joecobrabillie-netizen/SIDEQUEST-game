import { useCallback, useRef, useState } from 'react';
import {
  PLAYER_CONTROLS_CONFIG,
  computeJoystickState,
} from '../scene/playerControls';

interface VirtualJoystickProps {
  onMove: (x: number, y: number) => void;
}

const DIAMETER = PLAYER_CONTROLS_CONFIG.joystickDiameterPx; // 120px
const KNOB_SIZE = PLAYER_CONTROLS_CONFIG.joystickKnobPx; // 52px (>= 48px)
const MAX_KNOB_TRAVEL = (DIAMETER - KNOB_SIZE) / 2; // 34px

export function VirtualJoystick({ onMove }: VirtualJoystickProps) {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const activePointerId = useRef<number | null>(null);
  const centerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [engaged, setEngaged] = useState(false);

  const updateFromClientPoint = useCallback(
    (clientX: number, clientY: number) => {
      const dx = clientX - centerRef.current.x;
      const dy = clientY - centerRef.current.y;
      const state = computeJoystickState(dx, dy, MAX_KNOB_TRAVEL);
      setKnobOffset({ x: state.knobX, y: state.knobY });
      onMove(state.x, state.y);
    },
    [onMove],
  );

  const releaseJoystick = useCallback(() => {
    activePointerId.current = null;
    setEngaged(false);
    setKnobOffset({ x: 0, y: 0 });
    onMove(0, 0);
  }, [onMove]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (activePointerId.current !== null) return;
      e.stopPropagation();
      e.preventDefault();
      const rect = baseRef.current?.getBoundingClientRect();
      if (!rect) return;

      activePointerId.current = e.pointerId;
      centerRef.current = {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      };
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer was cancelled or synthetic
      }
      setEngaged(true);
      updateFromClientPoint(e.clientX, e.clientY);
    },
    [updateFromClientPoint],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (activePointerId.current !== e.pointerId) return;
      e.stopPropagation();
      e.preventDefault();
      updateFromClientPoint(e.clientX, e.clientY);
    },
    [updateFromClientPoint],
  );

  const handlePointerUpOrCancel = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (activePointerId.current !== e.pointerId) return;
      e.stopPropagation();
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore already-released pointer capture
      }
      releaseJoystick();
    },
    [releaseJoystick],
  );

  return (
    <div
      ref={baseRef}
      role="application"
      aria-label="Joystick de déplacement"
      data-testid="virtual-joystick"
      data-engaged={engaged ? 'true' : 'false'}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUpOrCancel}
      onPointerCancel={handlePointerUpOrCancel}
      onLostPointerCapture={releaseJoystick}
      className="pointer-events-auto relative flex h-[120px] w-[120px] touch-none select-none items-center justify-center rounded-full border-2 border-[#7A5236]/40 bg-[#F7F0E2]/78 shadow-md backdrop-blur-[2px]"
    >
      {/* Subtle inner compass ring & cardinal ticks */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-3 rounded-full border border-[#7A5236]/20"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-2 h-1.5 w-1.5 rounded-full bg-[#7A5236]/45"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-2 h-1.5 w-1.5 rounded-full bg-[#7A5236]/35"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-2 h-1.5 w-1.5 rounded-full bg-[#7A5236]/35"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-2 h-1.5 w-1.5 rounded-full bg-[#7A5236]/35"
      />

      {/* Draggable 52px thumb knob (>= 48px touch zone) */}
      <div
        aria-hidden="true"
        data-testid="virtual-joystick-knob"
        style={{
          transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
        }}
        className={`pointer-events-none h-[52px] w-[52px] rounded-full border-2 border-[#F2E4C9] shadow-md transition-colors ${
          engaged ? 'bg-[#5C3C26]' : 'bg-[#7A5236]/92'
        }`}
      />
    </div>
  );
}
