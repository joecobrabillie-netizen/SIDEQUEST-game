import * as THREE from 'three';
import type { MaterialLibrary } from '../materials';
import { PALETTE } from '../palette';

export interface BuiltArtisanSoloFraming {
  group: THREE.Group;
  disposables: THREE.BufferGeometry[];
  extraMaterials: THREE.Material[];
}

/**
 * Builds the lightweight horizon & cobbled-street framing visible STRICTLY inside
 * the standalone Quartier des Artisans scene (hidden in the Universe view so no
 * other district or existing geometry is touched).
 *
 * Uses the exact imposed stylized palette (#BFE3F2 sky, #6FA85B vegetation,
 * #D9C8A8 stone, #7A5236 wood, #E8A0B4 rose, #B8A6D9 lavender, #D9A441 gold)
 * and keeps all foreground approach elements low & outside the central sightline
 * so every workshop, boutique, sign, lantern, and tree stays 100% unobstructed.
 */
export function buildArtisanSoloFraming(
  materials: MaterialLibrary,
  isSoftwareGl: boolean,
): BuiltArtisanSoloFraming {
  const group = new THREE.Group();
  group.name = 'ArtisanSoloImmersiveBackdrop';
  group.visible = false;

  const disposables: THREE.BufferGeometry[] = [];
  const extraMaterials: THREE.Material[] = [];
  const receiveShadow = !isSoftwareGl;
  const castShadow = !isSoftwareGl;

  const flowerLavenderMat = new THREE.MeshStandardMaterial({
    color: PALETTE.roofLavender, // #B8A6D9
    roughness: 0.65,
    metalness: 0.0,
  });
  extraMaterials.push(flowerLavenderMat);

  // 1. Wide flush meadow horizon skirt + seamless east meadow continuation (flush at y = 0 from x = 102)
  const horizonGeo = new THREE.CircleGeometry(240, 48);
  horizonGeo.rotateX(-Math.PI / 2);
  disposables.push(horizonGeo);
  const horizonMesh = new THREE.Mesh(horizonGeo, materials.meadowSkirt);
  horizonMesh.position.set(84, -0.015, 0);
  horizonMesh.receiveShadow = receiveShadow;
  horizonMesh.name = 'ArtisanSoloMeadowHorizon';
  group.add(horizonMesh);

  const eastLawnGeo = new THREE.BoxGeometry(72, 0.3, 120);
  disposables.push(eastLawnGeo);
  const eastLawnMesh = new THREE.Mesh(eastLawnGeo, materials.meadowSkirt);
  eastLawnMesh.position.set(138, -0.15, 0);
  eastLawnMesh.receiveShadow = receiveShadow;
  group.add(eastLawnMesh);

  // 2. Seamless tiled cobbled street continuation east (x = 90 -> 166, width 4.0)
  // Tiled in crisp 9.5-unit segments so the stone texture scale matches the Artisan Square perfectly.
  const segmentLen = 9.5;
  const segmentCount = 8; // Covers x = 90 .. 166
  const roadSegGeo = new THREE.BoxGeometry(segmentLen + 0.04, 0.12, 4.0);
  disposables.push(roadSegGeo);
  for (let i = 0; i < segmentCount; i++) {
    const segMesh = new THREE.Mesh(roadSegGeo, materials.pathCobbleEW);
    segMesh.position.set(90 + segmentLen * (i + 0.5), 0.0, 0);
    segMesh.receiveShadow = receiveShadow;
    group.add(segMesh);
  }

  // Stone curbs bordering the cobbled street approach
  const totalRoadLen = segmentLen * segmentCount;
  const roadCenterX = 90 + totalRoadLen * 0.5;
  const curbGeo = new THREE.BoxGeometry(totalRoadLen, 0.16, 0.3);
  disposables.push(curbGeo);
  for (const side of [-1, 1]) {
    const curb = new THREE.Mesh(curbGeo, materials.stoneBeige);
    curb.position.set(roadCenterX, 0.02, side * 2.16);
    curb.receiveShadow = receiveShadow;
    group.add(curb);
  }

  // 3. Low welcoming timber roadside fence & lush rounded flowering borders along approach flanks
  // Kept low (height ~0.78) so they frame the foreground street without blocking any building.
  const postGeo = new THREE.CylinderGeometry(0.09, 0.11, 0.84, 8);
  const railGeo = new THREE.BoxGeometry(7.6, 0.09, 0.08);
  const planterGeo = new THREE.CylinderGeometry(0.48, 0.35, 0.44, 14);
  const planterRimGeo = new THREE.TorusGeometry(0.46, 0.055, 8, 16);
  planterRimGeo.rotateX(Math.PI / 2);
  const shrubGeo = new THREE.SphereGeometry(0.68, 12, 10);
  const blossomGeo = new THREE.SphereGeometry(0.14, 10, 8);
  disposables.push(postGeo, railGeo, planterGeo, planterRimGeo, shrubGeo, blossomGeo);

  const flowerMats = [materials.flowerRose, flowerLavenderMat, materials.flowerCream];
  const fenceX = [98, 105.5, 113, 120.5, 128, 135.5, 143, 150.5, 158];

  for (const side of [-1, 1]) {
    const zFence = side * 5.6;
    for (let i = 0; i < fenceX.length; i++) {
      const px = fenceX[i];
      const post = new THREE.Mesh(postGeo, materials.woodTimber);
      post.position.set(px, 0.4, zFence);
      post.castShadow = castShadow;
      post.receiveShadow = receiveShadow;
      group.add(post);

      if (i < fenceX.length - 1) {
        const midX = (px + fenceX[i + 1]) * 0.5;
        for (const ry of [0.3, 0.62]) {
          const rail = new THREE.Mesh(railGeo, materials.woodTimber);
          rail.position.set(midX, ry, zFence);
          rail.castShadow = castShadow;
          group.add(rail);
        }
      }

      // Soft multi-lobe flowering bush tucked against the low timber fence
      const bushMat =
        (i + (side > 0 ? 1 : 0)) % 2 === 0 ? materials.foliagePrimary : materials.foliageLight;
      const shrubMain = new THREE.Mesh(shrubGeo, bushMat);
      shrubMain.position.set(px + 1.5, 0.36, side * 4.75);
      shrubMain.scale.set(1.22, 0.72, 1.05);
      shrubMain.castShadow = castShadow;
      shrubMain.receiveShadow = receiveShadow;
      group.add(shrubMain);

      const shrubSide = new THREE.Mesh(shrubGeo, materials.foliagePrimary);
      shrubSide.position.set(px + 2.25, 0.28, side * 4.9);
      shrubSide.scale.set(0.8, 0.58, 0.8);
      group.add(shrubSide);

      const flowerMat = flowerMats[(i + (side > 0 ? 1 : 0)) % flowerMats.length];
      for (let f = 0; f < 5; f++) {
        const angle = (f / 5) * Math.PI * 2 + i * 0.4;
        const bloom = new THREE.Mesh(blossomGeo, flowerMat);
        bloom.position.set(
          px + 1.5 + Math.cos(angle) * 0.45,
          0.66 + (f % 2) * 0.09,
          side * 4.75 + Math.sin(angle) * 0.36,
        );
        group.add(bloom);
      }
    }

    // Terracotta flower pots with soft rounded greenery & vibrant rose/lavender/cream blossoms along curbs
    const planterXs = [95.5, 108.5, 121.5, 134.5, 147.5];
    for (let i = 0; i < planterXs.length; i++) {
      const px = planterXs[i];
      const zPot = side * 3.15;
      const pot = new THREE.Mesh(planterGeo, materials.terracotta);
      pot.position.set(px, 0.22, zPot);
      pot.castShadow = castShadow;
      pot.receiveShadow = receiveShadow;
      group.add(pot);

      const rim = new THREE.Mesh(planterRimGeo, materials.terracotta);
      rim.position.set(px, 0.44, zPot);
      group.add(rim);

      const bushTop = new THREE.Mesh(shrubGeo, materials.foliagePrimary);
      bushTop.position.set(px, 0.56, zPot);
      bushTop.scale.set(0.64, 0.48, 0.64);
      group.add(bushTop);

      const accentMat = flowerMats[(i * 2 + (side > 0 ? 0 : 1)) % flowerMats.length];
      const secondaryMat = flowerMats[(i * 2 + (side > 0 ? 1 : 2)) % flowerMats.length];
      for (let b = 0; b < 5; b++) {
        const angle = (b / 5) * Math.PI * 2;
        const blossom = new THREE.Mesh(blossomGeo, b === 0 ? secondaryMat : accentMat);
        blossom.position.set(
          px + Math.cos(angle) * 0.23,
          0.77 + (b % 2) * 0.05,
          zPot + Math.sin(angle) * 0.23,
        );
        blossom.scale.setScalar(0.86);
        group.add(blossom);
      }
      const centerBloom = new THREE.Mesh(blossomGeo, secondaryMat);
      centerBloom.position.set(px, 0.85, zPot);
      centerBloom.scale.setScalar(0.92);
      group.add(centerBloom);
    }
  }

  // 4. Soft distant horizon meadow hills & lush stylized perimeter trees behind the archway
  // and along far north/south flanks so eye-level horizon feels warm, rich, and continuous.
  const hillGeo = new THREE.SphereGeometry(1, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.5);
  const trunkGeo = new THREE.CylinderGeometry(0.32, 0.48, 3.2, 8);
  const canopyGeo = new THREE.SphereGeometry(2.6, 14, 12);
  disposables.push(hillGeo, trunkGeo, canopyGeo);

  const hills: Array<{ x: number; z: number; rx: number; ry: number; rz: number }> = [
    { x: -16, z: -26, rx: 32, ry: 7.2, rz: 28 },
    { x: -20, z: 24, rx: 34, ry: 6.8, rz: 30 },
    { x: 6, z: 0, rx: 24, ry: 4.5, rz: 24 },
    { x: 62, z: -64, rx: 46, ry: 8.0, rz: 24 },
    { x: 66, z: 64, rx: 46, ry: 7.6, rz: 24 },
  ];

  for (let i = 0; i < hills.length; i++) {
    const h = hills[i];
    const hill = new THREE.Mesh(
      hillGeo,
      i % 2 === 0 ? materials.meadowSkirt : materials.foliageLight,
    );
    hill.position.set(h.x, -0.35, h.z);
    hill.scale.set(h.rx, h.ry, h.rz);
    hill.receiveShadow = receiveShadow;
    group.add(hill);
  }

  // Background tree silhouettes framed softly behind the western archway & north/south edges
  const backdropTrees: Array<{ x: number; z: number; scale: number }> = [
    { x: 26, z: -15, scale: 1.2 },
    { x: 22, z: -4, scale: 1.05 },
    { x: 24, z: 12, scale: 1.25 },
    { x: 18, z: 24, scale: 1.15 },
    { x: 32, z: -28, scale: 1.1 },
    { x: 34, z: 28, scale: 1.18 },
    { x: 54, z: -38, scale: 1.25 },
    { x: 82, z: -38, scale: 1.15 },
    { x: 56, z: 38, scale: 1.22 },
    { x: 84, z: 38, scale: 1.16 },
    { x: 108, z: -26, scale: 1.12 },
    { x: 112, z: 26, scale: 1.15 },
  ];

  for (let i = 0; i < backdropTrees.length; i++) {
    const t = backdropTrees[i];
    const treeGroup = new THREE.Group();
    treeGroup.position.set(t.x, 0, t.z);
    treeGroup.scale.setScalar(t.scale);

    const trunk = new THREE.Mesh(trunkGeo, materials.woodDark);
    trunk.position.y = 1.6;
    treeGroup.add(trunk);

    const canopyMain = new THREE.Mesh(
      canopyGeo,
      i % 2 === 0 ? materials.foliagePrimary : materials.foliageLight,
    );
    canopyMain.position.set(0, 4.3, 0);
    canopyMain.scale.set(1.12, 0.92, 1.06);
    treeGroup.add(canopyMain);

    const canopyTop = new THREE.Mesh(canopyGeo, materials.foliagePrimary);
    canopyTop.position.set(0.7, 5.4, -0.4);
    canopyTop.scale.set(0.75, 0.68, 0.75);
    treeGroup.add(canopyTop);

    group.add(treeGroup);
  }

  return { group, disposables, extraMaterials };
}
