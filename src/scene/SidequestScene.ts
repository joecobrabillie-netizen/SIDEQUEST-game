import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { PALETTE } from './palette';
import {
  WORLD_CONFIG,
  CAMERA_PRESETS,
  BUILDINGS,
  validateSceneLayout,
  type CameraPreset,
} from './layout';
import { createTextureBundle } from './textures';
import { createMaterialLibrary, type MaterialLibrary } from './materials';
import { DAY_NIGHT_CONFIG, sampleDayNightCycle } from './dayNightCycle';
import { sampleLanternFlicker } from './ambientConfig';
import {
  PLAYER_CONTROLS_CONFIG,
  clampTargetToWorld,
  computeCameraRelativeMoveDelta,
  mapKeyToMoveDirection,
  type MoveDirectionKey,
} from './playerControls';
import { buildAmbientAnimations } from './builders/ambientAnimationsBuilder';
import { buildTerrainAndPlaza } from './builders/terrainBuilder';
import { buildFountain } from './builders/fountainBuilder';
import { buildMedievalBuildings } from './builders/buildingBuilder';
import { buildPlazaProps } from './builders/propsBuilder';
import { buildNature } from './builders/natureBuilder';
import { buildArtisanDistrict } from './builders/artisanDistrictBuilder';
import {
  ARTISAN_CONFIG,
  ARTISAN_WORKSHOPS,
  validateArtisanDistrict,
} from './artisanLayout';
import { buildGardenDistrict } from './builders/gardenDistrictBuilder';
import {
  GARDEN_CONFIG,
  GARDEN_PONDS,
  GARDEN_PAVILIONS,
  GARDEN_BENCHES,
  validateGardenDistrict,
} from './gardenLayout';
import { buildAdventureDistrict } from './builders/adventureDistrictBuilder';
import {
  ADVENTURE_CONFIG,
  ADVENTURE_RUINS,
  ADVENTURE_TREES,
  validateAdventureDistrict,
} from './adventureLayout';
import { buildLanternDistrict } from './builders/lanternDistrictBuilder';
import {
  LANTERN_CONFIG,
  LANTERN_BUILDINGS,
  LANTERN_POSTS,
  LANTERN_FOUNTAINS,
  validateLanternDistrict,
} from './lanternLayout';
import {
  DISTRICTS,
  EXPLORATION_ELEMENTS,
  INITIAL_EXPLORATION_STATE,
  computeDistrictCameraView,
  computeElementCameraView,
  computeOverviewCameraView,
  getDistrictById,
  getElementById,
  getZoomBoundsForLevel,
  reduceExplorationState,
  resolveDistrictAtPoint,
  resolveElementNearPoint,
  type DistrictId,
  type ExplorationState,
} from './explorationCatalog';
import { getInteriorDefinition } from './interiors/interiorRegistry';
import { buildModularInterior, type BuiltInterior } from './builders/interiorBuilder';
import {
  buildSelectionHighlight,
  type SelectionHighlightController,
} from './builders/selectionIndicatorBuilder';
import {
  ARTISAN_SCENE_CONFIG,
  clampTargetToArtisanSoloScene,
  cloneUniverseCameraSnapshot,
  computeArtisanImmersiveCamera,
  createArtisanSceneTransition,
  sampleArtisanSceneTransition,
  type ActiveWorldScene,
  type ArtisanSceneTransition,
  type UniverseCameraSnapshot,
} from './artisanSceneTransition';
import { buildArtisanSoloFraming } from './builders/artisanSoloFramingBuilder';
import {
  ARTISAN_SELECTABLE_PLACES,
  ARTISAN_SELECTION_CONFIG,
  INITIAL_ARTISAN_SELECTION_STATE,
  clampPlaceLabelToViewport,
  ensureMinimumTouchBounds,
  getArtisanPlaceById,
  pickProjectedArtisanPlace,
  reduceArtisanSelectionState,
  type ArtisanPlaceLabelOverlay,
  type ArtisanSelectionSnapshot,
  type ArtisanSelectionState,
  type ProjectedArtisanPlace,
} from './artisanPlaceSelection';
import {
  buildArtisanGoldenOutline,
  type ArtisanGoldenOutlineController,
} from './builders/artisanOutlineBuilder';

export type SceneCameraPresetId =
  | CameraPreset['id']
  | typeof ARTISAN_CONFIG.cameraPreset.id
  | typeof GARDEN_CONFIG.cameraPreset.id
  | typeof ADVENTURE_CONFIG.cameraPreset.id
  | typeof LANTERN_CONFIG.cameraPreset.id;

export interface DistrictScreenMarker {
  id: DistrictId;
  name: string;
  shortName: string;
  x: number;
  y: number;
  visible: boolean;
}

export interface SidequestSceneCallbacks {
  onContextLost?: () => void;
  onContextRestored?: () => void;
  onUserOrbitStart?: () => void;
  onExplorationChange?: (state: ExplorationState) => void;
  onDistrictMarkersChange?: (markers: DistrictScreenMarker[]) => void;
  onWorldSceneChange?: (scene: ActiveWorldScene) => void;
  onSceneTransitionFade?: (opacity: number, active: boolean) => void;
  onArtisanSelectionChange?: (snapshot: ArtisanSelectionSnapshot) => void;
}

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

const ELEMENT_ID_SET = new Set(EXPLORATION_ELEMENTS.map((e) => e.id));
const INTERIOR_BG_COLOR = new THREE.Color(0x2d2723);

export class SidequestScene {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly worldRoot: THREE.Group;
  private readonly pickableRoot: THREE.Group;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly isSoftwareGl: boolean;

  private readonly disposables: THREE.BufferGeometry[] = [];
  private readonly extraMaterials: THREE.Material[] = [];
  private readonly extraTextures: THREE.Texture[] = [];
  private readonly disposeTextures: () => void;
  private readonly disposeMaterials: () => void;
  private readonly envTexture: THREE.Texture;

  private readonly hemiLight: THREE.HemisphereLight;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly bounceLight: THREE.DirectionalLight;
  private readonly sceneFog: THREE.Fog;
  private readonly skyColor: THREE.Color;
  private readonly materials: MaterialLibrary;
  private readonly lanternCityPoolMat: THREE.MeshBasicMaterial | null;
  private readonly lanternCityCoreMat: THREE.MeshStandardMaterial | null;
  private readonly lanternCityWindowMat: THREE.MeshStandardMaterial | null;
  private readonly animatedLanternPointLights: Array<{
    light: THREE.PointLight;
    baseIntensity: number;
    baseDistance: number;
  }> = [];
  private readonly staticLanternPointLights: Array<{
    light: THREE.PointLight;
    baseIntensity: number;
    baseDistance: number;
  }> = [];
  private readonly lodMicroDetails: THREE.Object3D[] = [];
  private lodDetailsHidden = false;
  private readonly cycleOffsetSeconds: number;

  private readonly updateFountain: (elapsed: number) => void;
  private readonly updateProps: (elapsed: number) => void;
  private readonly updateArtisan: (elapsed: number) => void;
  private readonly updateGarden: (elapsed: number) => void;
  private readonly updateAdventure: (elapsed: number) => void;
  private readonly updateLanterns: (elapsed: number) => void;
  private readonly updateAmbient: (elapsed: number) => void;

  private readonly selectionHighlight: SelectionHighlightController;
  private readonly artisanSelectedOutline: ArtisanGoldenOutlineController;
  private readonly artisanHoverOutline: ArtisanGoldenOutlineController;
  private readonly artisanGroup: THREE.Group;
  private readonly otherDistrictGroups: THREE.Object3D[] = [];
  private readonly artisanSoloBackdrop: THREE.Group;
  private activeWorldScene: ActiveWorldScene = 'universe';
  private savedUniverseCamera: UniverseCameraSnapshot | null = null;
  private savedUniverseExploration: ExplorationState | null = null;
  private sceneTransition: ArtisanSceneTransition | null = null;
  private transitionStepTimer = 0;
  private lastReportedFadeOpacity = -1;
  private lastReportedFadeActive = false;

  private artisanSelection: ArtisanSelectionState = { ...INITIAL_ARTISAN_SELECTION_STATE };
  private projectedArtisanPlaces: ProjectedArtisanPlace[] = [];
  private lastArtisanSnapshotKey = '';

  private activeInterior: BuiltInterior | null = null;
  private explorationState: ExplorationState = { ...INITIAL_EXPLORATION_STATE };
  private readonly onExplorationChange?: (state: ExplorationState) => void;
  private readonly onDistrictMarkersChange?: (markers: DistrictScreenMarker[]) => void;
  private readonly onWorldSceneChange?: (scene: ActiveWorldScene) => void;
  private readonly onSceneTransitionFade?: (opacity: number, active: boolean) => void;
  private readonly onArtisanSelectionChange?: (snapshot: ArtisanSelectionSnapshot) => void;

  // Smooth eased camera transition state (zero per-frame GC allocations)
  private readonly startCamPos = new THREE.Vector3();
  private readonly startLookAt = new THREE.Vector3();
  private readonly targetCamPos = new THREE.Vector3();
  private readonly targetLookAt = new THREE.Vector3();
  private transitionActive = false;
  private transitionElapsed = 0;
  private transitionDuration = 0.85;

  // Reusable scratch objects for movement, picking, and marker projection
  private readonly moveCamTuple: [number, number, number] = [0, 0, 0];
  private readonly moveTargetTuple: [number, number, number] = [0, 0, 0];
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();
  private readonly projectVec = new THREE.Vector3();
  private readonly groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private readonly groundHitPoint = new THREE.Vector3();
  private lastMarkerCoords: Array<{ x: number; y: number; visible: boolean }> = [];
  private lastHoverCheck = 0;

  // Pointer click/tap vs drag/pinch disambiguation
  private readonly activePointers = new Map<number, { startX: number; startY: number }>();
  private maxPointersInGesture = 0;

  private readonly pressedDirections = new Set<MoveDirectionKey>();
  private joystickX = 0;
  private joystickY = 0;
  private readonly onUserOrbitStart?: () => void;

  private frameId = 0;
  private disposed = false;
  private startTime = performance.now();
  private lastFrameTime = performance.now();
  private fpsFrameCount = 0;
  private fpsWindowStart = performance.now();
  private lastAttrSync = 0;
  private lastDayNightPhase = '';
  private lastDayNightSkyHex = '';
  private latestDayNightTime = 0;
  private latestLanternPower = 0;

  private readonly onResizeBound: () => void;
  private readonly onKeyDownBound: (e: KeyboardEvent) => void;
  private readonly onKeyUpBound: (e: KeyboardEvent) => void;
  private readonly onWindowBlurBound: () => void;
  private readonly onPointerDownBound: (e: PointerEvent) => void;
  private readonly onPointerMoveBound: (e: PointerEvent) => void;
  private readonly onPointerUpBound: (e: PointerEvent) => void;
  private readonly onPointerCancelBound: (e: PointerEvent) => void;
  private readonly onPointerLeaveBound: () => void;
  private readonly onContextLostBound: (e: Event) => void;
  private readonly onContextRestoredBound: () => void;

  constructor(container: HTMLElement, callbacks: SidequestSceneCallbacks = {}) {
    this.container = container;
    this.onUserOrbitStart = callbacks.onUserOrbitStart;
    this.onExplorationChange = callbacks.onExplorationChange;
    this.onDistrictMarkersChange = callbacks.onDistrictMarkersChange;
    this.onWorldSceneChange = callbacks.onWorldSceneChange;
    this.onSceneTransitionFade = callbacks.onSceneTransitionFade;
    this.onArtisanSelectionChange = callbacks.onArtisanSelectionChange;
    this.isSoftwareGl = detectSoftwareWebGL();
    const rawOffset =
      typeof window !== 'undefined'
        ? Number(new URLSearchParams(window.location.search).get('cycleOffset') ?? '0')
        : 0;
    this.cycleOffsetSeconds = Number.isFinite(rawOffset) ? rawOffset : 0;

    const width = container.clientWidth || window.innerWidth || 1280;
    const height = container.clientHeight || window.innerHeight || 720;
    const aspect = width / height;

    // 1. Renderer setup
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('data-testid', 'sidequest-canvas');

    container.appendChild(this.renderer.domElement);

    // 2. Scene, Sky Background & Adaptive Horizon Fog
    this.scene = new THREE.Scene();
    this.skyColor = new THREE.Color(PALETTE.sky);
    this.scene.background = this.skyColor;
    // Start wide for Level 1 Overview so all 5 districts stay crisp even on portrait mobile
    this.sceneFog = new THREE.Fog(PALETTE.sky, 680, 1520);
    this.scene.fog = this.sceneFog;

    // Procedural Studio Environment Reflection for gilded lanterns & water sheen
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    this.scene.environmentIntensity = 0.34;
    pmrem.dispose();

    // 3. Perspective Camera starting cleanly at Level 1 (Overview of all 5 districts)
    const initialOverview = computeOverviewCameraView(aspect);
    this.camera = new THREE.PerspectiveCamera(
      WORLD_CONFIG.cameraFov,
      aspect,
      0.5,
      1650,
    );
    this.camera.position.set(...initialOverview.position);

    // 4. OrbitControls: Mouse drag rotation, scroll wheel zoom, touch drag & 2-finger pinch
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(...initialOverview.target);
    this.controls.enableRotate = true;
    this.controls.enableZoom = true;
    this.controls.enablePan = true;
    this.controls.screenSpacePanning = false;
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.065;
    this.controls.rotateSpeed = 0.78;
    this.controls.zoomSpeed = 0.95;
    this.controls.minPolarAngle = 0.2;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.1;
    const overviewBounds = getZoomBoundsForLevel('overview', aspect);
    this.controls.minDistance = overviewBounds.minDistance;
    this.controls.maxDistance = overviewBounds.maxDistance;
    this.controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_ROTATE,
    };
    this.controls.update();

    this.controls.addEventListener('start', () => {
      this.transitionActive = false;
      callbacks.onUserOrbitStart?.();
    });

    // 5. Stylized Outdoor Daylight Rig (driven by 120s Day/Night Cycle)
    this.hemiLight = new THREE.HemisphereLight(PALETTE.sky, PALETTE.grass, 1.0);
    this.hemiLight.position.set(0, 60, 0);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(PALETTE.cream, 1.95);
    this.sunLight.position.set(58, 62, 34);
    this.sunLight.target.position.set(-22, 0, -24);
    this.scene.add(this.sunLight.target);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 380;
    this.sunLight.shadow.camera.left = -165;
    this.sunLight.shadow.camera.right = 155;
    this.sunLight.shadow.camera.top = 156;
    this.sunLight.shadow.camera.bottom = -156;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.sunLight.shadow.radius = 3.2;
    this.scene.add(this.sunLight);

    this.bounceLight = new THREE.DirectionalLight(PALETTE.sky, 0.36);
    this.bounceLight.position.set(-34, 26, -32);
    this.scene.add(this.bounceLight);

    // 6. Reusable Procedural Textures & Materials
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const textures = createTextureBundle(maxAniso);
    const materials = createMaterialLibrary(textures);
    this.materials = materials;
    this.disposeTextures = textures.dispose;
    this.disposeMaterials = materials.dispose;

    // 7. Assemble Existing Modular 3D World untouched under worldRoot
    this.worldRoot = new THREE.Group();
    this.worldRoot.name = 'SidequestWorldRoot';
    this.pickableRoot = new THREE.Group();
    this.pickableRoot.name = 'SidequestPickableWorld';
    this.worldRoot.add(this.pickableRoot);
    this.scene.add(this.worldRoot);

    const terrain = buildTerrainAndPlaza(materials);
    const fountain = buildFountain(materials);
    const buildings = buildMedievalBuildings(materials);
    const props = buildPlazaProps(materials);
    const nature = buildNature(materials);
    const artisan = buildArtisanDistrict(materials);
    const garden = buildGardenDistrict(materials);
    const adventure = buildAdventureDistrict(materials);
    const lanterns = buildLanternDistrict(materials, this.isSoftwareGl);

    this.pickableRoot.add(terrain.group);
    this.pickableRoot.add(fountain.group);
    this.pickableRoot.add(buildings.group);
    this.pickableRoot.add(props.group);
    this.pickableRoot.add(nature.group);
    this.pickableRoot.add(artisan.group);
    this.pickableRoot.add(garden.group);
    this.pickableRoot.add(adventure.group);
    this.pickableRoot.add(lanterns.group);

    // Keep direct references so the individual Quartier des Artisans scene renders ONLY artisan.group
    this.artisanGroup = artisan.group;
    this.otherDistrictGroups.push(
      terrain.group,
      fountain.group,
      buildings.group,
      props.group,
      nature.group,
      garden.group,
      adventure.group,
      lanterns.group,
    );

    // Welcoming horizon, cobbled approach & floral framing visible strictly inside the standalone Quartier des Artisans scene
    const soloFraming = buildArtisanSoloFraming(materials, this.isSoftwareGl);
    this.artisanSoloBackdrop = soloFraming.group;
    this.disposables.push(...soloFraming.disposables);
    this.extraMaterials.push(...soloFraming.extraMaterials);
    this.worldRoot.add(this.artisanSoloBackdrop);

    // Lightweight distance-based LOD: hide micro instanced grass blades when zoomed far out
    const collectMicroDetails = (root: THREE.Object3D) => {
      root.traverse((obj) => {
        if (obj instanceof THREE.InstancedMesh && obj.count >= 40) {
          this.lodMicroDetails.push(obj);
        }
      });
    };
    collectMicroDetails(nature.group);
    collectMicroDetails(garden.group);
    collectMicroDetails(adventure.group);

    const ambient = buildAmbientAnimations(
      {
        nature: nature.group,
        props: props.group,
        artisan: artisan.group,
        garden: garden.group,
        adventure: adventure.group,
        lanterns: lanterns.group,
      },
      materials,
    );
    this.worldRoot.add(ambient.group);

    // Selection visual highlight ring (zero mesh duplication)
    this.selectionHighlight = buildSelectionHighlight();
    this.worldRoot.add(this.selectionHighlight.group);

    // Lightweight 1-draw-call golden #D9A441 architectural outlines for Quartier des Artisans hover & selection
    this.artisanSelectedOutline = buildArtisanGoldenOutline('ArtisanSelectedOutline');
    this.artisanHoverOutline = buildArtisanGoldenOutline('ArtisanHoverOutline');
    this.worldRoot.add(this.artisanSelectedOutline.group);
    this.worldRoot.add(this.artisanHoverOutline.group);

    this.disposables.push(
      ...terrain.disposables,
      ...fountain.disposables,
      ...buildings.disposables,
      ...props.disposables,
      ...nature.disposables,
      ...artisan.disposables,
      ...garden.disposables,
      ...adventure.disposables,
      ...lanterns.disposables,
      ...ambient.disposables,
    );
    this.extraMaterials.push(
      ...artisan.extraMaterials,
      ...garden.extraMaterials,
      ...adventure.extraMaterials,
      ...lanterns.extraMaterials,
      ...ambient.extraMaterials,
    );
    this.extraTextures.push(...lanterns.extraTextures, ...ambient.extraTextures);
    this.updateFountain = fountain.update;
    this.updateProps = props.update;
    this.updateArtisan = artisan.update;
    this.updateGarden = garden.update;
    this.updateAdventure = adventure.update;
    this.updateLanterns = lanterns.update;
    this.updateAmbient = ambient.update;

    // Collect lantern & glowing window materials/lights once for the 120s Day/Night cycle
    this.materials.windowWarm.emissive.setHex(DAY_NIGHT_CONFIG.lanternHex);
    this.lanternCityPoolMat =
      (lanterns.extraMaterials.find(
        (m): m is THREE.MeshBasicMaterial =>
          m instanceof THREE.MeshBasicMaterial && m.transparent && m.map !== null,
      ) as THREE.MeshBasicMaterial | undefined) ?? null;
    this.lanternCityCoreMat =
      (lanterns.extraMaterials.find(
        (m): m is THREE.MeshStandardMaterial =>
          m instanceof THREE.MeshStandardMaterial && m.emissiveIntensity >= 1.6,
      ) as THREE.MeshStandardMaterial | undefined) ?? null;
    this.lanternCityWindowMat =
      (lanterns.extraMaterials.find(
        (m): m is THREE.MeshStandardMaterial =>
          m instanceof THREE.MeshStandardMaterial &&
          m.emissiveIntensity >= 1.2 &&
          m.emissiveIntensity < 1.6,
      ) as THREE.MeshStandardMaterial | undefined) ?? null;

    const collectAnimatedPointLights = (root: THREE.Object3D) => {
      root.traverse((obj) => {
        if (obj instanceof THREE.PointLight) {
          this.animatedLanternPointLights.push({
            light: obj,
            baseIntensity: obj.intensity,
            baseDistance: obj.distance,
          });
        }
      });
    };
    collectAnimatedPointLights(props.group);
    collectAnimatedPointLights(artisan.group);
    lanterns.group.traverse((obj) => {
      if (obj instanceof THREE.PointLight) {
        this.staticLanternPointLights.push({
          light: obj,
          baseIntensity: obj.intensity,
          baseDistance: obj.distance,
        });
      }
    });

    // Apply initial Day/Night phase state before first frame render
    this.applyDayNightCycle(this.cycleOffsetSeconds, 0);

    // Pre-warm shaders on GPU devices to avoid first-frame stutter
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind resize, keyboard, pointer picking & WebGL context listeners
    this.onResizeBound = this.handleResize.bind(this);
    this.onKeyDownBound = (event: KeyboardEvent) => {
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey
      ) {
        return;
      }
      if (event.key === 'Escape' && this.explorationState.level !== 'overview') {
        event.preventDefault();
        this.goBack();
        return;
      }
      const dir = mapKeyToMoveDirection(event.key);
      if (!dir) return;
      if (event.key.startsWith('Arrow')) {
        event.preventDefault();
      }
      this.pressedDirections.add(dir);
      if (this.transitionActive) {
        this.transitionActive = false;
        this.onUserOrbitStart?.();
      }
    };
    this.onKeyUpBound = (event: KeyboardEvent) => {
      const dir = mapKeyToMoveDirection(event.key);
      if (dir) {
        this.pressedDirections.delete(dir);
      }
    };
    this.onWindowBlurBound = () => {
      this.pressedDirections.clear();
      this.activePointers.clear();
      this.maxPointersInGesture = 0;
      this.joystickX = 0;
      this.joystickY = 0;
    };

    this.onPointerDownBound = (event: PointerEvent) => {
      if (event.button !== 0 && event.pointerType === 'mouse') return;
      this.activePointers.set(event.pointerId, {
        startX: event.clientX,
        startY: event.clientY,
      });
      this.maxPointersInGesture = Math.max(this.maxPointersInGesture, this.activePointers.size);
    };

    this.onPointerMoveBound = (event: PointerEvent) => {
      if (
        event.pointerType !== 'mouse' ||
        this.activePointers.size > 0 ||
        this.explorationState.level === 'interior'
      ) {
        return;
      }
      const now = performance.now();
      const throttleMs = this.activeWorldScene === 'artisan-scene' ? 40 : 75;
      if (now - this.lastHoverCheck < throttleMs) return;
      this.lastHoverCheck = now;

      if (this.activeWorldScene === 'artisan-scene') {
        const hoveredId = this.pickArtisanPlaceAtClientPoint(event.clientX, event.clientY);
        this.renderer.domElement.style.cursor = hoveredId ? 'pointer' : '';
        this.hoverArtisanPlace(hoveredId);
        return;
      }

      const hoverHit = this.pickInteractiveAtClientPoint(event.clientX, event.clientY);
      this.renderer.domElement.style.cursor = hoverHit ? 'pointer' : '';
    };

    this.onPointerUpBound = (event: PointerEvent) => {
      const tracked = this.activePointers.get(event.pointerId);
      this.activePointers.delete(event.pointerId);
      const wasSingleGesture = this.maxPointersInGesture === 1;
      if (this.activePointers.size === 0) {
        this.maxPointersInGesture = 0;
      }
      if (!tracked || !wasSingleGesture) return;
      if (this.explorationState.level === 'interior') return;

      const movedPx = Math.hypot(
        event.clientX - tracked.startX,
        event.clientY - tracked.startY,
      );
      if (movedPx > 9) return; // Dragged camera -> ignore selection

      this.handleCanvasTap(event.clientX, event.clientY);
    };

    this.onPointerCancelBound = (event: PointerEvent) => {
      this.activePointers.delete(event.pointerId);
      if (this.activePointers.size === 0) {
        this.maxPointersInGesture = 0;
      }
    };

    this.onPointerLeaveBound = () => {
      if (this.activeWorldScene === 'artisan-scene' && this.artisanSelection.hoveredId !== null) {
        this.hoverArtisanPlace(null);
      }
      this.renderer.domElement.style.cursor = '';
    };

    this.onContextLostBound = (event: Event) => {
      event.preventDefault();
      this.stopLoop();
      callbacks.onContextLost?.();
    };
    this.onContextRestoredBound = () => {
      callbacks.onContextRestored?.();
      this.startLoop();
    };

    window.addEventListener('resize', this.onResizeBound);
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('blur', this.onWindowBlurBound);
    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointerdown', this.onPointerDownBound);
    canvas.addEventListener('pointermove', this.onPointerMoveBound, { passive: true });
    canvas.addEventListener('pointerup', this.onPointerUpBound);
    canvas.addEventListener('pointercancel', this.onPointerCancelBound);
    canvas.addEventListener('pointerleave', this.onPointerLeaveBound);
    canvas.addEventListener('webglcontextlost', this.onContextLostBound);
    canvas.addEventListener('webglcontextrestored', this.onContextRestoredBound);

    // Expose non-visible verification state attributes on container
    const overlapCount = validateSceneLayout().length;
    const artisanOverlapCount = validateArtisanDistrict().length;
    const gardenOverlapCount = validateGardenDistrict().length;
    const adventureOverlapCount = validateAdventureDistrict().length;
    const lanternOverlapCount = validateLanternDistrict().length;
    this.container.dataset.sceneReady = 'true';
    this.container.dataset.buildingCount = String(BUILDINGS.length);
    this.container.dataset.overlapCount = String(overlapCount);
    this.container.dataset.artisanWorkshopCount = String(ARTISAN_WORKSHOPS.length);
    this.container.dataset.artisanOverlapCount = String(artisanOverlapCount);
    this.container.dataset.smokeParticleCount = String(ARTISAN_CONFIG.forgeSmokeCount);
    this.container.dataset.gardenSize = String(GARDEN_CONFIG.size);
    this.container.dataset.gardenPondCount = String(GARDEN_PONDS.length);
    this.container.dataset.gardenPavilionCount = String(GARDEN_PAVILIONS.length);
    this.container.dataset.gardenBenchCount = String(GARDEN_BENCHES.length);
    this.container.dataset.gardenOverlapCount = String(gardenOverlapCount);
    this.container.dataset.adventureRuinCount = String(ADVENTURE_RUINS.length);
    this.container.dataset.adventureTreeCount = String(ADVENTURE_TREES.length);
    this.container.dataset.adventureOverlapCount = String(adventureOverlapCount);
    this.container.dataset.lanternBuildingCount = String(LANTERN_BUILDINGS.length);
    this.container.dataset.lanternPostCount = String(LANTERN_POSTS.length);
    this.container.dataset.lanternFountainCount = String(LANTERN_FOUNTAINS.length);
    this.container.dataset.lanternOverlapCount = String(lanternOverlapCount);
    this.container.dataset.animatedTreeCount = String(ambient.stats.animatedTrees);
    this.container.dataset.animatedFlowerCount = String(ambient.stats.animatedFlowers);
    this.container.dataset.cloudCount = String(ambient.stats.cloudCount);
    this.container.dataset.waterFlowSurfaceCount = String(ambient.stats.waterFlowSurfaces);
    this.container.dataset.rendererMode = this.isSoftwareGl ? 'software' : 'gpu';

    this.syncExplorationAttributes();
    this.syncCameraAttributes();
    this.emitDistrictMarkers(true);

    // Render first frame & begin paced animation loop
    this.startLoop();
  }

  public getExplorationState(): ExplorationState {
    return { ...this.explorationState };
  }

  public getActiveWorldScene(): ActiveWorldScene {
    return this.activeWorldScene;
  }

  /**
   * Navigates into the standalone Quartier des Artisans scene via a 1-second progressive fade
   * (no map zoom) while hiding all other districts and saving the exact Universe view.
   */
  public enterArtisanScene(): void {
    if (this.activeWorldScene === 'artisan-scene' || this.sceneTransition) return;

    this.transitionActive = false;
    this.savedUniverseCamera = cloneUniverseCameraSnapshot({
      position: [this.camera.position.x, this.camera.position.y, this.camera.position.z],
      target: [this.controls.target.x, this.controls.target.y, this.controls.target.z],
      fov: this.camera.fov,
      minDistance: this.controls.minDistance,
      maxDistance: this.controls.maxDistance,
      fogNear: this.sceneFog.near,
      fogFar: this.sceneFog.far,
    });
    this.savedUniverseExploration = { ...this.explorationState };

    this.startArtisanSceneTransition('universe', 'artisan-scene');
  }

  /**
   * Returns from the standalone Quartier des Artisans scene to the exact previous Universe view
   * via a 1-second progressive fade.
   */
  public returnToUniverse(): void {
    if (this.activeWorldScene !== 'artisan-scene' || this.sceneTransition) return;
    this.transitionActive = false;
    this.startArtisanSceneTransition('artisan-scene', 'universe');
  }

  private startArtisanSceneTransition(from: ActiveWorldScene, to: ActiveWorldScene): void {
    this.clearTransitionTimer();
    this.sceneTransition = createArtisanSceneTransition(
      from,
      to,
      performance.now(),
      ARTISAN_SCENE_CONFIG.transitionDurationMs,
    );
    this.syncExplorationAttributes();
    this.reportTransitionFade(0, true);

    const driveTransition = () => {
      if (this.disposed || !this.sceneTransition) {
        this.clearTransitionTimer();
        return;
      }
      this.stepArtisanSceneTransition(performance.now());
      if (this.sceneTransition) {
        this.transitionStepTimer = window.setTimeout(driveTransition, 16);
      }
    };
    this.transitionStepTimer = window.setTimeout(driveTransition, 16);
  }

  private clearTransitionTimer(): void {
    if (this.transitionStepTimer !== 0) {
      clearTimeout(this.transitionStepTimer);
      this.transitionStepTimer = 0;
    }
  }

  private reportTransitionFade(opacity: number, active: boolean): void {
    const rounded = Math.round(opacity * 1000) / 1000;
    if (
      rounded !== this.lastReportedFadeOpacity ||
      active !== this.lastReportedFadeActive
    ) {
      this.lastReportedFadeOpacity = rounded;
      this.lastReportedFadeActive = active;
      this.onSceneTransitionFade?.(rounded, active);
    }
  }

  private stepArtisanSceneTransition(nowMs: number): void {
    const transition = this.sceneTransition;
    if (!transition) return;

    const sample = sampleArtisanSceneTransition(transition, nowMs);

    if (sample.shouldSwap) {
      transition.swapped = true;
      if (transition.to === 'artisan-scene') {
        this.swapIntoSoloArtisanScene();
      } else {
        this.swapBackToUniverseScene();
      }
    }

    if (sample.completed) {
      this.sceneTransition = null;
      this.clearTransitionTimer();
      this.reportTransitionFade(0, false);
      this.syncExplorationAttributes();
      return;
    }

    this.reportTransitionFade(sample.opacity, true);
  }

  private swapIntoSoloArtisanScene(): void {
    if (this.explorationState.level === 'interior') {
      this.teardownActiveInterior();
    }

    // Hide all other districts so ONLY the Quartier des Artisans scene is loaded/rendered
    for (let i = 0; i < this.otherDistrictGroups.length; i++) {
      this.otherDistrictGroups[i].visible = false;
    }
    this.artisanGroup.visible = true;
    this.artisanSoloBackdrop.visible = true;
    this.sunLight.target.position.set(71, 0, 0);
    this.activeWorldScene = 'artisan-scene';

    const width = this.container.clientWidth || window.innerWidth || 1280;
    const height = this.container.clientHeight || window.innerHeight || 720;
    const immersive = computeArtisanImmersiveCamera(width, height);

    this.sceneFog.near = 135;
    this.sceneFog.far = 360;

    this.camera.fov = immersive.fov;
    this.camera.updateProjectionMatrix();

    this.controls.minDistance = immersive.minDistance;
    this.controls.maxDistance = immersive.maxDistance;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.01;
    this.controls.enablePan = true;
    this.snapCameraImmediate(immersive.position, immersive.target);

    this.selectionHighlight.hide();
    this.artisanSelection = { ...INITIAL_ARTISAN_SELECTION_STATE };
    this.syncArtisanOutlines();
    this.explorationState = {
      level: 'district',
      districtId: 'artisan',
      elementId: null,
    };

    this.syncExplorationAttributes();
    this.syncCameraAttributes();
    this.refreshArtisanPlaceProjections(true);
    const elapsed = (performance.now() - this.startTime) / 1000;
    this.applyDayNightCycle(elapsed + this.cycleOffsetSeconds, elapsed);
    this.renderer.render(this.scene, this.camera);

    this.onWorldSceneChange?.('artisan-scene');
    this.onExplorationChange?.({ ...this.explorationState });
    this.emitDistrictMarkers(true);
  }

  private swapBackToUniverseScene(): void {
    if (this.explorationState.level === 'interior') {
      this.teardownActiveInterior();
    }

    // Restore all existing districts untouched
    for (let i = 0; i < this.otherDistrictGroups.length; i++) {
      this.otherDistrictGroups[i].visible = true;
    }
    this.artisanGroup.visible = true;
    this.artisanSoloBackdrop.visible = false;
    this.sunLight.target.position.set(-22, 0, -24);
    this.activeWorldScene = 'universe';

    const restoredExploration = this.savedUniverseExploration ?? { ...INITIAL_EXPLORATION_STATE };
    this.explorationState = { ...restoredExploration };
    this.controls.maxPolarAngle = Math.PI / 2 - 0.1;

    if (this.savedUniverseCamera) {
      this.camera.fov = this.savedUniverseCamera.fov;
      this.camera.updateProjectionMatrix();
      this.sceneFog.near = this.savedUniverseCamera.fogNear;
      this.sceneFog.far = this.savedUniverseCamera.fogFar;
      this.controls.minDistance = this.savedUniverseCamera.minDistance;
      this.controls.maxDistance = this.savedUniverseCamera.maxDistance;
      this.controls.enablePan = true;
      this.snapCameraImmediate(
        this.savedUniverseCamera.position,
        this.savedUniverseCamera.target,
      );
    } else {
      this.camera.fov = WORLD_CONFIG.cameraFov;
      this.camera.updateProjectionMatrix();
      const aspect = this.camera.aspect || 16 / 9;
      const view = computeOverviewCameraView(aspect);
      const bounds = getZoomBoundsForLevel('overview', aspect);
      this.controls.minDistance = bounds.minDistance;
      this.controls.maxDistance = bounds.maxDistance;
      this.sceneFog.near = 680;
      this.sceneFog.far = 1520;
      this.snapCameraImmediate(view.position, view.target);
    }

    if (this.explorationState.level === 'overview') {
      this.selectionHighlight.hide();
    } else if (this.explorationState.level === 'district' && this.explorationState.districtId) {
      const d = getDistrictById(this.explorationState.districtId);
      if (d) {
        this.selectionHighlight.showAt(d.center[0], d.center[2], d.highlightRadius, 'district');
      }
    } else if (this.explorationState.level === 'element' && this.explorationState.elementId) {
      const el = getElementById(this.explorationState.elementId);
      if (el) {
        this.selectionHighlight.showAt(el.x, el.z, Math.max(3.6, el.radius * 1.12), 'element');
      }
    }

    this.artisanSelection = { ...INITIAL_ARTISAN_SELECTION_STATE };
    this.artisanSelectedOutline.hide();
    this.artisanHoverOutline.hide();
    this.projectedArtisanPlaces = [];
    this.emitArtisanSelectionSnapshot(true);

    this.syncExplorationAttributes();
    this.syncCameraAttributes();
    const elapsed = (performance.now() - this.startTime) / 1000;
    this.applyDayNightCycle(elapsed + this.cycleOffsetSeconds, elapsed);
    this.renderer.render(this.scene, this.camera);

    this.onWorldSceneChange?.('universe');
    this.onExplorationChange?.({ ...this.explorationState });
    this.emitDistrictMarkers(true);
  }

  public selectDistrict(districtId: DistrictId): void {
    if (this.sceneTransition) return;
    // Clicking/tapping Quartier des Artisans enters its dedicated solo scene with a 1s fade (no map zoom)
    if (districtId === 'artisan' && this.activeWorldScene === 'universe') {
      this.enterArtisanScene();
      return;
    }
    if (this.activeWorldScene === 'artisan-scene') {
      if (districtId !== 'artisan') {
        this.returnToUniverse();
      }
      return;
    }
    const next = reduceExplorationState(this.explorationState, {
      type: 'SELECT_DISTRICT',
      districtId,
    });
    this.applyExplorationState(next);
  }

  public selectArtisanPlace(placeId: string | null): void {
    if (this.sceneTransition || this.activeWorldScene !== 'artisan-scene') return;
    if (this.explorationState.level === 'interior') return;
    const next = reduceArtisanSelectionState(this.artisanSelection, {
      type: 'SELECT',
      placeId,
    });
    this.artisanSelection = next;
    this.syncArtisanOutlines();
    this.refreshArtisanPlaceProjections(true);
    this.syncExplorationAttributes();
    if (this.isSoftwareGl) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  public hoverArtisanPlace(placeId: string | null): void {
    if (this.sceneTransition || this.activeWorldScene !== 'artisan-scene') return;
    if (this.explorationState.level === 'interior') return;
    const next = reduceArtisanSelectionState(this.artisanSelection, {
      type: 'HOVER',
      placeId,
    });
    if (next === this.artisanSelection) return;
    this.artisanSelection = next;
    this.syncArtisanOutlines();
    this.refreshArtisanPlaceProjections(true);
    this.syncExplorationAttributes();
    if (this.isSoftwareGl) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  public selectElement(elementId: string): void {
    if (this.sceneTransition) return;
    // Inside standalone Quartier des Artisans scene: highlight & name place with ZERO camera zoom
    if (this.activeWorldScene === 'artisan-scene' && getArtisanPlaceById(elementId)) {
      this.selectArtisanPlace(elementId);
      return;
    }
    const next = reduceExplorationState(this.explorationState, {
      type: 'SELECT_ELEMENT',
      elementId,
    });
    this.applyExplorationState(next);
  }

  public enterInterior(elementId?: string): void {
    if (this.sceneTransition) return;
    const next = reduceExplorationState(this.explorationState, {
      type: 'ENTER_INTERIOR',
      elementId,
    });
    this.applyExplorationState(next);
  }

  public exitInterior(): void {
    if (this.sceneTransition) return;
    if (this.activeWorldScene === 'artisan-scene') {
      this.applyExplorationState({
        level: 'district',
        districtId: 'artisan',
        elementId: null,
      });
      this.syncArtisanOutlines();
      this.refreshArtisanPlaceProjections(true);
      if (this.isSoftwareGl) {
        this.renderer.render(this.scene, this.camera);
      }
      return;
    }
    const next = reduceExplorationState(this.explorationState, {
      type: 'EXIT_INTERIOR',
    });
    this.applyExplorationState(next);
  }

  public backToDistrict(): void {
    if (this.sceneTransition) return;
    const next = reduceExplorationState(this.explorationState, {
      type: 'BACK_TO_DISTRICT',
    });
    this.applyExplorationState(next);
  }

  public goToOverview(): void {
    if (this.sceneTransition) return;
    if (this.activeWorldScene === 'artisan-scene') {
      this.returnToUniverse();
      return;
    }
    const next = reduceExplorationState(this.explorationState, {
      type: 'BACK_TO_OVERVIEW',
    });
    this.applyExplorationState(next);
  }

  public goBack(): void {
    if (this.sceneTransition) return;
    if (
      this.activeWorldScene === 'artisan-scene' &&
      this.explorationState.level === 'district'
    ) {
      this.returnToUniverse();
      return;
    }
    const next = reduceExplorationState(this.explorationState, {
      type: 'GO_BACK',
    });
    this.applyExplorationState(next);
  }

  public applyCameraPreset(presetId: SceneCameraPresetId): void {
    // Route district presets cleanly through the responsive exploration system
    if (presetId === 'artisan') {
      this.selectDistrict('artisan');
      return;
    }
    if (presetId === 'garden') {
      this.selectDistrict('garden');
      return;
    }
    if (presetId === 'adventure') {
      this.selectDistrict('adventure');
      return;
    }
    if (presetId === 'lanterns') {
      this.selectDistrict('lanterns');
      return;
    }
    if (presetId === 'overview') {
      this.goToOverview();
      return;
    }
    if (presetId === 'fountain') {
      this.selectElement('CentralFountain');
      return;
    }
    if (presetId === 'isometric') {
      this.selectDistrict('place-centrale');
      return;
    }

    const preset = CAMERA_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    if (this.explorationState.level === 'interior') {
      this.teardownActiveInterior();
    }
    this.beginCameraTransition(preset.position, preset.target, 0.8);
  }

  public setJoystickInput(x: number, y: number): void {
    this.joystickX = Number.isFinite(x) ? Math.max(-1, Math.min(1, x)) : 0;
    this.joystickY = Number.isFinite(y) ? Math.max(-1, Math.min(1, y)) : 0;
    if ((Math.abs(this.joystickX) > 0.01 || Math.abs(this.joystickY) > 0.01) && this.transitionActive) {
      this.transitionActive = false;
      this.onUserOrbitStart?.();
    }
  }

  private applyExplorationState(next: ExplorationState): void {
    const prevLevel = this.explorationState.level;
    this.explorationState = next;
    const aspect = this.camera.aspect || 16 / 9;

    // 1. Update OrbitControls zoom bounds dynamically for the active level
    const bounds = getZoomBoundsForLevel(next.level, aspect);
    this.controls.minDistance = bounds.minDistance;
    this.controls.maxDistance = bounds.maxDistance;
    this.controls.enablePan = next.level !== 'interior';

    // 2. Manage Level 4 modular interior lifecycle vs exterior world visibility
    if (next.level === 'interior' && next.elementId) {
      const def = getInteriorDefinition(next.elementId);
      if (def) {
        this.teardownActiveInterior();
        this.worldRoot.visible = false;
        this.sunLight.visible = false;
        this.hemiLight.visible = false;
        this.bounceLight.visible = false;
        this.scene.fog = null;
        this.scene.background = INTERIOR_BG_COLOR;

        this.activeInterior = buildModularInterior(def, this.materials, this.isSoftwareGl);
        this.scene.add(this.activeInterior.group);
        this.selectionHighlight.hide();
        this.artisanSelectedOutline.hide();
        this.artisanHoverOutline.hide();
        this.emitArtisanSelectionSnapshot(true);

        const portraitScale = aspect < 0.85 ? 1.32 : 1.0;
        const pos: [number, number, number] = [
          def.cameraPosition[0] * portraitScale,
          def.cameraPosition[1] * portraitScale,
          def.cameraPosition[2] * portraitScale,
        ];
        // Snap cleanly into the interior diorama to avoid flying through exterior walls
        this.snapCameraImmediate(pos, def.cameraTarget);
      }
    } else {
      const wasInterior = prevLevel === 'interior';
      if (wasInterior) {
        this.teardownActiveInterior();
      }

      // Adaptive fog range: wide in overview so all 5 districts stay vivid, natural closer in
      if (next.level === 'overview') {
        this.sceneFog.near = 680;
        this.sceneFog.far = 1520;
        this.selectionHighlight.hide();
        const view = computeOverviewCameraView(aspect);
        if (wasInterior) {
          this.snapCameraImmediate(view.position, view.target);
        } else {
          this.beginCameraTransition(view.position, view.target, 0.9);
        }
      } else if (next.level === 'district' && next.districtId) {
        if (this.activeWorldScene === 'artisan-scene' && next.districtId === 'artisan') {
          const width = this.container.clientWidth || window.innerWidth || 1280;
          const height = this.container.clientHeight || window.innerHeight || 720;
          const immersive = computeArtisanImmersiveCamera(width, height);
          this.camera.fov = immersive.fov;
          this.camera.updateProjectionMatrix();
          this.controls.minDistance = immersive.minDistance;
          this.controls.maxDistance = immersive.maxDistance;
          this.controls.maxPolarAngle = Math.PI / 2 - 0.01;
          this.sceneFog.near = 135;
          this.sceneFog.far = 360;
          this.selectionHighlight.hide();
          if (wasInterior) {
            this.snapCameraImmediate(immersive.position, immersive.target);
          } else {
            this.beginCameraTransition(immersive.position, immersive.target, 0.85);
          }
        } else {
          this.sceneFog.near = 250;
          this.sceneFog.far = 620;
          const district = getDistrictById(next.districtId);
          if (district) {
            this.selectionHighlight.showAt(
              district.center[0],
              district.center[2],
              district.highlightRadius,
              'district',
            );
            const view = computeDistrictCameraView(district.id, aspect);
            if (wasInterior) {
              this.snapCameraImmediate(view.position, view.target);
            } else {
              this.beginCameraTransition(view.position, view.target, 0.85);
            }
          }
        }
      } else if (next.level === 'element' && next.elementId) {
        this.sceneFog.near = 220;
        this.sceneFog.far = 520;
        const element = getElementById(next.elementId);
        if (element) {
          this.selectionHighlight.showAt(
            element.x,
            element.z,
            Math.max(3.6, element.radius * 1.12),
            'element',
          );
          const view = computeElementCameraView(element.id, aspect);
          if (view) {
            if (wasInterior) {
              this.snapCameraImmediate(view.position, view.target);
            } else {
              this.beginCameraTransition(view.position, view.target, 0.78);
            }
          }
        }
      }
    }

    this.syncExplorationAttributes();
    this.syncCameraAttributes();
    if (this.isSoftwareGl) {
      const elapsed = (performance.now() - this.startTime) / 1000;
      this.applyDayNightCycle(elapsed + this.cycleOffsetSeconds, elapsed);
      this.renderer.render(this.scene, this.camera);
    }
    this.onExplorationChange?.({ ...this.explorationState });
    this.emitDistrictMarkers(true);
  }

  private teardownActiveInterior(): void {
    if (this.activeInterior) {
      this.scene.remove(this.activeInterior.group);
      this.activeInterior.dispose();
      this.activeInterior = null;
    }
    this.worldRoot.visible = true;
    this.sunLight.visible = true;
    this.hemiLight.visible = true;
    this.bounceLight.visible = true;
    this.scene.fog = this.sceneFog;
    this.scene.background = this.skyColor;
  }

  private snapCameraImmediate(
    position: readonly [number, number, number],
    target: readonly [number, number, number],
  ): void {
    this.camera.position.set(position[0], position[1], position[2]);
    this.controls.target.set(target[0], target[1], target[2]);
    this.controls.update();
    this.transitionActive = false;
  }

  private beginCameraTransition(
    position: readonly [number, number, number],
    target: readonly [number, number, number],
    durationSec = 0.85,
  ): void {
    this.targetCamPos.set(position[0], position[1], position[2]);
    this.targetLookAt.set(target[0], target[1], target[2]);

    if (this.isSoftwareGl) {
      this.snapCameraImmediate(position, target);
      this.syncCameraAttributes();
      return;
    }

    this.startCamPos.copy(this.camera.position);
    this.startLookAt.copy(this.controls.target);
    this.transitionElapsed = 0;
    this.transitionDuration = durationSec;
    this.transitionActive = true;
  }

  private findElementIdInAncestors(obj: THREE.Object3D | null): string | null {
    let curr: THREE.Object3D | null = obj;
    while (curr && curr !== this.pickableRoot) {
      if (curr.name && ELEMENT_ID_SET.has(curr.name)) {
        return curr.name;
      }
      curr = curr.parent;
    }
    return null;
  }

  private pickInteractiveAtClientPoint(
    clientX: number,
    clientY: number,
  ): { kind: 'district'; districtId: DistrictId } | { kind: 'element'; elementId: string } | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    this.pointerNdc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    const pickTargets =
      this.activeWorldScene === 'artisan-scene'
        ? [this.artisanGroup]
        : this.pickableRoot.children;
    const hits = this.raycaster.intersectObjects(pickTargets, true);
    let worldX: number | null = null;
    let worldZ: number | null = null;
    let matchedElementId: string | null = null;

    for (const hit of hits) {
      if (!hit.object.visible) continue;
      if (worldX === null) {
        worldX = hit.point.x;
        worldZ = hit.point.z;
      }
      const elId = this.findElementIdInAncestors(hit.object);
      if (elId) {
        matchedElementId = elId;
        break;
      }
    }

    // Fallback to ground plane Y=0 intersection if pointer tapped open sky near district edge
    if (worldX === null || worldZ === null) {
      if (this.raycaster.ray.intersectPlane(this.groundPlane, this.groundHitPoint)) {
        worldX = this.groundHitPoint.x;
        worldZ = this.groundHitPoint.z;
      }
    }

    if (this.explorationState.level === 'overview') {
      if (matchedElementId) {
        const el = getElementById(matchedElementId);
        if (el) return { kind: 'district', districtId: el.districtId };
      }
      if (worldX !== null && worldZ !== null) {
        const distId = resolveDistrictAtPoint(worldX, worldZ, 12);
        if (distId) return { kind: 'district', districtId: distId };
      }
      return null;
    }

    // Level 2 (district) or Level 3 (element): prioritize individual landmarks
    if (matchedElementId) {
      return { kind: 'element', elementId: matchedElementId };
    }
    if (worldX !== null && worldZ !== null) {
      const nearby = resolveElementNearPoint(
        worldX,
        worldZ,
        this.explorationState.districtId,
        2.5,
      );
      if (nearby) {
        return { kind: 'element', elementId: nearby.id };
      }
      if (this.activeWorldScene === 'universe') {
        const tappedDistrict = resolveDistrictAtPoint(worldX, worldZ, 4);
        if (tappedDistrict && tappedDistrict !== this.explorationState.districtId) {
          return { kind: 'district', districtId: tappedDistrict };
        }
      }
    }

    return null;
  }

  private syncArtisanOutlines(): void {
    if (this.activeWorldScene !== 'artisan-scene' || this.explorationState.level === 'interior') {
      this.artisanSelectedOutline.hide();
      this.artisanHoverOutline.hide();
      return;
    }

    const selectedPlace = getArtisanPlaceById(this.artisanSelection.selectedId);
    if (selectedPlace) {
      this.artisanSelectedOutline.showForPlace(selectedPlace, 'selected');
    } else {
      this.artisanSelectedOutline.hide();
    }

    const hoveredPlace =
      this.artisanSelection.hoveredId &&
      this.artisanSelection.hoveredId !== this.artisanSelection.selectedId
        ? getArtisanPlaceById(this.artisanSelection.hoveredId)
        : null;
    if (hoveredPlace) {
      this.artisanHoverOutline.showForPlace(hoveredPlace, 'hover');
    } else {
      this.artisanHoverOutline.hide();
    }
  }

  private refreshArtisanPlaceProjections(forceEmit = false): void {
    if (this.activeWorldScene !== 'artisan-scene' || this.explorationState.level === 'interior') {
      if (this.projectedArtisanPlaces.length > 0 || forceEmit) {
        this.projectedArtisanPlaces = [];
        this.emitArtisanSelectionSnapshot(forceEmit);
      }
      return;
    }

    const width = this.container.clientWidth || window.innerWidth || 1280;
    const height = this.container.clientHeight || window.innerHeight || 720;
    this.camera.updateMatrixWorld();

    const nextProjected: ProjectedArtisanPlace[] = [];
    for (let i = 0; i < ARTISAN_SELECTABLE_PLACES.length; i++) {
      const place = ARTISAN_SELECTABLE_PLACES[i];
      const hw = place.width * 0.5;
      const hd = place.depth * 0.5;
      const topY = place.wallHeight + place.roofHeight;
      const midY = topY * 0.45;

      // Project center for depth & screen center
      this.projectVec.set(place.x, midY, place.z);
      this.projectVec.project(this.camera);
      const centerZ = this.projectVec.z;
      const centerX = (this.projectVec.x * 0.5 + 0.5) * width;
      const centerY = (-this.projectVec.y * 0.5 + 0.5) * height;

      let minX = centerX;
      let maxX = centerX;
      let minY = centerY;
      let maxY = centerY;
      let anyInFront = centerZ > -1 && centerZ < 1;

      const corners: Array<[number, number, number]> = [
        [place.x - hw, 0.2, place.z - hd],
        [place.x + hw, 0.2, place.z - hd],
        [place.x - hw, 0.2, place.z + hd],
        [place.x + hw, 0.2, place.z + hd],
        [place.x - hw, topY, place.z - hd],
        [place.x + hw, topY, place.z - hd],
        [place.x - hw, topY, place.z + hd],
        [place.x + hw, topY, place.z + hd],
      ];

      for (let c = 0; c < corners.length; c++) {
        const pt = corners[c];
        this.projectVec.set(pt[0], pt[1], pt[2]);
        this.projectVec.project(this.camera);
        if (this.projectVec.z > -1 && this.projectVec.z < 1) {
          anyInFront = true;
          const sx = (this.projectVec.x * 0.5 + 0.5) * width;
          const sy = (-this.projectVec.y * 0.5 + 0.5) * height;
          if (sx < minX) minX = sx;
          if (sx > maxX) maxX = sx;
          if (sy < minY) minY = sy;
          if (sy > maxY) maxY = sy;
        }
      }

      const touchBounds = ensureMinimumTouchBounds(
        minX,
        maxX,
        minY,
        maxY,
        ARTISAN_SELECTION_CONFIG.minTouchTargetPx,
      );

      // Project floating name anchor cleanly above the roof/canopy
      this.projectVec.set(place.x, place.labelY, place.z);
      this.projectVec.project(this.camera);
      const rawLabelX = (this.projectVec.x * 0.5 + 0.5) * width;
      const rawLabelY = (-this.projectVec.y * 0.5 + 0.5) * height;
      const clampedLabel = clampPlaceLabelToViewport(rawLabelX, rawLabelY, width, height);

      const visible =
        anyInFront &&
        touchBounds.maxX >= 0 &&
        touchBounds.minX <= width &&
        touchBounds.maxY >= 0 &&
        touchBounds.minY <= height;

      nextProjected.push({
        id: place.id,
        name: place.name,
        category: place.category,
        screenX: Math.round(centerX),
        screenY: Math.round(centerY),
        labelX: clampedLabel.x,
        labelY: clampedLabel.y,
        hitMinX: Math.round(touchBounds.minX),
        hitMaxX: Math.round(touchBounds.maxX),
        hitMinY: Math.round(touchBounds.minY),
        hitMaxY: Math.round(touchBounds.maxY),
        depth: centerZ,
        visible,
      });
    }

    this.projectedArtisanPlaces = nextProjected;
    if (forceEmit) {
      this.container.dataset.artisanHitZones = JSON.stringify(
        nextProjected.map((p) => ({
          id: p.id,
          cx: p.screenX,
          cy: p.screenY,
          w: p.hitMaxX - p.hitMinX,
          h: p.hitMaxY - p.hitMinY,
          visible: p.visible,
        })),
      );
    }
    this.emitArtisanSelectionSnapshot(forceEmit);
  }

  private emitArtisanSelectionSnapshot(force = false): void {
    const activeLabels: ArtisanPlaceLabelOverlay[] = [];
    if (this.activeWorldScene === 'artisan-scene' && this.explorationState.level !== 'interior') {
      const selectedProj = this.artisanSelection.selectedId
        ? this.projectedArtisanPlaces.find((p) => p.id === this.artisanSelection.selectedId)
        : null;
      if (selectedProj && selectedProj.visible) {
        activeLabels.push({
          id: selectedProj.id,
          name: selectedProj.name,
          category: selectedProj.category,
          x: selectedProj.labelX,
          y: selectedProj.labelY,
          state: 'selected',
        });
      }

      if (
        this.artisanSelection.hoveredId &&
        this.artisanSelection.hoveredId !== this.artisanSelection.selectedId
      ) {
        const hoveredProj = this.projectedArtisanPlaces.find(
          (p) => p.id === this.artisanSelection.hoveredId,
        );
        if (hoveredProj && hoveredProj.visible) {
          activeLabels.push({
            id: hoveredProj.id,
            name: hoveredProj.name,
            category: hoveredProj.category,
            x: hoveredProj.labelX,
            y: hoveredProj.labelY,
            state: 'hovered',
          });
        }
      }
    }

    const key = `${this.artisanSelection.selectedId ?? ''}|${this.artisanSelection.hoveredId ?? ''}|${activeLabels
      .map((l) => `${l.id}:${l.x},${l.y}`)
      .join(';')}`;
    if (!force && key === this.lastArtisanSnapshotKey) return;
    this.lastArtisanSnapshotKey = key;

    this.onArtisanSelectionChange?.({
      hoveredId: this.artisanSelection.hoveredId,
      selectedId: this.artisanSelection.selectedId,
      activeLabels,
    });
  }

  private pickArtisanPlaceAtClientPoint(clientX: number, clientY: number): string | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    // 1. Exact 3D mesh raycast against Quartier des Artisans buildings, boutiques, and work areas
    this.pointerNdc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects([this.artisanGroup], true);
    for (let i = 0; i < hits.length; i++) {
      const hit = hits[i];
      if (!hit.object.visible) continue;
      const elId = this.findElementIdInAncestors(hit.object);
      if (elId && getArtisanPlaceById(elId)) {
        return elId;
      }
    }

    // 2. Guaranteed >= 48x48px screen-space touch/click hitbox around every visible Artisan place
    const localX = clientX - rect.left;
    const localY = clientY - rect.top;
    const projectedHit = pickProjectedArtisanPlace(localX, localY, this.projectedArtisanPlaces);
    return projectedHit ? projectedHit.id : null;
  }

  private handleCanvasTap(clientX: number, clientY: number): void {
    if (this.activeWorldScene === 'artisan-scene' && this.explorationState.level !== 'interior') {
      const placeId = this.pickArtisanPlaceAtClientPoint(clientX, clientY);
      this.selectArtisanPlace(placeId);
      return;
    }

    const picked = this.pickInteractiveAtClientPoint(clientX, clientY);
    if (!picked) return;
    if (picked.kind === 'district') {
      this.selectDistrict(picked.districtId);
    } else {
      this.selectElement(picked.elementId);
    }
  }

  private emitDistrictMarkers(force = false): void {
    if (!this.onDistrictMarkersChange) return;
    if (this.explorationState.level !== 'overview' || this.activeWorldScene !== 'universe') {
      if (force || this.lastMarkerCoords.length > 0) {
        this.lastMarkerCoords = [];
        this.onDistrictMarkersChange([]);
      }
      return;
    }

    const width = this.container.clientWidth || window.innerWidth || 1280;
    const height = this.container.clientHeight || window.innerHeight || 720;
    this.camera.updateMatrixWorld();

    const nextMarkers: DistrictScreenMarker[] = [];
    let changed = force || this.lastMarkerCoords.length !== DISTRICTS.length;

    for (let i = 0; i < DISTRICTS.length; i++) {
      const d = DISTRICTS[i];
      this.projectVec.set(d.markerAnchor[0], d.markerAnchor[1], d.markerAnchor[2]);
      this.projectVec.project(this.camera);

      const rawX = (this.projectVec.x * 0.5 + 0.5) * width;
      const rawY = (-this.projectVec.y * 0.5 + 0.5) * height;
      const inFrustum =
        this.projectVec.z > -1 &&
        this.projectVec.z < 1 &&
        rawX >= -16 &&
        rawX <= width + 16 &&
        rawY >= 64 &&
        rawY <= height - 32;
      const edgePadX = width < 520 ? 64 : 84;
      const x = Math.max(edgePadX, Math.min(width - edgePadX, rawX));
      const y = Math.max(88, Math.min(height - 44, rawY));
      const visible = inFrustum;

      const prev = this.lastMarkerCoords[i];
      if (
        !prev ||
        prev.visible !== visible ||
        Math.abs(prev.x - x) >= 2.0 ||
        Math.abs(prev.y - y) >= 2.0
      ) {
        changed = true;
      }

      nextMarkers.push({
        id: d.id,
        name: d.name,
        shortName: d.shortName,
        x: Math.round(x),
        y: Math.round(y),
        visible,
      });
    }

    if (changed) {
      this.lastMarkerCoords = nextMarkers.map((m) => ({
        x: m.x,
        y: m.y,
        visible: m.visible,
      }));
      this.onDistrictMarkersChange(nextMarkers);
    }
  }

  private updateDistanceLod(): void {
    if (this.explorationState.level === 'interior') return;
    const dist = this.camera.position.distanceTo(this.controls.target);
    const shouldHide = dist > 175;
    if (shouldHide !== this.lodDetailsHidden) {
      this.lodDetailsHidden = shouldHide;
      for (let i = 0; i < this.lodMicroDetails.length; i++) {
        this.lodMicroDetails[i].visible = !shouldHide;
      }
    }
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    if (width <= 0 || height <= 0) return;

    const aspect = width / height;
    this.camera.aspect = aspect;

    if (this.activeWorldScene === 'artisan-scene') {
      const immersive = computeArtisanImmersiveCamera(width, height);
      this.camera.fov = immersive.fov;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(width, height);
      this.renderer.setPixelRatio(
        this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
      );
      if (this.explorationState.level === 'district') {
        this.controls.minDistance = immersive.minDistance;
        this.controls.maxDistance = immersive.maxDistance;
        this.controls.maxPolarAngle = Math.PI / 2 - 0.01;
        this.snapCameraImmediate(immersive.position, immersive.target);
      }
      this.syncCameraAttributes();
      this.refreshArtisanPlaceProjections(true);
      this.renderer.render(this.scene, this.camera);
      this.emitDistrictMarkers(true);
      return;
    }

    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );

    const bounds = getZoomBoundsForLevel(this.explorationState.level, aspect);
    this.controls.minDistance = bounds.minDistance;
    this.controls.maxDistance = bounds.maxDistance;
    this.emitDistrictMarkers(true);
  }

  private applyDayNightCycle(cycleElapsedSeconds: number, flickerElapsedSeconds: number): void {
    const sample = sampleDayNightCycle(cycleElapsedSeconds);

    // Sky & horizon fog (do not override cozy interior backdrop when inside Level 4)
    this.skyColor.setRGB(sample.skyColor.r, sample.skyColor.g, sample.skyColor.b, THREE.SRGBColorSpace);
    this.sceneFog.color.copy(this.skyColor);

    // Directional sun/moon light & adaptive shadows
    this.sunLight.color.setRGB(
      sample.sunColor.r,
      sample.sunColor.g,
      sample.sunColor.b,
      THREE.SRGBColorSpace,
    );
    this.sunLight.intensity = sample.sunIntensity;
    this.sunLight.position.set(
      sample.sunPosition[0],
      sample.sunPosition[1],
      sample.sunPosition[2],
    );
    this.sunLight.shadow.radius = sample.shadowRadius;
    this.sunLight.shadow.intensity = sample.shadowIntensity;

    // Hemisphere & sky bounce fill lights
    this.hemiLight.color.setRGB(
      sample.hemiSkyColor.r,
      sample.hemiSkyColor.g,
      sample.hemiSkyColor.b,
      THREE.SRGBColorSpace,
    );
    this.hemiLight.groundColor.setRGB(
      sample.hemiGroundColor.r,
      sample.hemiGroundColor.g,
      sample.hemiGroundColor.b,
      THREE.SRGBColorSpace,
    );
    this.hemiLight.intensity = sample.hemiIntensity;

    this.bounceLight.color.setRGB(
      sample.bounceColor.r,
      sample.bounceColor.g,
      sample.bounceColor.b,
      THREE.SRGBColorSpace,
    );
    this.bounceLight.intensity = sample.bounceIntensity;

    // Environment reflection, exposure & soft ground contact shadows
    this.scene.environmentIntensity =
      this.explorationState.level === 'interior' ? 0.42 : sample.envIntensity;
    this.renderer.toneMappingExposure =
      this.explorationState.level === 'interior' ? 1.05 : sample.exposure;
    this.materials.contactShadow.opacity = sample.contactShadowOpacity;

    // Lanterns shimmer smoothly between 0.9 and 1.1 intensity over a 3.0-second cycle
    const coreFlicker = sampleLanternFlicker(flickerElapsedSeconds, 0);
    this.materials.lanternGlow.emissiveIntensity =
      this.explorationState.level === 'interior'
        ? 1.55 * coreFlicker
        : sample.lanternEmissive * coreFlicker;
    this.materials.windowWarm.emissiveIntensity =
      this.explorationState.level === 'interior' ? 0.95 : sample.villageWindowEmissive;
    if (this.lanternCityCoreMat) {
      this.lanternCityCoreMat.emissiveIntensity = sample.lanternEmissive * coreFlicker;
    }
    if (this.lanternCityWindowMat) {
      this.lanternCityWindowMat.emissiveIntensity = sample.lanternCityWindowEmissive;
    }
    if (this.lanternCityPoolMat) {
      this.lanternCityPoolMat.opacity = Math.min(1, sample.lanternPoolOpacity * coreFlicker);
    }

    for (let i = 0; i < this.animatedLanternPointLights.length; i++) {
      const entry = this.animatedLanternPointLights[i];
      const flicker = sampleLanternFlicker(flickerElapsedSeconds, i * 0.75);
      entry.light.intensity = entry.baseIntensity * sample.lanternPointMultiplier * flicker;
      entry.light.distance = entry.baseDistance * sample.lanternPointDistanceScale;
    }
    for (let i = 0; i < this.staticLanternPointLights.length; i++) {
      const entry = this.staticLanternPointLights[i];
      const flicker = sampleLanternFlicker(flickerElapsedSeconds, (i + 4) * 0.75);
      entry.light.intensity = entry.baseIntensity * sample.plazaPointMultiplier * flicker;
      entry.light.distance = entry.baseDistance * sample.lanternPointDistanceScale;
    }

    if (sample.phase !== this.lastDayNightPhase) {
      this.lastDayNightPhase = sample.phase;
      this.container.dataset.dayNightPhase = sample.phase;
    }
    if (sample.skyHexString !== this.lastDayNightSkyHex) {
      this.lastDayNightSkyHex = sample.skyHexString;
      this.container.dataset.skyHex = sample.skyHexString;
    }
    this.latestDayNightTime = sample.cycleTime;
    this.latestLanternPower = sample.lanternPower;
  }

  private syncExplorationAttributes(): void {
    this.container.dataset.explorationLevel = this.explorationState.level;
    this.container.dataset.activeDistrict = this.explorationState.districtId ?? '';
    this.container.dataset.activeElement = this.explorationState.elementId ?? '';
    this.container.dataset.interiorActive =
      this.explorationState.level === 'interior' ? 'true' : 'false';
    this.container.dataset.activeWorldScene = this.activeWorldScene;
    this.container.dataset.loadedDistrictCount =
      this.activeWorldScene === 'artisan-scene' ? '1' : '5';
    this.container.dataset.transitionActive = this.sceneTransition ? 'true' : 'false';
    this.container.dataset.transitionDurationMs = String(
      ARTISAN_SCENE_CONFIG.transitionDurationMs,
    );
    this.container.dataset.artisanHoveredPlace = this.artisanSelection.hoveredId ?? '';
    this.container.dataset.artisanSelectedPlace = this.artisanSelection.selectedId ?? '';
    this.container.dataset.artisanOutlineHex = ARTISAN_SELECTION_CONFIG.outlineCssHex;
    this.container.dataset.artisanMinTouchPx = String(ARTISAN_SELECTION_CONFIG.minTouchTargetPx);
  }

  private syncCameraAttributes(): void {
    const p = this.camera.position;
    const t = this.controls.target;
    const dist = p.distanceTo(t);
    const horizDist = Math.hypot(t.x - p.x, t.z - p.z);
    const pitchDownDeg = horizDist > 0.0001 ? (Math.atan2(p.y - t.y, horizDist) * 180) / Math.PI : 0;
    this.container.dataset.cameraPos = `${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)}`;
    this.container.dataset.cameraHeight = p.y.toFixed(2);
    this.container.dataset.cameraPitchDeg = pitchDownDeg.toFixed(2);
    this.container.dataset.cameraFov = String(Math.round(this.camera.fov));
    this.container.dataset.targetPos = `${t.x.toFixed(1)},${t.z.toFixed(1)}`;
    this.container.dataset.cameraDistance = dist.toFixed(1);
    this.container.dataset.dayNightTime = this.latestDayNightTime.toFixed(1);
    this.container.dataset.lanternPower = this.latestLanternPower.toFixed(2);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop(): void {
    if (this.disposed) return;
    this.lastFrameTime = performance.now();
    this.tick();
  }

  private stopLoop(): void {
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.frameId = 0;
  }

  private readonly tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const dt = Math.min((now - this.lastFrameTime) / 1000, 0.1);
    this.lastFrameTime = now;
    const elapsed = (now - this.startTime) / 1000;

    // Smooth cubic ease-out camera glide across exploration levels
    if (this.transitionActive) {
      this.transitionElapsed += dt;
      const rawT = Math.min(1, this.transitionElapsed / Math.max(0.05, this.transitionDuration));
      const eased = 1 - Math.pow(1 - rawT, 3);
      this.camera.position.lerpVectors(this.startCamPos, this.targetCamPos, eased);
      this.controls.target.lerpVectors(this.startLookAt, this.targetLookAt, eased);
      if (rawT >= 1) {
        this.camera.position.copy(this.targetCamPos);
        this.controls.target.copy(this.targetLookAt);
        this.transitionActive = false;
      }
    }

    // Keyboard (ZQSD / WASD / Arrows) + Virtual Joystick camera-relative movement at 10 u/s
    if (this.explorationState.level !== 'interior') {
      let moveRight = this.joystickX;
      let moveForward = this.joystickY;
      if (this.pressedDirections.has('right')) moveRight += 1;
      if (this.pressedDirections.has('left')) moveRight -= 1;
      if (this.pressedDirections.has('forward')) moveForward += 1;
      if (this.pressedDirections.has('backward')) moveForward -= 1;

      if (Math.abs(moveRight) > 0.001 || Math.abs(moveForward) > 0.001) {
        this.moveCamTuple[0] = this.camera.position.x;
        this.moveCamTuple[1] = this.camera.position.y;
        this.moveCamTuple[2] = this.camera.position.z;
        this.moveTargetTuple[0] = this.controls.target.x;
        this.moveTargetTuple[1] = this.controls.target.y;
        this.moveTargetTuple[2] = this.controls.target.z;

        const { dx, dz } = computeCameraRelativeMoveDelta(
          moveRight,
          moveForward,
          this.moveCamTuple,
          this.moveTargetTuple,
          dt,
          PLAYER_CONTROLS_CONFIG.moveSpeed,
        );
        if (dx !== 0 || dz !== 0) {
          const prevX = this.controls.target.x;
          const prevZ = this.controls.target.z;
          const clamped =
            this.activeWorldScene === 'artisan-scene'
              ? clampTargetToArtisanSoloScene(prevX + dx, prevZ + dz)
              : clampTargetToWorld(prevX + dx, prevZ + dz);
          const appliedDx = clamped.x - prevX;
          const appliedDz = clamped.z - prevZ;
          this.controls.target.x += appliedDx;
          this.controls.target.z += appliedDz;
          this.camera.position.x += appliedDx;
          this.camera.position.z += appliedDz;
        }
      }
    }

    this.controls.update();

    if (this.sceneTransition) {
      this.stepArtisanSceneTransition(now);
    }

    if (this.explorationState.level === 'interior' && this.activeInterior) {
      this.activeInterior.update(elapsed);
    } else if (this.activeWorldScene === 'artisan-scene') {
      // Only update the standalone Quartier des Artisans scene (zero work on hidden districts)
      this.updateArtisan(elapsed);
      this.artisanSelectedOutline.update(elapsed);
      this.artisanHoverOutline.update(elapsed);
      this.selectionHighlight.update(elapsed);
    } else {
      this.updateDistanceLod();
      this.updateFountain(elapsed);
      this.updateProps(elapsed);
      this.updateArtisan(elapsed);
      this.updateGarden(elapsed);
      this.updateAdventure(elapsed);
      this.updateLanterns(elapsed);
      this.updateAmbient(elapsed);
      this.selectionHighlight.update(elapsed);
    }

    this.applyDayNightCycle(elapsed + this.cycleOffsetSeconds, elapsed);
    this.renderer.render(this.scene, this.camera);

    if (this.explorationState.level === 'overview') {
      this.emitDistrictMarkers(false);
    } else if (this.activeWorldScene === 'artisan-scene') {
      this.refreshArtisanPlaceProjections(false);
    }

    // Lightweight FPS & camera attributes (~4Hz max)
    this.fpsFrameCount++;
    if (now - this.fpsWindowStart >= 500) {
      const fps = Math.round((this.fpsFrameCount * 1000) / (now - this.fpsWindowStart));
      this.container.dataset.fps = String(fps);
      this.fpsFrameCount = 0;
      this.fpsWindowStart = now;
    }
    if (now - this.lastAttrSync >= 250) {
      this.syncCameraAttributes();
      this.lastAttrSync = now;
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stopLoop();

    window.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('blur', this.onWindowBlurBound);
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.onPointerDownBound);
    canvas.removeEventListener('pointermove', this.onPointerMoveBound);
    canvas.removeEventListener('pointerup', this.onPointerUpBound);
    canvas.removeEventListener('pointercancel', this.onPointerCancelBound);
    canvas.removeEventListener('pointerleave', this.onPointerLeaveBound);
    canvas.removeEventListener('webglcontextlost', this.onContextLostBound);
    canvas.removeEventListener('webglcontextrestored', this.onContextRestoredBound);

    this.clearTransitionTimer();
    this.teardownActiveInterior();
    this.selectionHighlight.dispose();
    this.artisanSelectedOutline.dispose();
    this.artisanHoverOutline.dispose();
    this.controls.dispose();
    for (const geo of this.disposables) {
      geo.dispose();
    }
    for (const mat of this.extraMaterials) {
      mat.dispose();
    }
    for (const tex of this.extraTextures) {
      tex.dispose();
    }
    this.disposeMaterials();
    this.disposeTextures();
    this.envTexture.dispose();
    this.renderer.dispose();

    if (canvas.parentNode === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
