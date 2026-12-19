import { useEffect } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Compass,
  DoorOpen,
  LogOut,
  Map as MapIcon,
  MapPin,
  X,
} from 'lucide-react';
import {
  DISTRICTS,
  getDistrictById,
  getElementById,
  getElementsForDistrict,
  type DistrictId,
  type ExplorationState,
} from '../scene/explorationCatalog';
import { getInteriorDefinition } from '../scene/interiors/interiorRegistry';
import type { ActiveWorldScene } from '../scene/artisanSceneTransition';
import {
  getArtisanPlaceById,
  type ArtisanSelectionSnapshot,
} from '../scene/artisanPlaceSelection';
import type { DistrictScreenMarker } from '../scene/SidequestScene';
import { VirtualJoystick } from './VirtualJoystick';

interface SceneHUDProps {
  exploration: ExplorationState;
  activeWorldScene: ActiveWorldScene;
  districtMarkers: readonly DistrictScreenMarker[];
  artisanSelection: ArtisanSelectionSnapshot;
  dockOpen: boolean;
  isTouchDevice: boolean;
  onSelectDistrict: (id: DistrictId) => void;
  onSelectElement: (id: string) => void;
  onSelectArtisanPlace: (id: string | null) => void;
  onHoverArtisanPlace: (id: string | null) => void;
  onEnterInterior: (id?: string) => void;
  onExitInterior: () => void;
  onBackToDistrict: () => void;
  onGoToOverview: () => void;
  onReturnToUniverse: () => void;
  onToggleDock: () => void;
  onJoystickMove: (x: number, y: number) => void;
}

export function SceneHUD({
  exploration,
  activeWorldScene,
  districtMarkers,
  artisanSelection,
  dockOpen,
  isTouchDevice,
  onSelectDistrict,
  onSelectElement,
  onSelectArtisanPlace,
  onHoverArtisanPlace,
  onEnterInterior,
  onExitInterior,
  onBackToDistrict,
  onGoToOverview,
  onReturnToUniverse,
  onToggleDock,
  onJoystickMove,
}: SceneHUDProps) {
  const isArtisanSoloScene = activeWorldScene === 'artisan-scene';
  const activeDistrict = getDistrictById(exploration.districtId);
  const activeElement = getElementById(exploration.elementId);
  const selectedArtisanPlace = isArtisanSoloScene
    ? getArtisanPlaceById(artisanSelection.selectedId)
    : null;
  const activeInterior =
    exploration.level === 'interior' ? getInteriorDefinition(exploration.elementId) : null;
  const districtElements = activeDistrict ? getElementsForDistrict(activeDistrict.id) : [];

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey
      ) {
        return;
      }
      if (event.key === 'h' || event.key === 'H') {
        onToggleDock();
      } else if (event.key === 'r' || event.key === 'R') {
        if (isArtisanSoloScene) {
          onReturnToUniverse();
        } else {
          onGoToOverview();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onToggleDock, onGoToOverview, onReturnToUniverse, isArtisanSoloScene]);

  const subtitleBreadcrumb = isArtisanSoloScene
    ? exploration.level === 'interior' && activeInterior
      ? `Quartier des Artisans / ${activeInterior.title}`
      : selectedArtisanPlace
        ? `Quartier des Artisans / ${selectedArtisanPlace.name}`
        : 'Quartier des Artisans'
    : exploration.level === 'overview'
      ? 'Carte générale'
      : exploration.level === 'district' && activeDistrict
        ? `Carte générale / ${activeDistrict.name}`
        : exploration.level === 'element' && activeDistrict && activeElement
          ? `${activeDistrict.name} / ${activeElement.name}`
          : exploration.level === 'interior' && activeInterior
            ? `${activeInterior.subtitle} / ${activeInterior.title}`
            : 'Carte générale';

  const enterButtonLabel =
    activeElement?.category === 'Lieu secret'
      ? 'Explorer l’intérieur'
      : 'Entrer dans le bâtiment';

  return (
    <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
      {/* Level 1: Projected interactive district markers floating cleanly over each of the 5 districts */}
      {exploration.level === 'overview' && (
        <div
          aria-label="Quartiers de SIDEQUEST"
          className="pointer-events-none fixed inset-0 z-10"
        >
          {districtMarkers.map(
            (marker) =>
              marker.visible && (
                <button
                  key={marker.id}
                  type="button"
                  data-testid={`district-marker-${marker.id}`}
                  onClick={() => onSelectDistrict(marker.id)}
                  style={{
                    transform: `translate3d(${marker.x}px, ${marker.y}px, 0) translate(-50%, -100%)`,
                  }}
                  className="font-ui group pointer-events-auto absolute left-0 top-0 inline-flex min-h-[48px] min-w-[48px] items-center gap-1.5 rounded-xl border border-[#7A5236]/30 bg-[#F7F0E2]/94 px-3 py-2 text-xs font-semibold text-[#4A3222] shadow-md backdrop-blur-[2px] transition-colors hover:border-[#D9A441] hover:bg-[#7A5236] hover:text-[#F2E4C9] active:bg-[#5C3C26] active:text-[#F2E4C9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D9A441] sm:px-3.5 sm:text-sm whitespace-nowrap"
                >
                  <MapPin
                    className="h-3.5 w-3.5 shrink-0 text-[#D9A441] transition-colors group-hover:text-[#F2E4C9]"
                    aria-hidden="true"
                  />
                  <span>{isTouchDevice ? marker.shortName : marker.name}</span>
                </button>
              ),
          )}
        </div>
      )}

      {/* Standalone Quartier des Artisans: Readable place name label shown on hover or selection */}
      {isArtisanSoloScene &&
        exploration.level !== 'interior' &&
        artisanSelection.activeLabels.length > 0 && (
          <div
            aria-live="polite"
            className="pointer-events-none fixed inset-0 z-10"
          >
            {artisanSelection.activeLabels.map((label) => (
              <div
                key={label.id}
                data-testid={`artisan-place-label-${label.id}`}
                data-label-state={label.state}
                style={{
                  transform: `translate3d(${label.x}px, ${label.y}px, 0) translate(-50%, -100%)`,
                }}
                className={`pointer-events-none absolute left-0 top-0 flex flex-col items-center transition-opacity duration-150 ${
                  label.state === 'selected' ? 'z-20' : 'z-10'
                }`}
              >
                <div
                  className={`rounded-xl border-2 border-[#D9A441] px-3.5 py-1.5 shadow-md backdrop-blur-[2px] whitespace-nowrap ${
                    label.state === 'selected'
                      ? 'bg-[#F7F0E2]/98 text-[#4A3222]'
                      : 'bg-[#F7F0E2]/94 text-[#4A3222]'
                  }`}
                >
                  <p className="font-ui text-xs font-bold tracking-wide text-[#4A3222] sm:text-sm">
                    {label.name}
                  </p>
                </div>
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 -mt-1.5 rotate-45 border-b-2 border-r-2 border-[#D9A441] bg-[#F7F0E2]"
                />
              </div>
            ))}
          </div>
        )}

      {/* Main UI Shell */}
      <div className="pointer-events-none relative z-20 flex h-full w-full flex-col justify-between p-3.5 sm:p-6">
        {/* Top Row: Editorial Brand & Breadcrumb (left) + Explicit Back / Navigation Controls (right) */}
        <header className="flex flex-wrap items-start justify-between gap-2.5">
          <div
            data-testid="exploration-header"
            className="pointer-events-auto max-w-[min(72vw,420px)] rounded-xl border border-[#7A5236]/22 bg-[#F7F0E2]/94 px-3.5 py-2 shadow-sm backdrop-blur-[2px] sm:px-4 sm:py-2.5"
          >
            <h1 className="text-base font-bold tracking-wide text-[#4A3222] leading-tight sm:text-lg">
              SIDEQUEST
            </h1>
            <p
              data-testid="exploration-breadcrumb"
              className="font-ui mt-0.5 truncate text-xs font-medium text-[#7A5236]"
            >
              {subtitleBreadcrumb}
            </p>
          </div>

          {/* Top-right context-aware navigation controls (min 48px touch targets on touch screens) */}
          <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-2">
            {exploration.level === 'interior' && (
              <button
                type="button"
                data-testid="btn-exit-interior"
                onClick={onExitInterior}
                className="font-ui inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-[#7A5236]/30 bg-[#7A5236] px-3.5 py-2 text-xs font-semibold text-[#F2E4C9] shadow-sm transition-colors hover:bg-[#5C3C26] active:bg-[#4A3222] sm:min-h-[40px] sm:text-sm whitespace-nowrap"
              >
                <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Sortir</span>
              </button>
            )}

            {(exploration.level === 'element' || exploration.level === 'interior') &&
              activeDistrict && (
                <button
                  type="button"
                  data-testid="btn-back-district"
                  onClick={onBackToDistrict}
                  className="font-ui inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-[#7A5236]/25 bg-[#F7F0E2]/95 px-3.5 py-2 text-xs font-medium text-[#4A3222] shadow-sm transition-colors hover:bg-[#EDE1CA] active:bg-[#E2D2B4] sm:min-h-[40px] sm:text-sm whitespace-nowrap"
                >
                  <ArrowLeft className="h-4 w-4 shrink-0 text-[#7A5236]" aria-hidden="true" />
                  <span className="hidden sm:inline">Retour au quartier</span>
                  <span className="sm:hidden">Quartier</span>
                </button>
              )}

            {isArtisanSoloScene ? (
              <button
                type="button"
                data-testid="btn-return-universe"
                onClick={onReturnToUniverse}
                className="font-ui inline-flex min-h-[48px] min-w-[48px] items-center gap-2 rounded-xl border border-[#7A5236]/30 bg-[#7A5236] px-4 py-2.5 text-sm font-semibold text-[#F2E4C9] shadow-md transition-colors hover:bg-[#5C3C26] active:bg-[#4A3222] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D9A441] whitespace-nowrap"
              >
                <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Retour à l’univers</span>
              </button>
            ) : (
              exploration.level !== 'overview' && (
                <button
                  type="button"
                  data-testid="btn-back-overview"
                  onClick={onGoToOverview}
                  className="font-ui inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-[#7A5236]/25 bg-[#F7F0E2]/95 px-3.5 py-2 text-xs font-medium text-[#4A3222] shadow-sm transition-colors hover:bg-[#EDE1CA] active:bg-[#E2D2B4] sm:min-h-[40px] sm:text-sm whitespace-nowrap"
                >
                  <MapIcon className="h-4 w-4 shrink-0 text-[#7A5236]" aria-hidden="true" />
                  <span className="hidden sm:inline">Carte générale</span>
                  <span className="sm:hidden">Carte</span>
                </button>
              )
            )}

            {/* Touch-only compact drawer for selecting districts (Level 1) or landmarks (Level 2) */}
            {isTouchDevice &&
              (exploration.level === 'overview' || exploration.level === 'district') && (
                <div className="relative flex flex-col items-end">
                  <button
                    type="button"
                    data-testid="btn-mobile-explorer-menu"
                    onClick={onToggleDock}
                    aria-expanded={dockOpen}
                    aria-controls="mobile-explorer-menu"
                    className="font-ui inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-1.5 rounded-xl border border-[#7A5236]/25 bg-[#F7F0E2]/95 px-3.5 text-xs font-semibold text-[#4A3222] shadow-sm active:bg-[#EDE1CA]"
                  >
                    <Compass className="h-4 w-4 text-[#7A5236]" aria-hidden="true" />
                    <span>{exploration.level === 'overview' ? 'Quartiers' : 'Lieux'}</span>
                    {dockOpen ? (
                      <ChevronUp className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>

                  {dockOpen && (
                    <nav
                      id="mobile-explorer-menu"
                      aria-label={
                        exploration.level === 'overview'
                          ? 'Sélection des quartiers'
                          : 'Lieux du quartier'
                      }
                      className="mt-2 max-h-[54dvh] w-[236px] overflow-y-auto overscroll-contain rounded-xl border border-[#7A5236]/25 bg-[#F7F0E2]/96 p-2 shadow-lg touch-pan-y"
                    >
                      {exploration.level === 'overview' ? (
                        <div className="flex flex-col gap-1.5">
                          {DISTRICTS.map((district) => (
                            <button
                              key={district.id}
                              type="button"
                              onClick={() => {
                                onSelectDistrict(district.id);
                                onToggleDock();
                              }}
                              className="font-ui inline-flex min-h-[48px] w-full items-center justify-between gap-2 rounded-lg bg-[#EDE1CA] px-3.5 text-left text-sm font-medium text-[#4A3222] active:bg-[#7A5236] active:text-[#F2E4C9]"
                            >
                              <span className="truncate">{district.name}</span>
                              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#7A5236]" aria-hidden="true" />
                            </button>
                          ))}
                        </div>
                      ) : (
                        <div className="flex flex-col gap-1.5">
                          {districtElements.map((el) => {
                            const isSelected =
                              isArtisanSoloScene && artisanSelection.selectedId === el.id;
                            return (
                              <button
                                key={el.id}
                                type="button"
                                data-testid={`mobile-place-${el.id}`}
                                onClick={() => {
                                  if (isArtisanSoloScene) {
                                    onSelectArtisanPlace(el.id);
                                  } else {
                                    onSelectElement(el.id);
                                  }
                                  onToggleDock();
                                }}
                                className={`font-ui inline-flex min-h-[48px] w-full items-center justify-between gap-2 rounded-lg px-3.5 text-left text-sm font-medium transition-colors ${
                                  isSelected
                                    ? 'border-2 border-[#D9A441] bg-[#7A5236] text-[#F2E4C9]'
                                    : 'bg-[#EDE1CA] text-[#4A3222] active:bg-[#7A5236] active:text-[#F2E4C9]'
                                }`}
                              >
                                <span className="truncate">{el.name}</span>
                                {el.hasInterior && (
                                  <DoorOpen
                                    className={`h-4 w-4 shrink-0 ${
                                      isSelected ? 'text-[#D9A441]' : 'text-[#7A5236]'
                                    }`}
                                    aria-label="Intérieur visitable"
                                  />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </nav>
                  )}
                </div>
              )}
          </div>
        </header>

        {/* Mobile narrow-viewport Level 3 Element Card positioned cleanly under header (zero overlap with bottom-left joystick) */}
        {isTouchDevice && exploration.level === 'element' && activeElement && activeDistrict && (
          <section
            data-testid="element-info-card"
            aria-label={activeElement.name}
            className="pointer-events-auto mt-2.5 max-w-[380px] rounded-xl border border-[#7A5236]/25 bg-[#F7F0E2]/96 p-3.5 shadow-md backdrop-blur-[2px] sm:hidden"
          >
            <p className="font-ui text-xs font-medium text-[#7A5236]">
              {activeDistrict.name} · {activeElement.category}
            </p>
            <h2 className="mt-0.5 text-base font-bold text-[#4A3222] leading-snug">
              {activeElement.name}
            </h2>
            <p className="font-ui mt-1 text-xs leading-relaxed text-[#5C3C26]">
              {activeElement.description}
            </p>
            {activeElement.hasInterior && (
              <button
                type="button"
                data-testid="btn-enter-interior"
                onClick={() => onEnterInterior(activeElement.id)}
                className="font-ui mt-3 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-[#7A5236] px-4 py-2 text-sm font-semibold text-[#F2E4C9] shadow-sm active:bg-[#5C3C26]"
              >
                <DoorOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{enterButtonLabel}</span>
              </button>
            )}
          </section>
        )}

        {/* Standalone Quartier des Artisans: Compact Selected Place Card on narrow mobile (zero overlap with bottom-left joystick, zero zoom) */}
        {isArtisanSoloScene &&
          exploration.level !== 'interior' &&
          selectedArtisanPlace && (
            <section
              data-testid="artisan-selection-card-mobile"
              aria-label={selectedArtisanPlace.name}
              className="pointer-events-auto mt-2 max-w-[360px] rounded-xl border-2 border-[#D9A441] bg-[#F7F0E2]/96 p-3 shadow-md backdrop-blur-[2px] sm:hidden"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-ui text-xs font-medium text-[#7A5236]">
                    {selectedArtisanPlace.category}
                  </p>
                  <h2 className="text-base font-bold text-[#4A3222] leading-snug">
                    {selectedArtisanPlace.name}
                  </h2>
                </div>
                <button
                  type="button"
                  data-testid="btn-clear-artisan-selection-mobile"
                  onClick={() => onSelectArtisanPlace(null)}
                  aria-label="Fermer la sélection"
                  className="inline-flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-lg bg-[#EDE1CA] text-[#4A3222] active:bg-[#E2D2B4]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              {selectedArtisanPlace.hasInterior && (
                <button
                  type="button"
                  data-testid="btn-enter-artisan-interior-mobile"
                  onClick={() => onEnterInterior(selectedArtisanPlace.id)}
                  className="font-ui mt-2.5 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-[#7A5236] px-4 py-2 text-sm font-semibold text-[#F2E4C9] shadow-sm active:bg-[#5C3C26]"
                >
                  <DoorOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Entrer dans le bâtiment</span>
                </button>
              )}
            </section>
          )}

        {/* Bottom Region: Touch Joystick (mobile/tablet exterior) + Contextual Cards & Desktop Dock */}
        <div className="mt-auto flex flex-col gap-3">
          {/* Standalone Quartier des Artisans: Compact Selected Place Card on Desktop & Tablet (zero zoom) */}
          {isArtisanSoloScene &&
            exploration.level !== 'interior' &&
            selectedArtisanPlace && (
              <div className="hidden justify-end sm:flex">
                <section
                  data-testid="artisan-selection-card"
                  aria-label={selectedArtisanPlace.name}
                  className="pointer-events-auto w-full max-w-[340px] rounded-xl border-2 border-[#D9A441] bg-[#F7F0E2]/96 p-3.5 shadow-md backdrop-blur-[2px]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-ui text-xs font-medium text-[#7A5236]">
                        Quartier des Artisans · {selectedArtisanPlace.category}
                      </p>
                      <h2 className="mt-0.5 text-lg font-bold text-[#4A3222] leading-snug">
                        {selectedArtisanPlace.name}
                      </h2>
                    </div>
                    <button
                      type="button"
                      data-testid="btn-clear-artisan-selection"
                      onClick={() => onSelectArtisanPlace(null)}
                      aria-label="Fermer la sélection"
                      className="inline-flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-lg bg-[#EDE1CA] text-[#4A3222] transition-colors hover:bg-[#E2D2B4]"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                  <p className="font-ui mt-1 text-xs leading-relaxed text-[#5C3C26]">
                    {selectedArtisanPlace.description}
                  </p>
                  {selectedArtisanPlace.hasInterior && (
                    <button
                      type="button"
                      data-testid="btn-enter-artisan-interior"
                      onClick={() => onEnterInterior(selectedArtisanPlace.id)}
                      className="font-ui mt-3 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-[#7A5236] px-4 py-2 text-sm font-semibold text-[#F2E4C9] shadow-sm transition-colors hover:bg-[#5C3C26]"
                    >
                      <DoorOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Entrer dans le bâtiment</span>
                    </button>
                  )}
                </section>
              </div>
            )}
          {/* Level 3 Element Card on Desktop & Tablet (bottom-right, unobstructed center view) */}
          {exploration.level === 'element' && activeElement && activeDistrict && (
            <div className="hidden justify-end sm:flex">
              <section
                data-testid="element-info-card"
                aria-label={activeElement.name}
                className="pointer-events-auto w-full max-w-[360px] rounded-xl border border-[#7A5236]/25 bg-[#F7F0E2]/96 p-4 shadow-md backdrop-blur-[2px]"
              >
                <p className="font-ui text-xs font-medium text-[#7A5236]">
                  {activeDistrict.name} · {activeElement.category}
                </p>
                <h2 className="mt-1 text-lg font-bold text-[#4A3222] leading-snug">
                  {activeElement.name}
                </h2>
                <p className="font-ui mt-1.5 text-sm leading-relaxed text-[#5C3C26]">
                  {activeElement.description}
                </p>

                <div className="mt-3.5 flex flex-wrap items-center gap-2">
                  {activeElement.hasInterior && (
                    <button
                      type="button"
                      data-testid="btn-enter-interior"
                      onClick={() => onEnterInterior(activeElement.id)}
                      className="font-ui inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-lg bg-[#7A5236] px-4 py-2 text-sm font-semibold text-[#F2E4C9] shadow-sm transition-colors hover:bg-[#5C3C26] active:bg-[#4A3222] whitespace-nowrap"
                    >
                      <DoorOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{enterButtonLabel}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onBackToDistrict}
                    className="font-ui inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg bg-[#EDE1CA] px-3.5 py-2 text-xs font-medium text-[#4A3222] transition-colors hover:bg-[#E2D2B4] whitespace-nowrap"
                  >
                    <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Retour au quartier</span>
                  </button>
                </div>
              </section>
            </div>
          )}

          {/* Level 4 Interior Card (bottom-center on mobile, bottom-right on desktop) */}
          {exploration.level === 'interior' && activeInterior && (
            <div className="flex justify-center sm:justify-end">
              <section
                data-testid="interior-info-card"
                aria-label={activeInterior.title}
                className="pointer-events-auto w-full max-w-[390px] rounded-xl border border-[#7A5236]/30 bg-[#F7F0E2]/96 p-4 shadow-lg backdrop-blur-[2px]"
              >
                <p className="font-ui text-xs font-medium text-[#7A5236]">
                  {activeInterior.subtitle} · Visite intérieure
                </p>
                <h2 className="mt-0.5 text-base font-bold text-[#4A3222] sm:text-lg">
                  {activeInterior.title}
                </h2>
                <p className="font-ui mt-1 text-xs leading-relaxed text-[#5C3C26] sm:text-sm">
                  {activeInterior.description}
                </p>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={onExitInterior}
                    className="font-ui inline-flex min-h-[48px] items-center gap-1.5 rounded-lg bg-[#7A5236] px-4 py-2 text-xs font-semibold text-[#F2E4C9] transition-colors hover:bg-[#5C3C26] sm:min-h-[40px] sm:text-sm"
                  >
                    <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Sortir du bâtiment</span>
                  </button>
                  <p className="font-ui text-xs text-[#6B4E37]">
                    {isTouchDevice
                      ? 'Glisser · Pincer pour observer'
                      : 'Glisser · Molette pour observer'}
                  </p>
                </div>
              </section>
            </div>
          )}

          {/* Bottom Bar: 120px Virtual Joystick on Touch (Exterior only) OR Desktop Dock */}
          {isTouchDevice ? (
            exploration.level !== 'interior' && (
              <div className="flex items-end justify-between pb-1">
                <VirtualJoystick onMove={onJoystickMove} />
              </div>
            )
          ) : (
            (exploration.level === 'overview' || exploration.level === 'district') && (
              <div className="flex flex-col items-center">
                <button
                  type="button"
                  onClick={onToggleDock}
                  aria-expanded={dockOpen}
                  aria-controls="exploration-dock"
                  className="font-ui pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 rounded-t-lg border border-b-0 border-[#7A5236]/20 bg-[#F7F0E2]/95 px-3 py-1.5 text-xs font-medium text-[#5C3C26] transition-colors hover:bg-[#F2E4C9] whitespace-nowrap shrink-0"
                >
                  {dockOpen ? (
                    <>
                      <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Masquer</span>
                    </>
                  ) : (
                    <>
                      <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {exploration.level === 'overview'
                          ? 'Afficher les quartiers'
                          : 'Afficher les lieux du quartier'}
                      </span>
                    </>
                  )}
                </button>

                <nav
                  id="exploration-dock"
                  aria-label="Exploration de SIDEQUEST"
                  className={`pointer-events-auto max-w-[min(96vw,1180px)] overflow-hidden rounded-xl border border-[#7A5236]/20 bg-[#F7F0E2]/95 shadow-md transition-all duration-200 ${
                    dockOpen
                      ? 'translate-y-0 opacity-100 px-3.5 py-2.5'
                      : 'pointer-events-none translate-y-6 opacity-0 h-0 border-0 p-0'
                  }`}
                >
                  {exploration.level === 'overview' ? (
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <div
                        className="flex flex-wrap items-center justify-center gap-1.5"
                        role="group"
                        aria-label="Quartiers de SIDEQUEST"
                      >
                        {DISTRICTS.map((district) => (
                          <button
                            key={district.id}
                            type="button"
                            data-testid={`dock-district-${district.id}`}
                            onClick={() => onSelectDistrict(district.id)}
                            className="font-ui inline-flex items-center gap-1.5 rounded-lg bg-[#EDE1CA] px-3 py-2 text-xs font-medium text-[#4A3222] transition-colors hover:bg-[#7A5236] hover:text-[#F2E4C9] whitespace-nowrap shrink-0"
                          >
                            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#D9A441]" aria-hidden="true" />
                            <span>{district.name}</span>
                          </button>
                        ))}
                      </div>
                      <span
                        className="hidden h-5 w-px bg-[#7A5236]/20 sm:inline-block"
                        aria-hidden="true"
                      />
                      <p className="font-ui text-xs text-[#6B4E37] whitespace-nowrap">
                        Cliquer un quartier · ZQSD · Glisser · Molette
                      </p>
                    </div>
                  ) : (
                    activeDistrict && (
                      <div className="flex flex-col items-center gap-2">
                        <p className="font-ui max-w-2xl text-center text-xs text-[#5C3C26]">
                          {activeDistrict.description}
                        </p>
                        <div
                          className="flex flex-wrap items-center justify-center gap-1.5"
                          role="group"
                          aria-label={`Lieux de ${activeDistrict.name}`}
                        >
                          {districtElements.map((el) => {
                            const isSelected =
                              isArtisanSoloScene && artisanSelection.selectedId === el.id;
                            const isHovered =
                              isArtisanSoloScene && artisanSelection.hoveredId === el.id;
                            return (
                              <button
                                key={el.id}
                                type="button"
                                data-testid={`dock-element-${el.id}`}
                                onMouseEnter={
                                  isArtisanSoloScene ? () => onHoverArtisanPlace(el.id) : undefined
                                }
                                onMouseLeave={
                                  isArtisanSoloScene ? () => onHoverArtisanPlace(null) : undefined
                                }
                                onClick={() =>
                                  isArtisanSoloScene
                                    ? onSelectArtisanPlace(el.id)
                                    : onSelectElement(el.id)
                                }
                                className={`font-ui inline-flex items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                                  isArtisanSoloScene ? 'min-h-[48px] min-w-[48px] py-2' : 'py-1.5'
                                } ${
                                  isSelected
                                    ? 'border-2 border-[#D9A441] bg-[#7A5236] text-[#F2E4C9]'
                                    : isHovered
                                      ? 'border border-[#D9A441] bg-[#E2D2B4] text-[#4A3222]'
                                      : 'bg-[#EDE1CA] text-[#4A3222] hover:bg-[#7A5236] hover:text-[#F2E4C9]'
                                }`}
                              >
                                <span>{el.name}</span>
                                {el.hasInterior && (
                                  <DoorOpen
                                    className={`h-3.5 w-3.5 shrink-0 ${
                                      isSelected ? 'text-[#D9A441]' : 'opacity-80'
                                    }`}
                                    aria-label="Intérieur visitable"
                                  />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )
                  )}
                </nav>
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
}
