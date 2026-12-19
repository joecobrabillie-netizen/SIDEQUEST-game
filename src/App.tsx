import { useCallback, useEffect, useRef, useState } from 'react';
import { SidequestScene, type DistrictScreenMarker } from './scene/SidequestScene';
import {
  INITIAL_EXPLORATION_STATE,
  type DistrictId,
  type ExplorationState,
} from './scene/explorationCatalog';
import type { ActiveWorldScene } from './scene/artisanSceneTransition';
import type { ArtisanSelectionSnapshot } from './scene/artisanPlaceSelection';
import { detectTouchEnvironment } from './scene/playerControls';
import { SceneHUD } from './components/SceneHUD';

const EMPTY_ARTISAN_SELECTION: ArtisanSelectionSnapshot = {
  hoveredId: null,
  selectedId: null,
  activeLabels: [],
};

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
  const [exploration, setExploration] = useState<ExplorationState>(INITIAL_EXPLORATION_STATE);
  const [activeWorldScene, setActiveWorldScene] = useState<ActiveWorldScene>('universe');
  const [transitionFade, setTransitionFade] = useState<{ opacity: number; active: boolean }>({
    opacity: 0,
    active: false,
  });
  const [districtMarkers, setDistrictMarkers] = useState<DistrictScreenMarker[]>([]);
  const [artisanSelection, setArtisanSelection] =
    useState<ArtisanSelectionSnapshot>(EMPTY_ARTISAN_SELECTION);
  const [dockOpen, setDockOpen] = useState<boolean>(() => !probeTouchScreen());
  const [webglError, setWebglError] = useState<string | null>(null);

  useEffect(() => {
    const syncTouchState = () => {
      const next = probeTouchScreen();
      setIsTouchDevice((prev) => {
        if (prev !== next && next) {
          setDockOpen(false);
        }
        return prev === next ? prev : next;
      });
    };

    const coarseMql = window.matchMedia?.('(pointer: coarse)');
    const onTouchPointer = (event: PointerEvent) => {
      if (event.pointerType === 'touch') {
        setIsTouchDevice((prev) => {
          if (!prev) setDockOpen(false);
          return true;
        });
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
        onExplorationChange: (nextState) => {
          setExploration(nextState);
        },
        onDistrictMarkersChange: (markers) => {
          setDistrictMarkers(markers);
        },
        onWorldSceneChange: (sceneId) => {
          setActiveWorldScene(sceneId);
          if (sceneId === 'artisan-scene') {
            setDockOpen(false);
          } else if (!probeTouchScreen()) {
            setDockOpen(true);
          }
        },
        onSceneTransitionFade: (opacity, active) => {
          setTransitionFade({ opacity, active });
        },
        onArtisanSelectionChange: (snapshot) => {
          setArtisanSelection(snapshot);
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

  const handleSelectDistrict = useCallback((id: DistrictId) => {
    sceneRef.current?.selectDistrict(id);
  }, []);

  const handleSelectElement = useCallback((id: string) => {
    sceneRef.current?.selectElement(id);
  }, []);

  const handleEnterInterior = useCallback((id?: string) => {
    sceneRef.current?.enterInterior(id);
  }, []);

  const handleExitInterior = useCallback(() => {
    sceneRef.current?.exitInterior();
  }, []);

  const handleBackToDistrict = useCallback(() => {
    sceneRef.current?.backToDistrict();
  }, []);

  const handleGoToOverview = useCallback(() => {
    sceneRef.current?.goToOverview();
  }, []);

  const handleSelectArtisanPlace = useCallback((id: string | null) => {
    sceneRef.current?.selectArtisanPlace(id);
  }, []);

  const handleHoverArtisanPlace = useCallback((id: string | null) => {
    sceneRef.current?.hoverArtisanPlace(id);
  }, []);

  const handleReturnToUniverse = useCallback(() => {
    sceneRef.current?.returnToUniverse();
  }, []);

  const handleToggleDock = useCallback(() => {
    setDockOpen((prev) => !prev);
  }, []);

  const handleJoystickMove = useCallback((x: number, y: number) => {
    sceneRef.current?.setJoystickInput(x, y);
  }, []);

  return (
    <main className="relative h-[100dvh] w-screen overflow-hidden bg-[#BFE3F2] touch-none">
      {/* Dedicated isolated WebGL canvas mount — never re-mounted on HUD updates */}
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
              SIDEQUEST — Exploration du monde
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
          exploration={exploration}
          activeWorldScene={activeWorldScene}
          districtMarkers={districtMarkers}
          artisanSelection={artisanSelection}
          dockOpen={dockOpen}
          isTouchDevice={isTouchDevice}
          onSelectDistrict={handleSelectDistrict}
          onSelectElement={handleSelectElement}
          onSelectArtisanPlace={handleSelectArtisanPlace}
          onHoverArtisanPlace={handleHoverArtisanPlace}
          onEnterInterior={handleEnterInterior}
          onExitInterior={handleExitInterior}
          onBackToDistrict={handleBackToDistrict}
          onGoToOverview={handleGoToOverview}
          onReturnToUniverse={handleReturnToUniverse}
          onToggleDock={handleToggleDock}
          onJoystickMove={handleJoystickMove}
        />
      )}

      {/* 1-second progressive crossfade veil between Universe view and standalone Quartier des Artisans scene */}
      <div
        aria-hidden="true"
        data-testid="scene-transition-fade"
        data-transition-active={transitionFade.active ? 'true' : 'false'}
        style={{ opacity: transitionFade.opacity }}
        className={`fixed inset-0 z-30 bg-[#E6EFF2] ${
          transitionFade.active ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
      />
    </main>
  );
}
