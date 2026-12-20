import * as THREE from 'three';
import {
  ORGANIC_DISTRICT_LIST,
  ORGANIC_ROADS,
  sampleOrganicRoad,
  type OrganicRoadSpec,
} from '../organicWorldLayout';
import { PALETTE } from '../palette';
import type { MaterialLibrary } from '../materials';

export interface OrganicRoadsBuildResult {
  group: THREE.Group;
  disposables: THREE.BufferGeometry[];
  extraMaterials: THREE.Material[];
}

/**
 * Builds a smooth, continuous ribbon BufferGeometry following a sampled 2D road curve.
 */
function createRoadRibbonGeometry(
  points: ReadonlyArray<{ x: number; z: number; dirX: number; dirZ: number }>,
  halfWidth: number,
  yTop: number,
  uScale: number,
): THREE.BufferGeometry {
  const count = points.length;
  const positions = new Float32Array(count * 2 * 3);
  const normals = new Float32Array(count * 2 * 3);
  const uvs = new Float32Array(count * 2 * 2);
  const indices: number[] = [];

  let accDist = 0;
  for (let i = 0; i < count; i++) {
    const pt = points[i];
    if (i > 0) {
      accDist += Math.hypot(pt.x - points[i - 1].x, pt.z - points[i - 1].z);
    }
    // Perpendicular right vector on XZ plane
    const nx = -pt.dirZ;
    const nz = pt.dirX;

    const lx = pt.x - nx * halfWidth;
    const lz = pt.z - nz * halfWidth;
    const rx = pt.x + nx * halfWidth;
    const rz = pt.z + nz * halfWidth;

    const vBase = i * 2;
    positions[vBase * 3] = lx;
    positions[vBase * 3 + 1] = yTop;
    positions[vBase * 3 + 2] = lz;

    positions[(vBase + 1) * 3] = rx;
    positions[(vBase + 1) * 3 + 1] = yTop;
    positions[(vBase + 1) * 3 + 2] = rz;

    normals[vBase * 3 + 1] = 1;
    normals[(vBase + 1) * 3 + 1] = 1;

    const vCoord = accDist / uScale;
    uvs[vBase * 2] = 0;
    uvs[vBase * 2 + 1] = vCoord;
    uvs[(vBase + 1) * 2] = 1;
    uvs[(vBase + 1) * 2 + 1] = vCoord;

    if (i < count - 1) {
      const a = vBase;
      const b = vBase + 1;
      const c = vBase + 2;
      const d = vBase + 3;
      // Counter-clockwise when viewed from +Y so FrontSide faces upward
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Builds a low beveled curb ribbon running continuously along one side of a curved road.
 */
function createCurbRibbonGeometry(
  points: ReadonlyArray<{ x: number; z: number; dirX: number; dirZ: number }>,
  sideOffset: number,
  curbWidth: number,
  yTop: number,
): THREE.BufferGeometry {
  const count = points.length;
  const halfC = curbWidth * 0.5;
  const positions = new Float32Array(count * 2 * 3);
  const normals = new Float32Array(count * 2 * 3);
  const indices: number[] = [];

  for (let i = 0; i < count; i++) {
    const pt = points[i];
    const nx = -pt.dirZ;
    const nz = pt.dirX;
    const inner = sideOffset - halfC;
    const outer = sideOffset + halfC;

    const vBase = i * 2;
    positions[vBase * 3] = pt.x + nx * inner;
    positions[vBase * 3 + 1] = yTop;
    positions[vBase * 3 + 2] = pt.z + nz * inner;

    positions[(vBase + 1) * 3] = pt.x + nx * outer;
    positions[(vBase + 1) * 3 + 1] = yTop;
    positions[(vBase + 1) * 3 + 2] = pt.z + nz * outer;

    normals[vBase * 3 + 1] = 1;
    normals[(vBase + 1) * 3 + 1] = 1;

    if (i < count - 1) {
      const a = vBase;
      const b = vBase + 1;
      const c = vBase + 2;
      const d = vBase + 3;
      // Counter-clockwise when viewed from +Y so FrontSide faces upward
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  return geo;
}

function isInsideAnyDistrict(x: number, z: number, margin: number): boolean {
  for (const d of ORGANIC_DISTRICT_LIST) {
    const b = d.worldBounds;
    if (
      x >= b.minX - margin &&
      x <= b.maxX + margin &&
      z >= b.minZ - margin &&
      z <= b.maxZ + margin
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Builds the continuous, non-circular open-world landscape, smooth curving roads connecting
 * Place Centrale seamlessly to every district, crossroads signposts, roadside lanterns,
 * and stylized valley hills & woodland groves.
 */
export function buildOrganicWorldRoadsAndTerrain(
  materials: MaterialLibrary,
): OrganicRoadsBuildResult {
  const group = new THREE.Group();
  group.name = 'OrganicContinuousWorldTerrain';

  const disposables: THREE.BufferGeometry[] = [];
  const extraMaterials: THREE.Material[] = [];

  // -------------------------------------------------------------------------
  // 1. Vast Non-Circular Continuous Valley Meadow (replaces old circular disc!)
  // -------------------------------------------------------------------------
  const valleyGeo = new THREE.PlaneGeometry(4600, 4600);
  valleyGeo.rotateX(-Math.PI / 2);
  disposables.push(valleyGeo);

  const valleyMat = new THREE.MeshStandardMaterial({
    color: PALETTE.grass,
    roughness: 0.94,
    metalness: 0.0,
  });
  extraMaterials.push(valleyMat);

  const valleyMesh = new THREE.Mesh(valleyGeo, valleyMat);
  valleyMesh.name = 'ContinuousValleyGround';
  valleyMesh.position.y = -0.055;
  valleyMesh.receiveShadow = true;
  group.add(valleyMesh);

  // Asymmetric soft rolling distant hills framing the outer valley horizon (well outside all 5 2.5x districts!)
  const hillGeo = new THREE.SphereGeometry(1, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5);
  disposables.push(hillGeo);

  const hillSoftMat = new THREE.MeshStandardMaterial({
    color: 0x679d54,
    roughness: 0.96,
    metalness: 0.0,
  });
  const hillDeepMat = new THREE.MeshStandardMaterial({
    color: 0x5d8f4b,
    roughness: 0.97,
    metalness: 0.0,
  });
  extraMaterials.push(hillSoftMat, hillDeepMat);

  const distantHills: ReadonlyArray<[number, number, number, number, number, boolean]> = [
    // Irregular valley ridges placed strictly outside [-500..330] x [-560..340]
    [-560, -520, 170, 42, 130, false],
    [-210, -720, 210, 52, 140, true],
    [180, -640, 185, 38, 135, false],
    [495, -340, 195, 46, 145, true],
    [535, 30, 180, 40, 132, false],
    [455, 390, 200, 44, 150, true],
    [130, 515, 190, 38, 135, false],
    [-235, 480, 205, 45, 145, true],
    [-685, 290, 190, 48, 140, false],
    [-705, -140, 195, 42, 145, true],
  ];

  for (let i = 0; i < distantHills.length; i++) {
    const [hx, hz, rx, ry, rz, deep] = distantHills[i];
    const hill = new THREE.Mesh(hillGeo, deep ? hillDeepMat : hillSoftMat);
    hill.position.set(hx, -0.5, hz);
    hill.scale.set(rx, ry, rz);
    hill.rotation.y = i * 0.72;
    hill.receiveShadow = true;
    group.add(hill);
  }

  // -------------------------------------------------------------------------
  // 2. Smooth Continuous Roads Linking Place Centrale to All Districts
  // -------------------------------------------------------------------------
  const forestTrailMat = new THREE.MeshStandardMaterial({
    color: 0xc2ab84,
    roughness: 0.92,
    metalness: 0.0,
  });
  const gardenRoadMat = new THREE.MeshStandardMaterial({
    color: PALETTE.stoneLight,
    roughness: 0.86,
    metalness: 0.0,
  });
  extraMaterials.push(forestTrailMat, gardenRoadMat);

  const getRoadMaterial = (road: OrganicRoadSpec): THREE.Material => {
    if (road.surface === 'forest-trail') return forestTrailMat;
    if (road.surface === 'garden-stone') return gardenRoadMat;
    return materials.pathCobbleNS;
  };

  const sampledByRoad = new Map<string, ReturnType<typeof sampleOrganicRoad>>();

  for (let rIdx = 0; rIdx < ORGANIC_ROADS.length; rIdx++) {
    const road = ORGANIC_ROADS[rIdx];
    const sampled = sampleOrganicRoad(road, 10);
    sampledByRoad.set(road.id, sampled);

    // Slight per-road elevation step (0.056..0.064) sits flush with district paths with zero Z-fighting
    const yRoad = 0.056 + (rIdx % 3) * 0.004;
    const ribbonGeo = createRoadRibbonGeometry(sampled, road.width * 0.5, yRoad, 24.0);
    disposables.push(ribbonGeo);

    const ribbonMesh = new THREE.Mesh(ribbonGeo, getRoadMaterial(road));
    ribbonMesh.name = road.id;
    ribbonMesh.receiveShadow = true;
    group.add(ribbonMesh);

    // Subtle stone curbs along paved roads, mossy earthen verges along forest trail
    const curbMat = road.surface === 'forest-trail' ? materials.foliageDeep : materials.stoneBeige;
    const curbW = road.surface === 'forest-trail' ? 0.62 : 0.42;
    for (const side of [-1, 1]) {
      const curbGeo = createCurbRibbonGeometry(
        sampled,
        side * (road.width * 0.5 + curbW * 0.45),
        curbW,
        yRoad + 0.022,
      );
      disposables.push(curbGeo);
      const curbMesh = new THREE.Mesh(curbGeo, curbMat);
      curbMesh.receiveShadow = true;
      group.add(curbMesh);
    }
  }

  // -------------------------------------------------------------------------
  // 3. Shared Roadside Landmarks: Wooden Signposts, Roadside Lanterns & Groves
  // -------------------------------------------------------------------------
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const unitCyl = new THREE.CylinderGeometry(1, 1, 1, 8);
  const canopyGeo = new THREE.IcosahedronGeometry(1, 1);
  const rockGeo = new THREE.DodecahedronGeometry(0.9, 1);
  disposables.push(unitBox, unitCyl, canopyGeo, rockGeo);

  // Wooden carved wayfinding signposts at the 4 main Place Centrale 2.5x perimeter departures
  const signSpots: ReadonlyArray<{ x: number; z: number; rotY: number }> = [
    { x: 105.0, z: 4.5, rotY: 0.4 },
    { x: -105.5, z: -5.2, rotY: -0.5 },
    { x: 5.2, z: 105.5, rotY: 0.7 },
    { x: -5.8, z: -105.8, rotY: -0.35 },
    { x: 118.0, z: 175.0, rotY: 0.9 },
  ];

  for (let i = 0; i < signSpots.length; i++) {
    const sp = signSpots[i];
    const postGroup = new THREE.Group();
    postGroup.position.set(sp.x, 0, sp.z);
    postGroup.rotation.y = sp.rotY;

    const pole = new THREE.Mesh(unitCyl, materials.woodTimber);
    pole.scale.set(0.16, 3.1, 0.16);
    pole.position.y = 1.55;
    pole.castShadow = true;
    postGroup.add(pole);

    const arrow1 = new THREE.Mesh(unitBox, materials.woodWarm);
    arrow1.scale.set(1.55, 0.34, 0.12);
    arrow1.position.set(0.55, 2.7, 0);
    arrow1.castShadow = true;
    postGroup.add(arrow1);

    const arrow2 = new THREE.Mesh(unitBox, materials.woodWarm);
    arrow2.scale.set(1.35, 0.32, 0.12);
    arrow2.position.set(-0.42, 2.25, 0.08);
    arrow2.rotation.y = 0.55;
    arrow2.castShadow = true;
    postGroup.add(arrow2);

    group.add(postGroup);
  }

  // Warm roadside wooden lanterns guiding travelers along Avenue des Lanternes
  const lanternRoad = sampledByRoad.get('road-lanterns');
  if (lanternRoad && lanternRoad.length > 10) {
    const indices = [
      Math.floor(lanternRoad.length * 0.25),
      Math.floor(lanternRoad.length * 0.5),
      Math.floor(lanternRoad.length * 0.75),
    ];
    for (let k = 0; k < indices.length; k++) {
      const pt = lanternRoad[indices[k]];
      const side = k % 2 === 0 ? 1 : -1;
      const nx = -pt.dirZ;
      const nz = pt.dirX;
      const lx = pt.x + nx * side * 4.5;
      const lz = pt.z + nz * side * 4.5;
      if (isInsideAnyDistrict(lx, lz, 2.5)) continue;

      const lPost = new THREE.Group();
      lPost.position.set(lx, 0, lz);

      const pole = new THREE.Mesh(unitCyl, materials.woodTimber);
      pole.scale.set(0.18, 4.6, 0.18);
      pole.position.y = 2.3;
      pole.castShadow = true;
      lPost.add(pole);

      const arm = new THREE.Mesh(unitBox, materials.woodDark);
      arm.scale.set(0.14, 0.14, 1.0);
      arm.position.set(0, 4.45, -side * 0.35);
      lPost.add(arm);

      const glow = new THREE.Mesh(unitBox, materials.lanternGlow);
      glow.scale.set(0.42, 0.56, 0.42);
      glow.position.set(0, 4.02, -side * 0.65);
      lPost.add(glow);

      const cap = new THREE.Mesh(unitBox, materials.ironDark);
      cap.scale.set(0.54, 0.14, 0.54);
      cap.position.set(0, 4.35, -side * 0.65);
      lPost.add(cap);

      group.add(lPost);
    }
  }

  // Organic countryside groves (stylized rounded trees) framing the new 2.5x curving valley roads
  const groveTrees: ReadonlyArray<[number, number, number]> = [
    // Along Route des Artisans & Chemin des Vergers
    [122.0, -48.0, 1.35],
    [136.0, 18.0, 1.4],
    [110.0, 74.0, 1.25],
    [142.0, 88.0, 1.45],
    [138.0, 148.0, 1.32],
    [108.0, 134.0, 1.22],
    // Along Promenade du Jardin
    [-16.0, 144.0, 1.38],
    [28.0, 174.0, 1.28],
    [54.0, 128.0, 1.24],
    [-46.0, 166.0, 1.44],
    // Along Avenue des Lanternes
    [-132.0, -24.0, 1.38],
    [-158.0, 10.0, 1.26],
    [-118.0, 56.0, 1.34],
    [-138.0, 108.0, 1.44],
    // Along Sentier des Terres d'Aventure
    [26.0, -148.0, 1.48],
    [-48.0, -138.0, 1.42],
    [14.0, -206.0, 1.52],
    [-118.0, -172.0, 1.46],
    [-58.0, -222.0, 1.38],
    [-154.0, -214.0, 1.5],
    // Scenic outer meadows breaking any straight edge silhouette
    [204.0, 68.0, 1.5],
    [232.0, 126.0, 1.42],
    [-186.0, -108.0, 1.54],
    [92.0, -182.0, 1.46],
  ];

  for (let i = 0; i < groveTrees.length; i++) {
    const [tx, tz, sc] = groveTrees[i];
    if (isInsideAnyDistrict(tx, tz, 4.5)) continue;

    const tree = new THREE.Group();
    tree.position.set(tx, 0, tz);

    const trunkH = 3.6 * sc;
    const trunk = new THREE.Mesh(unitCyl, materials.woodTimber);
    trunk.scale.set(0.42 * sc, trunkH, 0.42 * sc);
    trunk.position.y = trunkH * 0.5;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    tree.add(trunk);

    const matMain = i % 3 === 0 ? materials.foliageLight : materials.foliagePrimary;
    const crownMain = new THREE.Mesh(canopyGeo, matMain);
    crownMain.scale.set(2.55 * sc, 2.25 * sc, 2.55 * sc);
    crownMain.position.set(0, trunkH + 1.55 * sc, 0);
    crownMain.castShadow = true;
    crownMain.receiveShadow = true;
    tree.add(crownMain);

    const crownSide = new THREE.Mesh(canopyGeo, materials.foliageDeep);
    crownSide.scale.set(1.75 * sc, 1.55 * sc, 1.75 * sc);
    crownSide.position.set(1.15 * sc * (i % 2 === 0 ? 1 : -1), trunkH + 0.85 * sc, 0.65 * sc);
    crownSide.castShadow = true;
    tree.add(crownSide);

    group.add(tree);
  }

  // Subtle countryside stone clusters near curves
  const rockClusters: ReadonlyArray<[number, number, number]> = [
    [136.0, -12.0, 1.35],
    [62.0, 174.0, 1.25],
    [-132.0, 38.0, 1.42],
    [-52.0, -192.0, 1.55],
    [110.0, 44.0, 1.2],
  ];
  for (let i = 0; i < rockClusters.length; i++) {
    const [rx, rz, sc] = rockClusters[i];
    if (isInsideAnyDistrict(rx, rz, 3.0)) continue;
    const rock = new THREE.Mesh(rockGeo, i % 2 === 0 ? materials.stoneDark : materials.stoneBeige);
    rock.position.set(rx, 0.42 * sc, rz);
    rock.scale.set(1.25 * sc, 0.68 * sc, 1.05 * sc);
    rock.rotation.set(0.1 * i, i * 1.2, 0.05 * i);
    rock.castShadow = true;
    rock.receiveShadow = true;
    group.add(rock);
  }

  return { group, disposables, extraMaterials };
}
