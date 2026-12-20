import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { PALETTE } from './palette';
import { BUILDINGS, validateSceneLayout } from './layout';
import { createTextureBundle } from './textures';
import { createMaterialLibrary, type MaterialLibrary } from './materials';
import { DAY_NIGHT_CONFIG, sampleDayNightCycle } from './dayNightCycle';
import { sampleLanternFlicker } from './ambientConfig';
import {
  PLAYER_CONTROLS_CONFIG,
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
  LANTERN_BUILDINGS,
  LANTERN_POSTS,
  LANTERN_FOUNTAINS,
  validateLanternDistrict,
} from './lanternLayout';
import {
  INITIAL_PLACE_CENTRALE_VIEW,
  ORGANIC_DISTRICT_PLACEMENTS,
  ORGANIC_ROADS,
  clampTargetToContinuousWorld,
  getCurrentAreaName,
  validateOrganicWorldLayout,
} from './organicWorldLayout';
import { buildPlaceCentraleLandmarks } from './builders/clockTowerBuilder';
import { buildOrganicWorldRoadsAndTerrain } from './builders/organicRoadsBuilder';
import {
  DISTRICT_EXPANSION_FACTOR,
  DISTRICT_EXPANSION_PLANS,
  validateAllDistrictExpansions,
} from './districtExpansionLayout';
import { buildDistrictExpansion } from './builders/districtExpansionBuilder';
import {
  sampleZoneAtmosphere,
  validateNaturalTransitionsLayout,
} from './naturalTransitionsLayout';
import { buildNaturalTransitions } from './builders/naturalTransitionsBuilder';

export interface SidequestSceneCallbacks {
  onContextLost?: () => void;
  onContextRestored?: () => void;
  onCurrentAreaChange?: (areaName: string) => void;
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

export class SidequestScene {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly worldRoot: THREE.Group;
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
  private readonly updatePlaceLandmarks: (elapsed: number) => void;
  private readonly updateArtisan: (elapsed: number) => void;
  private readonly updateGarden: (elapsed: number) => void;
  private readonly updateAdventure: (elapsed: number) => void;
  private readonly updateLanterns: (elapsed: number) => void;
  private readonly updateAmbient: (elapsed: number) => void;
  private readonly updateNaturalTransitions: (elapsed: number) => void;

  private readonly onCurrentAreaChange?: (areaName: string) => void;
  private currentAreaName = 'Place Centrale';
  private activeBiome = '';

  // Reusable scratch tuples for camera-relative movement (zero per-frame GC allocations)
  private readonly moveCamTuple: [number, number, number] = [0, 0, 0];
  private readonly moveTargetTuple: [number, number, number] = [0, 0, 0];

  private readonly pressedDirections = new Set<MoveDirectionKey>();
  private joystickX = 0;
  private joystickY = 0;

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
  private readonly onContextLostBound: (e: Event) => void;
  private readonly onContextRestoredBound: () => void;

  constructor(container: HTMLElement, callbacks: SidequestSceneCallbacks = {}) {
    this.container = container;
    this.onCurrentAreaChange = callbacks.onCurrentAreaChange;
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

    // 2. Scene, Sky Background & Soft Continuous Horizon Fog
    this.scene = new THREE.Scene();
    this.skyColor = new THREE.Color(PALETTE.sky);
    this.scene.background = this.skyColor;
    this.sceneFog = new THREE.Fog(PALETTE.sky, 480, 1480);
    this.scene.fog = this.sceneFog;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    this.scene.environmentIntensity = 0.34;
    pmrem.dispose();

    // 3. Perspective Camera anchored at Place Centrale (never a circular map overview)
    const isPortrait = aspect < 0.85;
    const initialFov = isPortrait
      ? INITIAL_PLACE_CENTRALE_VIEW.fovMobilePortrait
      : INITIAL_PLACE_CENTRALE_VIEW.fovDesktop;
    this.camera = new THREE.PerspectiveCamera(initialFov, aspect, 0.5, 3200);
    const camScale = isPortrait ? 1.28 : 1.0;
    this.camera.position.set(
      INITIAL_PLACE_CENTRALE_VIEW.position[0] * camScale,
      INITIAL_PLACE_CENTRALE_VIEW.position[1] * camScale,
      INITIAL_PLACE_CENTRALE_VIEW.position[2] * camScale,
    );

    // 4. OrbitControls: continuous exploration on PC (drag + wheel) & Touch (drag + pinch)
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(...INITIAL_PLACE_CENTRALE_VIEW.target);
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      const fx = Number(sp.get('focusX'));
      const fz = Number(sp.get('focusZ'));
      if (sp.has('focusX') && sp.has('focusZ') && Number.isFinite(fx) && Number.isFinite(fz)) {
        const clamped = clampTargetToContinuousWorld(fx, fz);
        const dx = clamped.x - this.controls.target.x;
        const dz = clamped.z - this.controls.target.z;
        this.controls.target.set(clamped.x, INITIAL_PLACE_CENTRALE_VIEW.target[1], clamped.z);
        this.camera.position.x += dx;
        this.camera.position.z += dz;
      }
    }
    this.controls.enableRotate = true;
    this.controls.enableZoom = true;
    this.controls.enablePan = true;
    this.controls.screenSpacePanning = false;
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.065;
    this.controls.rotateSpeed = 0.78;
    this.controls.zoomSpeed = 0.95;
    this.controls.minPolarAngle = 0.22;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.08;
    this.controls.minDistance = INITIAL_PLACE_CENTRALE_VIEW.minDistance;
    this.controls.maxDistance = INITIAL_PLACE_CENTRALE_VIEW.maxDistance;
    this.controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_ROTATE,
    };
    this.controls.update();

    // 5. Stylized Outdoor Daylight Rig (driven by 120s Day/Night Cycle)
    this.hemiLight = new THREE.HemisphereLight(PALETTE.sky, PALETTE.grass, 1.0);
    this.hemiLight.position.set(0, 60, 0);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(PALETTE.cream, 1.95);
    this.sunLight.position.set(58, 62, 34);
    this.sunLight.target.position.set(0, 0, 0);
    this.scene.add(this.sunLight.target);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 360;
    this.sunLight.shadow.camera.left = -120;
    this.sunLight.shadow.camera.right = 120;
    this.sunLight.shadow.camera.top = 120;
    this.sunLight.shadow.camera.bottom = -120;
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

    // 7. Assemble Continuous Non-Circular World keeping all existing districts & buildings intact
    this.worldRoot = new THREE.Group();
    this.worldRoot.name = 'SidequestContinuousWorld';
    this.scene.add(this.worldRoot);

    const organicWorld = buildOrganicWorldRoadsAndTerrain(materials);
    const terrain = buildTerrainAndPlaza(materials);
    const fountain = buildFountain(materials);
    const buildings = buildMedievalBuildings(materials);
    const props = buildPlazaProps(materials);
    const nature = buildNature(materials);
    const placeLandmarks = buildPlaceCentraleLandmarks(materials);
    const artisan = buildArtisanDistrict(materials);
    const garden = buildGardenDistrict(materials);
    const adventure = buildAdventureDistrict(materials);
    const lanterns = buildLanternDistrict(materials, this.isSoftwareGl);

    // Build 2.5x spatial & architectural expansions around every preserved district core
    const placeExpansion = buildDistrictExpansion(
      DISTRICT_EXPANSION_PLANS['place-centrale'],
      materials,
      this.isSoftwareGl,
    );
    const artisanExpansion = buildDistrictExpansion(
      DISTRICT_EXPANSION_PLANS.artisan,
      materials,
      this.isSoftwareGl,
    );
    const gardenExpansion = buildDistrictExpansion(
      DISTRICT_EXPANSION_PLANS.garden,
      materials,
      this.isSoftwareGl,
    );
    const adventureExpansion = buildDistrictExpansion(
      DISTRICT_EXPANSION_PLANS.adventure,
      materials,
      this.isSoftwareGl,
    );
    const lanternsExpansion = buildDistrictExpansion(
      DISTRICT_EXPANSION_PLANS.lanterns,
      materials,
      this.isSoftwareGl,
    );

    // Attach each outer district's expansion in its own local frame so coordinates match 1:1
    artisan.group.add(artisanExpansion.group);
    garden.group.add(gardenExpansion.group);
    adventure.group.add(adventureExpansion.group);
    lanterns.group.add(lanternsExpansion.group);

    // Position the 4 existing outer districts into their organic, non-circular valley locations
    artisan.group.position.set(
      ORGANIC_DISTRICT_PLACEMENTS.artisan.offsetX,
      0,
      ORGANIC_DISTRICT_PLACEMENTS.artisan.offsetZ,
    );
    garden.group.position.set(
      ORGANIC_DISTRICT_PLACEMENTS.garden.offsetX,
      0,
      ORGANIC_DISTRICT_PLACEMENTS.garden.offsetZ,
    );
    adventure.group.position.set(
      ORGANIC_DISTRICT_PLACEMENTS.adventure.offsetX,
      0,
      ORGANIC_DISTRICT_PLACEMENTS.adventure.offsetZ,
    );
    lanterns.group.position.set(
      ORGANIC_DISTRICT_PLACEMENTS.lanterns.offsetX,
      0,
      ORGANIC_DISTRICT_PLACEMENTS.lanterns.offsetZ,
    );

    this.worldRoot.add(organicWorld.group);
    this.worldRoot.add(placeExpansion.group);
    this.worldRoot.add(terrain.group);
    this.worldRoot.add(fountain.group);
    this.worldRoot.add(buildings.group);
    this.worldRoot.add(props.group);
    this.worldRoot.add(nature.group);
    this.worldRoot.add(placeLandmarks.group);
    this.worldRoot.add(artisan.group);
    this.worldRoot.add(garden.group);
    this.worldRoot.add(adventure.group);
    this.worldRoot.add(lanterns.group);

    // Lightweight distance-based LOD for micro instanced grass blades when zoomed high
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

    const naturalTransitions = buildNaturalTransitions(materials, this.isSoftwareGl);
    this.worldRoot.add(naturalTransitions.group);

    const allExpansions = [
      placeExpansion,
      artisanExpansion,
      gardenExpansion,
      adventureExpansion,
      lanternsExpansion,
    ];
    this.disposables.push(
      ...organicWorld.disposables,
      ...terrain.disposables,
      ...fountain.disposables,
      ...buildings.disposables,
      ...props.disposables,
      ...nature.disposables,
      ...placeLandmarks.disposables,
      ...artisan.disposables,
      ...garden.disposables,
      ...adventure.disposables,
      ...lanterns.disposables,
      ...ambient.disposables,
      ...naturalTransitions.disposables,
      ...allExpansions.flatMap((e) => e.disposables),
    );
    this.extraMaterials.push(
      ...organicWorld.extraMaterials,
      ...artisan.extraMaterials,
      ...garden.extraMaterials,
      ...adventure.extraMaterials,
      ...lanterns.extraMaterials,
      ...ambient.extraMaterials,
      ...naturalTransitions.extraMaterials,
      ...allExpansions.flatMap((e) => e.extraMaterials),
    );
    this.extraTextures.push(
      ...lanterns.extraTextures,
      ...ambient.extraTextures,
      ...naturalTransitions.extraTextures,
    );

    this.updateFountain = fountain.update;
    this.updateProps = props.update;
    this.updatePlaceLandmarks = placeLandmarks.update;
    this.updateArtisan = artisan.update;
    this.updateGarden = garden.update;
    this.updateAdventure = adventure.update;
    this.updateLanterns = lanterns.update;
    this.updateAmbient = ambient.update;
    this.updateNaturalTransitions = naturalTransitions.update;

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

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind resize, keyboard movement & WebGL context listeners (zero district click-to-teleport!)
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
      const dir = mapKeyToMoveDirection(event.key);
      if (!dir) return;
      if (event.key.startsWith('Arrow')) {
        event.preventDefault();
      }
      this.pressedDirections.add(dir);
    };
    this.onKeyUpBound = (event: KeyboardEvent) => {
      const dir = mapKeyToMoveDirection(event.key);
      if (dir) {
        this.pressedDirections.delete(dir);
      }
    };
    this.onWindowBlurBound = () => {
      this.pressedDirections.clear();
      this.joystickX = 0;
      this.joystickY = 0;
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
    canvas.addEventListener('webglcontextlost', this.onContextLostBound);
    canvas.addEventListener('webglcontextrestored', this.onContextRestoredBound);

    // Non-visible verification attributes on container
    const overlapCount = validateSceneLayout().length;
    const artisanOverlapCount = validateArtisanDistrict().length;
    const gardenOverlapCount = validateGardenDistrict().length;
    const adventureOverlapCount = validateAdventureDistrict().length;
    const lanternOverlapCount = validateLanternDistrict().length;
    const organicOverlapCount = validateOrganicWorldLayout().length;
    const expansionOverlapCount = validateAllDistrictExpansions().length;
    const totalSecondaryBuildings = allExpansions.reduce(
      (acc, e) => acc + e.stats.secondaryBuildings,
      0,
    );
    const totalExpansionBridges = allExpansions.reduce((acc, e) => acc + e.stats.bridges, 0);
    const totalExpansionTerraces = allExpansions.reduce(
      (acc, e) => acc + e.stats.terracesAndStairs,
      0,
    );

    this.container.dataset.sceneReady = 'true';
    this.container.dataset.worldMode = 'continuous-organic';
    this.container.dataset.hasCircularMap = 'false';
    this.container.dataset.districtExpansionScale = String(DISTRICT_EXPANSION_FACTOR);
    this.container.dataset.expansionOverlapCount = String(expansionOverlapCount);
    this.container.dataset.secondaryBuildingCount = String(totalSecondaryBuildings);
    this.container.dataset.expansionBridgeCount = String(totalExpansionBridges);
    this.container.dataset.expansionTerraceCount = String(totalExpansionTerraces);
    this.container.dataset.clockTowerPresent = 'true';
    this.container.dataset.tavernPresent = 'true';
    this.container.dataset.roadCount = String(ORGANIC_ROADS.length);
    this.container.dataset.loadedDistrictCount = '5';
    this.container.dataset.buildingCount = String(BUILDINGS.length);
    this.container.dataset.overlapCount = String(overlapCount);
    this.container.dataset.organicOverlapCount = String(organicOverlapCount);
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
    const transitionOverlapCount = validateNaturalTransitionsLayout().length;
    this.container.dataset.transitionOverlapCount = String(transitionOverlapCount);
    this.container.dataset.transitionBridges = String(naturalTransitions.stats.bridges);
    this.container.dataset.transitionStairs = String(naturalTransitions.stats.cliffStairs);
    this.container.dataset.transitionCrossroads = String(naturalTransitions.stats.crossroads);
    this.container.dataset.transitionCulDeSacs = String(naturalTransitions.stats.culDeSacs);
    this.container.dataset.transitionShortcuts = String(naturalTransitions.stats.shortcuts);
    this.container.dataset.transitionForestTrees = String(naturalTransitions.stats.forestTrees);
    this.container.dataset.transitionSnowTrees = String(naturalTransitions.stats.snowTrees);
    this.container.dataset.rendererMode = this.isSoftwareGl ? 'software' : 'gpu';

    this.syncAreaAndCameraAttributes();
    this.startLoop();
  }

  public setJoystickInput(x: number, y: number): void {
    this.joystickX = Number.isFinite(x) ? Math.max(-1, Math.min(1, x)) : 0;
    this.joystickY = Number.isFinite(y) ? Math.max(-1, Math.min(1, y)) : 0;
  }

  private updateDistanceLod(): void {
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
    this.camera.fov =
      aspect < 0.85
        ? INITIAL_PLACE_CENTRALE_VIEW.fovMobilePortrait
        : INITIAL_PLACE_CENTRALE_VIEW.fovDesktop;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
  }

  private applyDayNightCycle(cycleElapsedSeconds: number, flickerElapsedSeconds: number): void {
    const sample = sampleDayNightCycle(cycleElapsedSeconds);

    // Progressive natural biome atmosphere blended seamlessly over the 120s Day/Night cycle
    const tx = this.controls.target.x;
    const tz = this.controls.target.z;
    const biome = sampleZoneAtmosphere(tx, tz);
    const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

    this.skyColor.setRGB(
      clamp01(sample.skyColor.r * biome.skyTint.r),
      clamp01(sample.skyColor.g * biome.skyTint.g),
      clamp01(sample.skyColor.b * biome.skyTint.b),
      THREE.SRGBColorSpace,
    );
    this.sceneFog.color.copy(this.skyColor);
    this.sceneFog.near = 480 * biome.fogNearMultiplier;
    this.sceneFog.far = 1480 * (0.94 + 0.06 * biome.fogNearMultiplier);

    // Keep shadow frustum centered around the player's current continuous world target
    this.sunLight.target.position.set(tx, 0, tz);
    this.sunLight.color.setRGB(
      clamp01(sample.sunColor.r * biome.sunTint.r),
      clamp01(sample.sunColor.g * biome.sunTint.g),
      clamp01(sample.sunColor.b * biome.sunTint.b),
      THREE.SRGBColorSpace,
    );
    this.sunLight.intensity = sample.sunIntensity * biome.sunMultiplier;
    this.sunLight.position.set(
      tx + sample.sunPosition[0],
      sample.sunPosition[1],
      tz + sample.sunPosition[2],
    );
    this.sunLight.shadow.radius = sample.shadowRadius;
    this.sunLight.shadow.intensity = sample.shadowIntensity;

    this.hemiLight.color.setRGB(
      clamp01(sample.hemiSkyColor.r * biome.skyTint.r),
      clamp01(sample.hemiSkyColor.g * biome.skyTint.g),
      clamp01(sample.hemiSkyColor.b * biome.skyTint.b),
      THREE.SRGBColorSpace,
    );
    this.hemiLight.groundColor.setRGB(
      clamp01(sample.hemiGroundColor.r * biome.hemiGroundTint.r),
      clamp01(sample.hemiGroundColor.g * biome.hemiGroundTint.g),
      clamp01(sample.hemiGroundColor.b * biome.hemiGroundTint.b),
      THREE.SRGBColorSpace,
    );
    this.hemiLight.intensity = sample.hemiIntensity;

    this.bounceLight.color.setRGB(
      clamp01(sample.bounceColor.r * biome.skyTint.r),
      clamp01(sample.bounceColor.g * biome.skyTint.g),
      clamp01(sample.bounceColor.b * biome.skyTint.b),
      THREE.SRGBColorSpace,
    );
    this.bounceLight.intensity = sample.bounceIntensity;

    this.scene.environmentIntensity = sample.envIntensity;
    this.renderer.toneMappingExposure = sample.exposure;
    this.materials.contactShadow.opacity = sample.contactShadowOpacity;

    const coreFlicker = sampleLanternFlicker(flickerElapsedSeconds, 0);
    this.materials.lanternGlow.emissiveIntensity =
      sample.lanternEmissive * coreFlicker * biome.lanternBoost;
    this.materials.windowWarm.emissiveIntensity = sample.villageWindowEmissive;
    if (this.lanternCityCoreMat) {
      this.lanternCityCoreMat.emissiveIntensity =
        sample.lanternEmissive * coreFlicker * biome.lanternBoost;
    }
    if (this.lanternCityWindowMat) {
      this.lanternCityWindowMat.emissiveIntensity = sample.lanternCityWindowEmissive;
    }
    if (this.lanternCityPoolMat) {
      this.lanternCityPoolMat.opacity = Math.min(1, sample.lanternPoolOpacity * coreFlicker);
    }

    if (biome.dominantBiome !== this.activeBiome) {
      this.activeBiome = biome.dominantBiome;
      this.container.dataset.activeBiome = biome.dominantBiome;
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

  private syncAreaAndCameraAttributes(): void {
    const p = this.camera.position;
    const t = this.controls.target;
    const dist = p.distanceTo(t);
    const nextArea = getCurrentAreaName(t.x, t.z);
    if (nextArea !== this.currentAreaName) {
      this.currentAreaName = nextArea;
      this.onCurrentAreaChange?.(nextArea);
    }

    this.container.dataset.currentArea = this.currentAreaName;
    this.container.dataset.cameraPos = `${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)}`;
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

    // Continuous free movement across Place Centrale, roads, and all 5 districts at 10 u/s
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
        const clamped = clampTargetToContinuousWorld(prevX + dx, prevZ + dz);
        const appliedDx = clamped.x - prevX;
        const appliedDz = clamped.z - prevZ;
        this.controls.target.x += appliedDx;
        this.controls.target.z += appliedDz;
        this.camera.position.x += appliedDx;
        this.camera.position.z += appliedDz;
      }
    }

    // Also clamp manual pan target cleanly within continuous world bounds
    const clampedTarget = clampTargetToContinuousWorld(
      this.controls.target.x,
      this.controls.target.z,
    );
    if (
      clampedTarget.x !== this.controls.target.x ||
      clampedTarget.z !== this.controls.target.z
    ) {
      const fixX = clampedTarget.x - this.controls.target.x;
      const fixZ = clampedTarget.z - this.controls.target.z;
      this.controls.target.x = clampedTarget.x;
      this.controls.target.z = clampedTarget.z;
      this.camera.position.x += fixX;
      this.camera.position.z += fixZ;
    }

    this.controls.update();

    this.updateDistanceLod();
    this.updateFountain(elapsed);
    this.updateProps(elapsed);
    this.updatePlaceLandmarks(elapsed);
    this.updateArtisan(elapsed);
    this.updateGarden(elapsed);
    this.updateAdventure(elapsed);
    this.updateLanterns(elapsed);
    this.updateAmbient(elapsed);
    this.updateNaturalTransitions(elapsed);

    this.applyDayNightCycle(elapsed + this.cycleOffsetSeconds, elapsed);
    this.renderer.render(this.scene, this.camera);

    // Lightweight FPS & camera attributes (~4Hz max)
    this.fpsFrameCount++;
    if (now - this.fpsWindowStart >= 500) {
      const fps = Math.round((this.fpsFrameCount * 1000) / (now - this.fpsWindowStart));
      this.container.dataset.fps = String(fps);
      this.fpsFrameCount = 0;
      this.fpsWindowStart = now;
    }
    if (now - this.lastAttrSync >= 250) {
      this.syncAreaAndCameraAttributes();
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
    canvas.removeEventListener('webglcontextlost', this.onContextLostBound);
    canvas.removeEventListener('webglcontextrestored', this.onContextRestoredBound);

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
