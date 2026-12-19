import * as THREE from 'three';
import {
  TREES,
  BUSHES,
  BUILDINGS,
  WORLD_CONFIG,
  getFootprintRect,
  circleOverlapsRect,
  type TreeSpec,
  type BushSpec,
} from '../layout';
import type { MaterialLibrary } from '../materials';

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface NatureBuildResult {
  group: THREE.Group;
  disposables: THREE.BufferGeometry[];
}

/**
 * Builds the 8 rounded stylized trees (#6FA85B), 14 rounded bushes,
 * and instanced meadow grass tufts with generous open space between elements.
 */
export function buildNature(materials: MaterialLibrary): NatureBuildResult {
  const group = new THREE.Group();
  group.name = 'NatureFoliage';
  const disposables: THREE.BufferGeometry[] = [];

  // Shared tapered flared tree trunk via LatheGeometry (bottom-center pivot y = 0)
  const trunkProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.76, 0.0),
    new THREE.Vector2(0.56, 0.45),
    new THREE.Vector2(0.46, 1.35),
    new THREE.Vector2(0.38, 2.55),
    new THREE.Vector2(0.28, 3.55),
    new THREE.Vector2(0.0, 3.65),
  ];
  const trunkGeo = new THREE.LatheGeometry(trunkProfile, 12);
  const branchGeo = new THREE.CylinderGeometry(0.14, 0.24, 1.75, 8);
  const canopyGeo = new THREE.IcosahedronGeometry(1.0, 2);
  const blossomGeo = new THREE.SphereGeometry(0.14, 6, 6);
  const contactPlane = new THREE.PlaneGeometry(1, 1);

  // Stylized grass tuft blade (crossed tapered triangle pair merged into 1 small geometry)
  const grassGeo = createGrassTuftGeometry();

  disposables.push(trunkGeo, branchGeo, canopyGeo, blossomGeo, contactPlane, grassGeo);

  // ---------------------------------------------------------------------------
  // 1. Eight Rounded Stylized Trees (#6FA85B)
  // ---------------------------------------------------------------------------
  const buildTree = (spec: TreeSpec): THREE.Group => {
    const rand = seededRand(spec.seed * 97);
    const tGroup = new THREE.Group();
    tGroup.name = spec.id;
    tGroup.position.set(spec.x, 0, spec.z);
    tGroup.rotation.y = rand() * Math.PI * 2;
    tGroup.scale.setScalar(spec.scale);

    // Ground contact shadow
    const shadow = new THREE.Mesh(contactPlane, materials.contactShadow);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.018;
    shadow.scale.set(6.4, 6.4, 1);
    tGroup.add(shadow);

    // Flared wooden trunk (#7A5236)
    const trunk = new THREE.Mesh(trunkGeo, materials.woodTimber);
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    tGroup.add(trunk);

    // 3 angled secondary branches
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + rand() * 0.45;
      const br = new THREE.Mesh(branchGeo, materials.woodTimber);
      br.position.set(Math.cos(a) * 0.45, 2.75 + i * 0.18, Math.sin(a) * 0.45);
      br.rotation.z = -Math.cos(a) * 0.58;
      br.rotation.x = Math.sin(a) * 0.58;
      br.castShadow = true;
      tGroup.add(br);
    }

    // 6 overlapping soft rounded organic canopy lobes around #6FA85B
    const lobes: Array<{
      x: number;
      y: number;
      z: number;
      rx: number;
      ry: number;
      rz: number;
      mat: THREE.MeshStandardMaterial;
    }> = [
      { x: 0.0, y: 5.05, z: 0.0, rx: 2.35, ry: 1.92, rz: 2.25, mat: materials.foliagePrimary },
      { x: 0.0, y: 6.15, z: 0.15, rx: 1.62, ry: 1.38, rz: 1.55, mat: materials.foliageLight },
      { x: 1.45, y: 4.45, z: 0.55, rx: 1.52, ry: 1.28, rz: 1.45, mat: materials.foliagePrimary },
      { x: -1.42, y: 4.5, z: -0.45, rx: 1.55, ry: 1.3, rz: 1.48, mat: materials.foliageDeep },
      { x: -0.45, y: 4.35, z: 1.45, rx: 1.42, ry: 1.22, rz: 1.38, mat: materials.foliageLight },
      { x: 0.65, y: 4.25, z: -1.35, rx: 1.48, ry: 1.2, rz: 1.42, mat: materials.foliageDeep },
    ];

    for (const l of lobes) {
      const lobe = new THREE.Mesh(canopyGeo, l.mat);
      const jitter = 0.94 + rand() * 0.12;
      lobe.position.set(
        l.x + (rand() - 0.5) * 0.2,
        l.y + (rand() - 0.5) * 0.15,
        l.z + (rand() - 0.5) * 0.2,
      );
      lobe.scale.set(l.rx * jitter, l.ry * jitter, l.rz * jitter);
      lobe.rotation.set(rand() * 0.5, rand() * Math.PI, rand() * 0.5);
      lobe.castShadow = true;
      lobe.receiveShadow = true;
      tGroup.add(lobe);
    }

    return tGroup;
  };

  for (const tree of TREES) {
    group.add(buildTree(tree));
  }

  // ---------------------------------------------------------------------------
  // 2. Rounded Meadow Bushes
  // ---------------------------------------------------------------------------
  const buildBush = (spec: BushSpec): THREE.Group => {
    const rand = seededRand(spec.seed * 131);
    const bGroup = new THREE.Group();
    bGroup.name = spec.id;
    bGroup.position.set(spec.x, 0, spec.z);
    bGroup.rotation.y = rand() * Math.PI * 2;
    bGroup.scale.setScalar(spec.scale);

    const shadow = new THREE.Mesh(contactPlane, materials.contactShadow);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.016;
    shadow.scale.set(2.9, 2.7, 1);
    bGroup.add(shadow);

    const cluster = [
      { x: 0, y: 0.62, z: 0, rx: 0.96, ry: 0.78, rz: 0.92, mat: materials.foliagePrimary },
      { x: 0.68, y: 0.48, z: 0.22, rx: 0.68, ry: 0.56, rz: 0.64, mat: materials.foliageLight },
      { x: -0.62, y: 0.46, z: -0.25, rx: 0.66, ry: 0.54, rz: 0.62, mat: materials.foliageDeep },
      { x: 0.12, y: 0.52, z: -0.58, rx: 0.58, ry: 0.48, rz: 0.58, mat: materials.foliagePrimary },
    ];
    for (const c of cluster) {
      const m = new THREE.Mesh(canopyGeo, c.mat);
      m.position.set(c.x, c.y, c.z);
      m.scale.set(c.rx, c.ry, c.rz);
      m.castShadow = true;
      m.receiveShadow = true;
      bGroup.add(m);
    }

    // Occasional delicate rose or cream buds on half the bushes
    if (spec.seed % 2 === 1) {
      const mat = spec.seed % 3 === 0 ? materials.flowerCream : materials.flowerRose;
      for (let i = 0; i < 4; i++) {
        const a = rand() * Math.PI * 2;
        const bud = new THREE.Mesh(blossomGeo, mat);
        bud.position.set(Math.cos(a) * 0.68, 0.72 + rand() * 0.35, Math.sin(a) * 0.68);
        bGroup.add(bud);
      }
    }

    return bGroup;
  };

  for (const bush of BUSHES) {
    group.add(buildBush(bush));
  }

  // ---------------------------------------------------------------------------
  // 3. Instanced Stylized Grass Tufts (cleanly avoiding plaza, paths & buildings)
  // ---------------------------------------------------------------------------
  const plazaRect = {
    id: 'plaza',
    minX: -WORLD_CONFIG.plazaHalf - 0.8,
    maxX: WORLD_CONFIG.plazaHalf + 0.8,
    minZ: -WORLD_CONFIG.plazaHalf - 0.8,
    maxZ: WORLD_CONFIG.plazaHalf + 0.8,
  };
  const buildingRects = BUILDINGS.map((b) =>
    getFootprintRect(b.id, b.x, b.z, b.width, b.depth, b.rotationY, 1.1),
  );

  const grassRand = seededRand(7741);
  const grassSpots: Array<{ x: number; z: number; rot: number; sx: number; sy: number; col: number }> = [];
  const grassTones = [0x7eb668, 0x89c073, 0x72ab5d, 0x8ec477];

  let attempts = 0;
  while (grassSpots.length < 220 && attempts < 1400) {
    attempts++;
    const x = (grassRand() - 0.5) * (WORLD_CONFIG.terrainSize - 4);
    const z = (grassRand() - 0.5) * (WORLD_CONFIG.terrainSize - 4);

    // Skip central plaza & 4-unit stone avenues
    if (circleOverlapsRect(x, z, 0.6, plazaRect)) continue;
    if (Math.abs(x) < WORLD_CONFIG.pathHalfWidth + 1.0) continue;
    if (Math.abs(z) < WORLD_CONFIG.pathHalfWidth + 1.0) continue;

    // Skip buildings
    let blocked = false;
    for (const br of buildingRects) {
      if (circleOverlapsRect(x, z, 0.6, br)) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;

    grassSpots.push({
      x,
      z,
      rot: grassRand() * Math.PI * 2,
      sx: 0.72 + grassRand() * 0.48,
      sy: 0.5 + grassRand() * 0.42,
      col: grassTones[Math.floor(grassRand() * grassTones.length)],
    });
  }

  const grassInst = new THREE.InstancedMesh(grassGeo, materials.grassBlade, grassSpots.length);
  grassInst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const colorObj = new THREE.Color();
  grassSpots.forEach((g, idx) => {
    dummy.position.set(g.x, 0.0, g.z);
    dummy.rotation.set(0, g.rot, 0);
    dummy.scale.set(g.sx, g.sy, g.sx);
    dummy.updateMatrix();
    grassInst.setMatrixAt(idx, dummy.matrix);
    colorObj.setHex(g.col);
    grassInst.setColorAt(idx, colorObj);
  });
  grassInst.instanceMatrix.needsUpdate = true;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  grassInst.computeBoundingSphere();
  group.add(grassInst);

  return { group, disposables };
}

/**
 * Creates a lightweight 4-blade fanned stylized grass tuft geometry pivoted at y = 0.
 */
function createGrassTuftGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const angles = [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5];

  for (let i = 0; i < angles.length; i++) {
    const a = angles[i] + (i % 2) * 0.25;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const halfW = 0.16;
    const h = 0.48 + (i % 2) * 0.1;
    const lean = 0.24;

    const ax = -sin * halfW;
    const az = cos * halfW;
    const bx = sin * halfW;
    const bz = -cos * halfW;
    const cx = cos * lean;
    const cz = sin * lean;

    positions.push(ax, 0, az, bx, 0, bz, cx, h, cz);
    // Point normals mostly upward so grass matches sunlit meadow tone smoothly
    normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return geo;
}
