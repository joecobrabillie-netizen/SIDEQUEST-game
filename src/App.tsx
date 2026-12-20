import { useCallback, useEffect, useRef, useState } from 'react';
import { SidequestScene } from './scene/SidequestScene';
import { detectTouchEnvironment } from './scene/playerControls';
import { SceneHUD } from './components/SceneHUD';

function probeTouchScreen(): boolean {
  if (typeof window === 'undefined') return false;
  return detectTouchEnvironment({
    coarsePointer: window.matchMedia?.('(pointer: coarse)').matches ?? false,
    hoverNone: window.matchMedia?.('(hover: none)').matches ?? false,
    maxTouchPoints: navigator.maxTouchPoints ?? 0,
    viewportWidth: window.innerWidth,
  });
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<SidequestScene | null>(null);

  const [isTouchDevice, setIsTouchDevice] = useState<boolean>(() => probeTouchScreen());
  const [currentArea, setCurrentArea] = useState<string>('Place Centrale');
  const [webglError, setWebglError] = useState<string | null>(null);

  useEffect(() => {
    const syncTouchState = () => {
      const next = probeTouchScreen();
      setIsTouchDevice((prev) => (prev === next ? prev : next));
    };

    const coarseMql = window.matchMedia?.('(pointer: coarse)');
    const onTouchPointer = (event: PointerEvent) => {
      if (event.pointerType === 'touch') {
        setIsTouchDevice(true);
      }
    };

    window.addEventListener('resize', syncTouchState);
    coarseMql?.addEventListener?.('change', syncTouchState);
    window.addEventListener('pointerdown', onTouchPointer, { passive: true });
    return () => {
      window.removeEventListener('resize', syncTouchState);
      coarseMql?.removeEventListener?.('change', syncTouchState);
      window.removeEventListener('pointerdown', onTouchPointer);
    };
  }, []);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    try {
      const instance = new SidequestScene(mount, {
        onContextLost: () => {
          setWebglError('Le contexte graphique WebGL a été interrompu.');
        },
        onContextRestored: () => {
          setWebglError(null);
        },
        onCurrentAreaChange: (areaName) => {
          setCurrentArea(areaName);
        },
      });
      sceneRef.current = instance;
    } catch (err) {
      setWebglError(
        err instanceof Error
          ? err.message
          : 'Impossible d’initialiser la scène 3D WebGL.',
      );
    }

    return () => {
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, []);

  const handleJoystickMove = useCallback((x: number, y: number) => {
    sceneRef.current?.setJoystickInput(x, y);
  }, []);

  return (
    <main className="relative h-[100dvh] w-screen overflow-hidden bg-[#BFE3F2] touch-none">
      {/* Dedicated isolated WebGL canvas mount — continuous seamless world with zero loading cuts */}
      <div
        ref={canvasMountRef}
        data-testid="scene-root"
        data-touch-device={isTouchDevice ? 'true' : 'false'}
        className="h-full w-full cursor-grab touch-none active:cursor-grabbing"
      />

      {webglError ? (
        <div
          role="alert"
          className="fixed inset-0 z-20 flex items-center justify-center bg-[#BFE3F2] p-6"
        >
          <div className="max-w-md rounded-xl border border-[#7A5236]/25 bg-[#F7F0E2] p-6 text-center shadow-md">
            <h2 className="text-xl font-bold text-[#4A3222]">
              SIDEQUEST — Monde continu
            </h2>
            <p className="font-ui mt-2 text-sm text-[#6B4E37]">{webglError}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="font-ui mt-4 min-h-[48px] rounded-lg bg-[#7A5236] px-5 py-2.5 text-sm font-medium text-[#F2E4C9] hover:bg-[#5C3C26]"
            >
              Recharger la scène
            </button>
          </div>
        </div>
      ) : (
        <SceneHUD
          currentArea={currentArea}
          isTouchDevice={isTouchDevice}
          onJoystickMove={handleJoystickMove}
        />
      )}
    </main>
  );
}
