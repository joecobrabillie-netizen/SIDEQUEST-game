import * as THREE from 'three';
import {
  AMBIENT_CONFIG,
  CLOUD_SPECS,
  sampleCloudX,
  sampleFlowerSway,
  sampleTreeLeafSway,
  sampleWaterFlow,
} from '../ambientConfig';
import { WORLD_CONFIG } from '../layout';
import { GARDEN_PONDS } from '../gardenLayout';
import { ADVENTURE_CONFIG } from '../adventureLayout';
import { LANTERN_FOUNTAINS } from '../lanternLayout';
import type { MaterialLibrary } from '../materials';

export interface AmbientAnimationStats {
  animatedTrees: number;
  animatedFlowers: number;
  cloudCount: number;
  waterFlowSurfaces: number;
}

export interface AmbientAnimationsResult {
  group: THREE.Group;
  disposables: THREE.BufferGeometry[];
  extraMaterials: THREE.Material[];
  extraTextures: THREE.Texture[];
  stats: AmbientAnimationStats;
  update: (elapsed: number) => void;
}

interface AnimatedTreeEntry {
  crownPivot: THREE.Group;
  phase: number;
  speed: number;
}

interface AnimatedFlowerEntry {
  mesh: THREE.Object3D;
  baseRotX: number;
  baseRotZ: number;
  phase: number;
  speed: number;
}

/**
 * Creates a lightweight tileable flowing-water sheen CanvasTexture (128x128)
 * used across fountains, ponds, and the adventure stream with zero heavy particles.
 */
function createWaterFlowTexture(repeatX: number, repeatY: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);

  // Soft stylized flowing ripple ribbons in pale cream-aqua (#DDF4FA)
  const strokes = [
    { y: 20, amp: 4, width: 3.5, alpha: 0.42 },
    { y: 52, amp: 5, width: 4.0, alpha: 0.36 },
    { y: 84, amp: 3.5, width: 3.0, alpha: 0.44 },
    { y: 112, amp: 4.5, width: 3.5, alpha: 0.34 },
  ];

  ctx.lineCap = 'round';
  for (const s of strokes) {
    ctx.strokeStyle = `rgba(232, 248, 252, ${s.alpha})`;
    ctx.lineWidth = s.width;
    ctx.beginPath();
    for (let x = 0; x <= 128; x += 8) {
      const y = s.y + Math.sin((x / 128) * Math.PI * 2) * s.amp;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Soft dashed sparkle highlights offset along the same current lane
    ctx.strokeStyle = `rgba(255, 255, 255, ${s.alpha * 0.72})`;
    ctx.lineWidth = s.width * 0.5;
    ctx.beginPath();
    ctx.moveTo(18, s.y - 6);
    ctx.lineTo(44, s.y - 4);
    ctx.moveTo(78, s.y + 5);
    ctx.lineTo(106, s.y + 3);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Adds discrete, optimized environmental animations across existing SIDEQUEST zones
 * without moving or modifying any buildings, paths, or props:
 * - Up to 10 existing tree crowns swaying gently by <= 2°
 * - Lightweight flowing water overlays across fountains, garden ponds, and the stream
 * - Up to 20 existing flowers undulating softly by <= 1°
 * - 5 stylized clouds (20–30u wide) drifting slowly across the sky using 1 shared geometry & material
 */
export function buildAmbientAnimations(
  districtGroups: {
    nature: THREE.Group;
    props: THREE.Group;
    artisan: THREE.Group;
    garden: THREE.Group;
    adventure: THREE.Group;
    lanterns: THREE.Group;
  },
  materials: MaterialLibrary,
): AmbientAnimationsResult {
  const group = new THREE.Group();
  group.name = 'AmbientAnimations';

  const disposables: THREE.BufferGeometry[] = [];
  const extraMaterials: THREE.Material[] = [];
  const extraTextures: THREE.Texture[] = [];

  // ---------------------------------------------------------------------------
  // 1. Subtle Tree Foliage Sway (strictly max 10 trees, <= 2° oscillation, leaves only)
  // ---------------------------------------------------------------------------
  const foliageMats = new Set<THREE.Material>([
    materials.foliagePrimary,
    materials.foliageLight,
    materials.foliageDeep,
  ]);

  const animatedTrees: AnimatedTreeEntry[] = [];

  const attachLeafSwayFromZone = (
    zoneGroup: THREE.Group,
    matcher: (name: string) => boolean,
    maxFromZone: number,
  ) => {
    let added = 0;
    for (const child of zoneGroup.children) {
      if (animatedTrees.length >= AMBIENT_CONFIG.maxAnimatedTrees || added >= maxFromZone) {
        break;
      }
      if (!(child instanceof THREE.Group) || !matcher(child.name)) continue;

      const foliageMeshes: THREE.Mesh[] = [];
      for (const sub of child.children) {
        if (
          sub instanceof THREE.Mesh &&
          !Array.isArray(sub.material) &&
          foliageMats.has(sub.material)
        ) {
          foliageMeshes.push(sub);
        }
      }
      if (foliageMeshes.length === 0) continue;

      // Pivot at the bottom of the canopy crown so the trunk stays 100% stationary
      let minY = Infinity;
      for (const fm of foliageMeshes) {
        if (fm.position.y < minY) minY = fm.position.y;
      }
      const pivotY = Math.max(0.8, minY - 0.6);

      const crownPivot = new THREE.Group();
      crownPivot.name = `${child.name}-foliage-pivot`;
      crownPivot.position.set(0, pivotY, 0);
      child.add(crownPivot);

      for (const fm of foliageMeshes) {
        fm.position.y -= pivotY;
        crownPivot.add(fm);
      }

      const idx = animatedTrees.length;
      animatedTrees.push({
        crownPivot,
        phase: idx * 0.95,
        speed: 1.05 + (idx % 4) * 0.14,
      });
      added++;
    }
  };

  // Pick 2 representative trees per district = 10 trees total (strictly <= 10)
  attachLeafSwayFromZone(districtGroups.nature, (n) => /^tree-/.test(n), 2);
  attachLeafSwayFromZone(districtGroups.artisan, (n) => /tree/i.test(n), 2);
  attachLeafSwayFromZone(districtGroups.garden, (n) => /tree/i.test(n), 2);
  attachLeafSwayFromZone(districtGroups.adventure, (n) => /tree/i.test(n), 2);
  attachLeafSwayFromZone(districtGroups.lanterns, (n) => /tree/i.test(n), 2);

  // ---------------------------------------------------------------------------
  // 2. Subtle Flower Undulation (strictly max 20 flowers, <= 1° oscillation)
  // ---------------------------------------------------------------------------
  const flowerBaseMats = new Set<THREE.Material>([
    materials.flowerRose,
    materials.flowerCream,
  ]);
  const isFlowerMaterial = (mat: THREE.Material): boolean => {
    if (flowerBaseMats.has(mat)) return true;
    // Also detect lavender/accent flower MeshStandardMaterials created in district builders
    if (
      mat instanceof THREE.MeshStandardMaterial &&
      !mat.map &&
      mat.roughness >= 0.6 &&
      mat.roughness <= 0.75 &&
      mat.metalness === 0
    ) {
      const hex = mat.color.getHex();
      return hex === 0xb8a6d9 || hex === 0xe8a0b4 || hex === 0xf2e4c9;
    }
    return false;
  };

  const animatedFlowers: AnimatedFlowerEntry[] = [];

  const attachFlowersFromZone = (
    zoneGroup: THREE.Group,
    containerMatcher: (name: string) => boolean,
    maxFromZone: number,
  ) => {
    let added = 0;
    for (const child of zoneGroup.children) {
      if (animatedFlowers.length >= AMBIENT_CONFIG.maxAnimatedFlowers || added >= maxFromZone) {
        break;
      }
      if (!containerMatcher(child.name)) continue;

      let pickedInContainer = 0;
      child.traverse((node) => {
        if (
          animatedFlowers.length >= AMBIENT_CONFIG.maxAnimatedFlowers ||
          added >= maxFromZone ||
          pickedInContainer >= 2
        ) {
          return;
        }
        if (
          node instanceof THREE.Mesh &&
          !Array.isArray(node.material) &&
          isFlowerMaterial(node.material)
        ) {
          const idx = animatedFlowers.length;
          animatedFlowers.push({
            mesh: node,
            baseRotX: node.rotation.x,
            baseRotZ: node.rotation.z,
            phase: idx * 0.72,
            speed: 1.5 + (idx % 5) * 0.16,
          });
          added++;
          pickedInContainer++;
        }
      });
    }
  };

  // Pick up to 20 flowers evenly across the floral zones (never buildings or paths)
  attachFlowersFromZone(districtGroups.props, (n) => /^pot-/i.test(n), 6);
  attachFlowersFromZone(districtGroups.garden, (n) => /(pot|flower|bush)/i.test(n), 6);
  attachFlowersFromZone(districtGroups.adventure, (n) => /(flower|wildflower|bush)/i.test(n), 4);
  attachFlowersFromZone(districtGroups.lanterns, (n) => /^lantern-pot-/i.test(n), 4);

  // ---------------------------------------------------------------------------
  // 3. Lightweight Flowing Water Sheen (Fountains, Garden Ponds, Adventure Stream)
  //    Shared geometries & UV-scrolling materials — zero heavy particles
  // ---------------------------------------------------------------------------
  const unitPlaneGeo = new THREE.PlaneGeometry(1, 1);
  unitPlaneGeo.rotateX(-Math.PI / 2);
  const unitDiscGeo = new THREE.CircleGeometry(1, 24);
  unitDiscGeo.rotateX(-Math.PI / 2);
  disposables.push(unitPlaneGeo, unitDiscGeo);

  const streamFlowTex = createWaterFlowTexture(14, 1.5);
  const pondFlowTex = createWaterFlowTexture(2.6, 1.8);
  const fountainFlowTex = createWaterFlowTexture(2.0, 2.0);
  extraTextures.push(streamFlowTex, pondFlowTex, fountainFlowTex);

  const streamFlowMat = new THREE.MeshBasicMaterial({
    map: streamFlowTex,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const pondFlowMat = new THREE.MeshBasicMaterial({
    map: pondFlowTex,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });
  const fountainFlowMat = new THREE.MeshBasicMaterial({
    map: fountainFlowTex,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  extraMaterials.push(streamFlowMat, pondFlowMat, fountainFlowMat);

  const waterFlowGroup = new THREE.Group();
  waterFlowGroup.name = 'FlowingWaterOverlays';
  let waterFlowSurfaces = 0;

  // 3a. Adventure Lands 8-unit-wide stream continuous current (parented inside adventure group)
  const streamOverlay = new THREE.Mesh(unitPlaneGeo, streamFlowMat);
  streamOverlay.position.set(0, 0.198, ADVENTURE_CONFIG.streamCenterZ);
  streamOverlay.scale.set(ADVENTURE_CONFIG.width, 1, ADVENTURE_CONFIG.streamWidth - 0.35);
  districtGroups.adventure.add(streamOverlay);
  waterFlowSurfaces++;

  // 3b. Garden des Rencontres 2 ponds (12x8) gentle drifting sheen (parented inside garden group)
  for (const pond of GARDEN_PONDS) {
    const pOverlay = new THREE.Mesh(unitPlaneGeo, pondFlowMat);
    pOverlay.position.set(pond.x, 0.358, pond.z);
    pOverlay.scale.set(pond.width - 1.45, 1, pond.depth - 1.45);
    districtGroups.garden.add(pOverlay);
    waterFlowSurfaces++;
  }

  // 3c. Central Fountain swirling lower & upper water surfaces
  const swirlingDiscs: Array<{ mesh: THREE.Mesh; speedSign: number }> = [];

  const centralLowerFlow = new THREE.Mesh(unitDiscGeo, fountainFlowMat);
  centralLowerFlow.position.set(0, 0.928, 0);
  centralLowerFlow.scale.setScalar(WORLD_CONFIG.fountainRadius - 0.62);
  waterFlowGroup.add(centralLowerFlow);
  swirlingDiscs.push({ mesh: centralLowerFlow, speedSign: 1 });
  waterFlowSurfaces++;

  const centralUpperFlow = new THREE.Mesh(unitDiscGeo, fountainFlowMat);
  centralUpperFlow.position.set(0, 2.028, 0);
  centralUpperFlow.scale.setScalar(0.98);
  waterFlowGroup.add(centralUpperFlow);
  swirlingDiscs.push({ mesh: centralUpperFlow, speedSign: -1.35 });
  waterFlowSurfaces++;

  // 3d. Cité des Lanternes 2 decorative 8u fountains swirling lower & upper surfaces (parented inside lanterns group)
  for (let i = 0; i < LANTERN_FOUNTAINS.length; i++) {
    const f = LANTERN_FOUNTAINS[i];
    const sign = i % 2 === 0 ? 1 : -1;

    const lower = new THREE.Mesh(unitDiscGeo, fountainFlowMat);
    lower.position.set(f.x, 1.048, f.z);
    lower.scale.setScalar(f.radius - 0.72);
    districtGroups.lanterns.add(lower);
    swirlingDiscs.push({ mesh: lower, speedSign: sign * 0.9 });
    waterFlowSurfaces++;

    const upper = new THREE.Mesh(unitDiscGeo, fountainFlowMat);
    upper.position.set(f.x, 3.028, f.z);
    upper.scale.setScalar(1.38);
    districtGroups.lanterns.add(upper);
    swirlingDiscs.push({ mesh: upper, speedSign: -sign * 1.25 });
    waterFlowSurfaces++;
  }

  group.add(waterFlowGroup);

  // ---------------------------------------------------------------------------
  // 4. Five Stylized Clouds (20–30u wide) drifting slowly overhead
  //    Single shared IcosahedronGeometry & single shared MeshStandardMaterial
  // ---------------------------------------------------------------------------
  const cloudPuffGeo = new THREE.IcosahedronGeometry(1.0, 2);
  disposables.push(cloudPuffGeo);

  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xfffaf2,
    roughness: 0.96,
    metalness: 0.0,
    transparent: true,
    opacity: 0.9,
  });
  extraMaterials.push(cloudMat);

  // Normalized puff layout spanning x in [-0.5, +0.5] so scaling by spec.width yields exact 20..30u width
  const puffTemplates: ReadonlyArray<{
    x: number;
    y: number;
    z: number;
    rx: number;
    ry: number;
    rz: number;
  }> = [
    { x: -0.34, y: -0.06, z: 0.04, rx: 0.16, ry: 0.34, rz: 0.34 },
    { x: -0.17, y: 0.12, z: -0.06, rx: 0.21, ry: 0.46, rz: 0.42 },
    { x: 0.02, y: 0.18, z: 0.05, rx: 0.23, ry: 0.5, rz: 0.46 },
    { x: 0.2, y: 0.08, z: -0.04, rx: 0.19, ry: 0.42, rz: 0.4 },
    { x: 0.36, y: -0.08, z: 0.03, rx: 0.14, ry: 0.3, rz: 0.32 },
  ];

  const cloudEntries: Array<{ group: THREE.Group; spec: (typeof CLOUD_SPECS)[number] }> = [];
  const cloudsRoot = new THREE.Group();
  cloudsRoot.name = 'SkyClouds';

  for (const spec of CLOUD_SPECS) {
    const cGroup = new THREE.Group();
    cGroup.name = spec.id;
    cGroup.position.set(spec.initialX, spec.y, spec.z);

    for (let p = 0; p < puffTemplates.length; p++) {
      const tpl = puffTemplates[p];
      const puff = new THREE.Mesh(cloudPuffGeo, cloudMat);
      const jitter = ((spec.seed + p * 37) % 11) / 11 - 0.5;
      puff.position.set(
        tpl.x * spec.width,
        tpl.y * spec.height + jitter * 0.25,
        tpl.z * spec.depth,
      );
      puff.scale.set(
        tpl.rx * spec.width,
        tpl.ry * spec.height,
        tpl.rz * spec.depth,
      );
      puff.castShadow = false;
      puff.receiveShadow = false;
      cGroup.add(puff);
    }

    cloudsRoot.add(cGroup);
    cloudEntries.push({ group: cGroup, spec });
  }

  group.add(cloudsRoot);

  // ---------------------------------------------------------------------------
  // Lightweight Per-Frame Update (zero allocations)
  // ---------------------------------------------------------------------------
  const update = (elapsed: number) => {
    // 1. Tree leaves gentle <= 2° sway
    for (let i = 0; i < animatedTrees.length; i++) {
      const entry = animatedTrees[i];
      const sway = sampleTreeLeafSway(elapsed, entry.phase, entry.speed);
      entry.crownPivot.rotation.x = sway.rotX;
      entry.crownPivot.rotation.z = sway.rotZ;
    }

    // 2. Flowers subtle <= 1° undulation
    for (let i = 0; i < animatedFlowers.length; i++) {
      const f = animatedFlowers[i];
      const sway = sampleFlowerSway(elapsed, f.phase, f.speed);
      f.mesh.rotation.x = f.baseRotX + sway.rotX;
      f.mesh.rotation.z = f.baseRotZ + sway.rotZ;
    }

    // 3. Flowing water UV scrolling & fountain swirl
    const flow = sampleWaterFlow(elapsed);
    streamFlowTex.offset.x = -flow.streamOffsetU;
    pondFlowTex.offset.x = flow.pondOffsetU;
    pondFlowTex.offset.y = flow.pondOffsetV;
    fountainFlowTex.offset.y = -flow.pondOffsetU * 1.4;
    for (let i = 0; i < swirlingDiscs.length; i++) {
      swirlingDiscs[i].mesh.rotation.y = flow.fountainSwirlRad * swirlingDiscs[i].speedSign;
    }

    // 4. Slow sky cloud drift above the world
    for (let i = 0; i < cloudEntries.length; i++) {
      const c = cloudEntries[i];
      c.group.position.x = sampleCloudX(c.spec, elapsed);
      c.group.position.y = c.spec.y + Math.sin(elapsed * 0.25 + i * 1.3) * 0.28;
    }
  };

  update(0);

  return {
    group,
    disposables,
    extraMaterials,
    extraTextures,
    stats: {
      animatedTrees: animatedTrees.length,
      animatedFlowers: animatedFlowers.length,
      cloudCount: cloudEntries.length,
      waterFlowSurfaces,
    },
    update,
  };
}
