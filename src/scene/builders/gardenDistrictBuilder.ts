import * as THREE from 'three';
import {
  GARDEN_CONFIG,
  GARDEN_PONDS,
  GARDEN_PAVILIONS,
  GARDEN_PATHS,
  GARDEN_BENCHES,
  GARDEN_TREES,
  GARDEN_FLOWER_POTS,
  GARDEN_FLOWER_BEDS,
  type GardenPondSpec,
  type GardenPavilionSpec,
  type GardenTreeSpec,
  type GardenPotSpec,
} from '../gardenLayout';
import { getFootprintRect, circleOverlapsRect } from '../layout';
import { PALETTE } from '../palette';
import type { MaterialLibrary } from '../materials';

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface GardenDistrictBuildResult {
  group: THREE.Group;
  disposables: THREE.BufferGeometry[];
  extraMaterials: THREE.Material[];
  update: (elapsed: number) => void;
}

function createGrassTuftGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const angles = [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5];

  for (let i = 0; i < angles.length; i++) {
    const a = angles[i] + (i % 2) * 0.25;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const halfW = 0.16;
    const h = 0.5 + (i % 2) * 0.12;
    const lean = 0.24;

    positions.push(
      -sin * halfW,
      0,
      cos * halfW,
      sin * halfW,
      0,
      -cos * halfW,
      cos * lean,
      h,
      sin * lean,
    );
    normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return geo;
}

/**
 * Builds the enlarged 48 x 48 Jardin des Rencontres directly south of the Central Plaza (z in [40, 88]),
 * linked continuously by 5-unit stone paths to the existing southern avenue.
 */
export function buildGardenDistrict(materials: MaterialLibrary): GardenDistrictBuildResult {
  const group = new THREE.Group();
  group.name = 'GardenDistrict';
  const disposables: THREE.BufferGeometry[] = [];
  const extraMaterials: THREE.Material[] = [];

  // Lavender flower material matching exact palette #B8A6D9
  const flowerLavender = new THREE.MeshStandardMaterial({
    color: PALETTE.roofLavender,
    roughness: 0.68,
    metalness: 0.0,
  });
  extraMaterials.push(flowerLavender);

  // Shared reusable geometries
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const unitCyl = new THREE.CylinderGeometry(1, 1, 1, 12);
  const unitSphere = new THREE.SphereGeometry(1, 10, 8);
  const contactPlane = new THREE.PlaneGeometry(1, 1);
  const canopyGeo = new THREE.IcosahedronGeometry(1.0, 2);
  const lilyPadGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.05, 14, 1, false, 0.2, Math.PI * 1.85);
  const rippleGeo = new THREE.RingGeometry(0.55, 0.72, 24);
  rippleGeo.rotateX(-Math.PI / 2);

  // Sculpted flower planter LatheGeometry: strictly 1.5 units outer rim diameter (radius = 0.75)
  const potGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.48, 0.0),
      new THREE.Vector2(0.62, 0.72),
      new THREE.Vector2(0.75, 0.9),
      new THREE.Vector2(0.75, 1.08),
      new THREE.Vector2(0.6, 1.08),
      new THREE.Vector2(0.54, 0.88),
      new THREE.Vector2(0.0, 0.88),
    ],
    16,
  );

  // Climbing vine tube wrapping gracefully around the tall 8x8 pavilion columns
  const vinePoints: THREE.Vector3[] = [];
  for (let i = 0; i <= 18; i++) {
    const t = i / 18;
    const angle = t * Math.PI * 3.8;
    const r = 0.27;
    vinePoints.push(new THREE.Vector3(Math.cos(angle) * r, 0.35 + t * 4.05, Math.sin(angle) * r));
  }
  const vineGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(vinePoints), 26, 0.06, 6, false);

  // Welcoming climbing-vine wooden arch trellis framing the 5-unit garden entrance path
  const archCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-3.15, 0.0, 0),
    new THREE.Vector3(-3.15, 3.65, 0),
    new THREE.Vector3(-1.8, 5.0, 0),
    new THREE.Vector3(0.0, 5.45, 0),
    new THREE.Vector3(1.8, 5.0, 0),
    new THREE.Vector3(3.15, 3.65, 0),
    new THREE.Vector3(3.15, 0.0, 0),
  ]);
  const trellisArchGeo = new THREE.TubeGeometry(archCurve, 28, 0.14, 8, false);
  const grassGeo = createGrassTuftGeometry();

  disposables.push(
    unitBox,
    unitCyl,
    unitSphere,
    contactPlane,
    canopyGeo,
    lilyPadGeo,
    rippleGeo,
    potGeo,
    vineGeo,
    trellisArchGeo,
    grassGeo,
  );

  const getFlowerMat = (tone: 'rose' | 'cream' | 'lavender') => {
    if (tone === 'rose') return materials.flowerRose;
    if (tone === 'cream') return materials.flowerCream;
    return flowerLavender;
  };

  // ---------------------------------------------------------------------------
  // 1. Lush 48 x 48 Verdant Garden Terrain (#6FA85B) + Soft Low Stone Border
  // ---------------------------------------------------------------------------
  const { size, halfWidth, minX, maxX, minZ, maxZ, centerZ, pathWidth, pathHalfWidth } =
    GARDEN_CONFIG;

  const gardenTerrainGeo = new THREE.BoxGeometry(size, 0.24, size);
  disposables.push(gardenTerrainGeo);
  const gardenTerrain = new THREE.Mesh(gardenTerrainGeo, materials.meadow);
  gardenTerrain.position.set(0, -0.12, centerZ);
  gardenTerrain.receiveShadow = true;
  gardenTerrain.name = 'GardenTerrain48x48';
  group.add(gardenTerrain);

  // Soft low carved stone edging around West, East, and South perimeter (North open at 5-unit entrance)
  const borderNSGeo = new THREE.BoxGeometry(size + 0.7, 0.34, 0.62);
  const borderEWGeo = new THREE.BoxGeometry(0.62, 0.34, size + 0.7);
  disposables.push(borderNSGeo, borderEWGeo);

  const southEdge = new THREE.Mesh(borderNSGeo, materials.stoneTrim);
  southEdge.position.set(0, 0.17, maxZ);
  southEdge.receiveShadow = true;
  southEdge.castShadow = true;
  group.add(southEdge);

  for (const sx of [minX, maxX]) {
    const sideEdge = new THREE.Mesh(borderEWGeo, materials.stoneTrim);
    sideEdge.position.set(sx, 0.17, centerZ);
    sideEdge.receiveShadow = true;
    sideEdge.castShadow = true;
    group.add(sideEdge);
  }

  // North garden border segments flanking the 5-unit stone entrance path at z = 40
  const northSegLen = halfWidth - pathHalfWidth; // 21.5
  const northSegGeo = new THREE.BoxGeometry(northSegLen, 0.3, 0.56);
  disposables.push(northSegGeo);
  for (const sign of [-1, 1]) {
    const seg = new THREE.Mesh(northSegGeo, materials.stoneTrim);
    seg.position.set(sign * (pathHalfWidth + northSegLen * 0.5), 0.15, minZ + 0.24);
    seg.receiveShadow = true;
    group.add(seg);
  }

  // ---------------------------------------------------------------------------
  // 2. Continuous 5-Unit-Wide Stone Paths Connecting to the Central Plaza
  // ---------------------------------------------------------------------------
  // Split into ~23u N-S and ~19u E-W segments so reusable cobblestone textures stay crisp and unstretched
  const mainLen = GARDEN_PATHS[0].maxZ - GARDEN_PATHS[0].minZ;
  const mainHalfLen = mainLen * 0.5;
  const mainSegGeo = new THREE.BoxGeometry(pathWidth, 0.08, mainHalfLen);
  const mainCurbGeo = new THREE.BoxGeometry(0.32, 0.11, mainLen);
  disposables.push(mainSegGeo, mainCurbGeo);

  for (let s = 0; s < 2; s++) {
    const segZ = GARDEN_PATHS[0].minZ + mainHalfLen * (s + 0.5);
    const mainSeg = new THREE.Mesh(mainSegGeo, materials.pathCobbleNS);
    mainSeg.position.set(0, 0.025, segZ);
    mainSeg.receiveShadow = true;
    mainSeg.name = `GardenConnectorPathNS_${s}`;
    group.add(mainSeg);
  }

  const mainCenterZ = (GARDEN_PATHS[0].minZ + GARDEN_PATHS[0].maxZ) * 0.5;
  for (const sign of [-1, 1]) {
    const curb = new THREE.Mesh(mainCurbGeo, materials.stoneBeige);
    curb.position.set(sign * (pathHalfWidth + 0.14), 0.05, mainCenterZ);
    curb.receiveShadow = true;
    group.add(curb);
  }

  // Carved stone threshold sill smoothing the 4u Central Plaza path -> 5u Garden avenue transition at z = 40
  const sillGeo = new THREE.BoxGeometry(pathWidth + 0.4, 0.095, 1.0);
  disposables.push(sillGeo);
  const entrySill = new THREE.Mesh(sillGeo, materials.stoneTrim);
  entrySill.position.set(0, 0.032, minZ + 0.5);
  entrySill.receiveShadow = true;
  group.add(entrySill);

  // Cross East-West 5-unit stone promenades (North & South of the 2 ponds)
  const crossLen = GARDEN_PATHS[1].maxX - GARDEN_PATHS[1].minX;
  const crossHalfLen = crossLen * 0.5;
  const crossSegGeo = new THREE.BoxGeometry(crossHalfLen, 0.075, pathWidth);
  const crossCurbGeo = new THREE.BoxGeometry(crossLen, 0.1, 0.28);
  disposables.push(crossSegGeo, crossCurbGeo);

  for (const pRect of [GARDEN_PATHS[1], GARDEN_PATHS[2]]) {
    const cz = (pRect.minZ + pRect.maxZ) * 0.5;
    for (const sx of [-1, 1]) {
      const crossSeg = new THREE.Mesh(crossSegGeo, materials.pathCobbleEW);
      crossSeg.position.set(sx * crossHalfLen * 0.5, 0.02, cz);
      crossSeg.receiveShadow = true;
      group.add(crossSeg);
    }

    for (const sign of [-1, 1]) {
      const curb = new THREE.Mesh(crossCurbGeo, materials.stoneBeige);
      curb.position.set(0, 0.045, cz + sign * (pathHalfWidth + 0.12));
      curb.receiveShadow = true;
      group.add(curb);
    }
  }

  // Stone landing aprons connecting the 5-unit promenades continuously to the 4-unit-wide bridges
  const bridgeApproachGeo = new THREE.BoxGeometry(GARDEN_CONFIG.bridgeWidth + 0.4, 0.075, 3.2);
  disposables.push(bridgeApproachGeo);
  for (const pond of GARDEN_PONDS) {
    for (const sz of [-1, 1]) {
      const approach = new THREE.Mesh(bridgeApproachGeo, materials.stoneTrim);
      approach.position.set(pond.x, 0.018, pond.z + sz * 5.5);
      approach.receiveShadow = true;
      group.add(approach);
    }
  }

  // Short stone entrance pads connecting the 5-unit promenades directly to each 8x8 pavilion
  const pavilionApproachGeo = new THREE.BoxGeometry(3.8, 0.075, 3.2);
  disposables.push(pavilionApproachGeo);
  for (const pv of GARDEN_PAVILIONS) {
    const dirToPromenade = pv.z < centerZ ? 1 : -1;
    const pad = new THREE.Mesh(pavilionApproachGeo, materials.stoneTrim);
    pad.position.set(pv.x, 0.018, pv.z + dirToPromenade * 5.5);
    pad.receiveShadow = true;
    group.add(pad);
  }

  // Central circular stone meeting medallion at (0, 64)
  const medallionGeo = new THREE.CylinderGeometry(3.8, 3.95, 0.1, 28);
  disposables.push(medallionGeo);
  const medallion = new THREE.Mesh(medallionGeo, materials.stoneTrim);
  medallion.position.set(0, 0.036, centerZ);
  medallion.receiveShadow = true;
  group.add(medallion);

  const innerMedallionGeo = new THREE.CylinderGeometry(2.9, 2.9, 0.11, 28);
  disposables.push(innerMedallionGeo);
  const innerMedallion = new THREE.Mesh(innerMedallionGeo, materials.plazaCobble);
  innerMedallion.position.set(0, 0.04, centerZ);
  innerMedallion.receiveShadow = true;
  group.add(innerMedallion);

  // Welcoming climbing-vine wooden garden archway spanning the 5-unit entrance avenue at z = 40.9
  const entryArch = new THREE.Group();
  entryArch.name = 'GardenEntranceTrellis';
  entryArch.position.set(0, 0, minZ + 0.9);

  for (const dz of [-0.55, 0.55]) {
    const archMesh = new THREE.Mesh(trellisArchGeo, materials.woodTimber);
    archMesh.position.z = dz;
    archMesh.castShadow = true;
    entryArch.add(archMesh);
  }
  for (let i = 0; i < 9; i++) {
    const t = 0.1 + (i / 8) * 0.8;
    const pt = archCurve.getPoint(t);
    const rung = new THREE.Mesh(unitBox, materials.woodWarm);
    rung.scale.set(0.16, 0.12, 1.3);
    rung.position.set(pt.x, pt.y, 0);
    entryArch.add(rung);
  }
  const archTones: Array<'rose' | 'cream' | 'lavender'> = ['rose', 'cream', 'lavender'];
  for (let i = 0; i < 16; i++) {
    const t = 0.08 + (i / 15) * 0.84;
    const pt = archCurve.getPoint(t);
    const leaf = new THREE.Mesh(
      unitSphere,
      i % 2 === 0 ? materials.foliagePrimary : materials.foliageLight,
    );
    leaf.scale.set(0.45, 0.36, 0.54);
    leaf.position.set(pt.x + (i % 2 === 0 ? 0.12 : -0.12), pt.y + 0.08, ((i % 3) - 1) * 0.36);
    leaf.castShadow = true;
    entryArch.add(leaf);

    const bloom = new THREE.Mesh(unitSphere, getFlowerMat(archTones[i % 3]));
    bloom.scale.set(0.2, 0.17, 0.2);
    bloom.position.set(pt.x + (i % 2 === 0 ? -0.14 : 0.14), pt.y + 0.26, i % 2 === 0 ? 0.45 : -0.45);
    entryArch.add(bloom);
  }
  group.add(entryArch);

  // ---------------------------------------------------------------------------
  // 3. Two Ponds of 12 x 8 Units (#6FB7C9) with 8 x 4 Arched Wooden Bridges (#7A5236)
  // ---------------------------------------------------------------------------
  const pondRipples: THREE.Mesh[] = [];
  const pondWaterMeshes: THREE.Mesh[] = [];

  const buildPondAndBridge = (spec: GardenPondSpec, pondIdx: number): THREE.Group => {
    const pGroup = new THREE.Group();
    pGroup.name = spec.id;
    pGroup.position.set(spec.x, 0, spec.z);

    const { width, depth } = spec; // 12 x 8
    const rimThick = 0.58;
    const rimH = 0.44;

    // Dark underwater stone bed
    const bedGeo = new THREE.PlaneGeometry(width - rimThick * 1.4, depth - rimThick * 1.4);
    bedGeo.rotateX(-Math.PI / 2);
    disposables.push(bedGeo);
    const bed = new THREE.Mesh(bedGeo, materials.stoneDark);
    bed.position.y = 0.05;
    pGroup.add(bed);

    // Molded light-stone coping rim around the 12 x 8 perimeter (#D9C8A8)
    const rimNSGeo = new THREE.BoxGeometry(width, rimH, rimThick);
    const rimEWGeo = new THREE.BoxGeometry(rimThick, rimH, depth - rimThick * 2);
    disposables.push(rimNSGeo, rimEWGeo);

    for (const sz of [-1, 1]) {
      const rNS = new THREE.Mesh(rimNSGeo, materials.stoneTrim);
      rNS.position.set(0, rimH * 0.5, sz * (depth * 0.5 - rimThick * 0.5));
      rNS.castShadow = true;
      rNS.receiveShadow = true;
      pGroup.add(rNS);
    }
    for (const sx of [-1, 1]) {
      const rEW = new THREE.Mesh(rimEWGeo, materials.stoneTrim);
      rEW.position.set(sx * (width * 0.5 - rimThick * 0.5), rimH * 0.5, 0);
      rEW.castShadow = true;
      rEW.receiveShadow = true;
      pGroup.add(rEW);
    }

    // Soft rounded corner coping stones
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const corner = new THREE.Mesh(unitCyl, materials.stoneBeige);
        corner.scale.set(0.52, rimH + 0.1, 0.52);
        corner.position.set(sx * (width * 0.5 - 0.34), (rimH + 0.1) * 0.5, sz * (depth * 0.5 - 0.34));
        corner.castShadow = true;
        pGroup.add(corner);
      }
    }

    // Sparkling turquoise water surface (#6FB7C9)
    const waterGeo = new THREE.PlaneGeometry(width - rimThick * 1.6, depth - rimThick * 1.6);
    waterGeo.rotateX(-Math.PI / 2);
    disposables.push(waterGeo);
    const water = new THREE.Mesh(waterGeo, materials.water);
    water.position.y = 0.34;
    water.receiveShadow = true;
    pGroup.add(water);
    pondWaterMeshes.push(water);

    // Subtle animated concentric water ripples on both sides of the 4-unit-wide bridge
    for (const sx of [-3.6, 3.6]) {
      const rMesh = new THREE.Mesh(rippleGeo, materials.waterFoam);
      rMesh.position.set(sx, 0.365, sx > 0 ? 0.9 : -0.9);
      pGroup.add(rMesh);
      pondRipples.push(rMesh);
    }

    // Floating lily pads (#6FA85B) with rose & cream water lilies
    const lilySpots: Array<[number, number, 'rose' | 'cream']> = [
      [-4.2, 1.85, 'rose'],
      [-3.3, 2.35, 'cream'],
      [-4.4, -1.65, 'cream'],
      [-3.2, -2.15, 'rose'],
      [3.9, -1.9, 'cream'],
      [4.4, 1.55, 'rose'],
      [3.35, 2.25, 'cream'],
    ];
    lilySpots.forEach(([lx, lz, tone], idx) => {
      const pad = new THREE.Mesh(lilyPadGeo, materials.foliagePrimary);
      pad.position.set(lx, 0.37, lz);
      pad.rotation.y = idx * 1.2 + pondIdx;
      pad.scale.setScalar(0.85 + (idx % 3) * 0.18);
      pGroup.add(pad);

      if (idx % 2 === 0) {
        const lotus = new THREE.Mesh(unitSphere, getFlowerMat(tone));
        lotus.scale.set(0.22, 0.17, 0.22);
        lotus.position.set(lx, 0.45, lz);
        pGroup.add(lotus);
      }
    });

    // Arched Wooden Footbridge (#7A5236): strictly 8 units long x 4 units wide
    const bridgeGroup = new THREE.Group();
    bridgeGroup.name = `${spec.id}-bridge`;
    const bridgeSpan = GARDEN_CONFIG.bridgeLength; // 8 units
    const bridgeW = GARDEN_CONFIG.bridgeWidth; // 4 units
    const plankCount = 15;
    const archPeak = 0.92;

    for (let i = 0; i < plankCount; i++) {
      const u = i / (plankCount - 1); // 0..1
      const z = (u - 0.5) * bridgeSpan;
      const y = 0.34 + Math.sin(u * Math.PI) * archPeak;
      const slope = (Math.cos(u * Math.PI) * (archPeak * Math.PI)) / bridgeSpan;

      const plank = new THREE.Mesh(
        unitBox,
        i % 2 === 0 ? materials.woodTimber : materials.woodWarm,
      );
      plank.scale.set(bridgeW, 0.16, (bridgeSpan / plankCount) * 0.86);
      plank.position.set(0, y, z);
      plank.rotation.x = -Math.atan(slope);
      plank.castShadow = true;
      plank.receiveShadow = true;
      bridgeGroup.add(plank);
    }

    // Twin arched side stringers, vertical posts, gilded finials & curved wooden handrails (#7A5236)
    for (const sideX of [-bridgeW * 0.47, bridgeW * 0.47]) {
      const postUs = [0.05, 0.275, 0.5, 0.725, 0.95];
      const railPts: THREE.Vector3[] = [];
      const stringerPts: THREE.Vector3[] = [];

      for (const u of postUs) {
        const pz = (u - 0.5) * bridgeSpan;
        const py = 0.34 + Math.sin(u * Math.PI) * archPeak;
        const postH = 1.12;

        const post = new THREE.Mesh(unitBox, materials.woodDark);
        post.scale.set(0.22, postH, 0.22);
        post.position.set(sideX, py + postH * 0.5, pz);
        post.castShadow = true;
        bridgeGroup.add(post);

        const cap = new THREE.Mesh(unitSphere, materials.lanternGold);
        cap.scale.set(0.15, 0.15, 0.15);
        cap.position.set(sideX, py + postH + 0.08, pz);
        bridgeGroup.add(cap);

        railPts.push(new THREE.Vector3(sideX, py + postH - 0.06, pz));
        stringerPts.push(new THREE.Vector3(sideX, py - 0.04, pz));
      }

      const railGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPts), 18, 0.1, 8, false);
      const stringerGeo = new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(stringerPts),
        18,
        0.13,
        6,
        false,
      );
      disposables.push(railGeo, stringerGeo);

      const rail = new THREE.Mesh(railGeo, materials.woodTimber);
      rail.castShadow = true;
      bridgeGroup.add(rail);

      const stringer = new THREE.Mesh(stringerGeo, materials.woodDark);
      stringer.castShadow = true;
      bridgeGroup.add(stringer);
    }

    pGroup.add(bridgeGroup);
    return pGroup;
  };

  GARDEN_PONDS.forEach((pond, idx) => {
    group.add(buildPondAndBridge(pond, idx));
  });

  // ---------------------------------------------------------------------------
  // 4. Four Open Garden Pavilions (Strictly 8 x 8 Units) with Climbing Plants
  // ---------------------------------------------------------------------------
  const buildPavilion = (spec: GardenPavilionSpec, idx: number): THREE.Group => {
    const pvGroup = new THREE.Group();
    pvGroup.name = spec.id;
    pvGroup.position.set(spec.x, 0, spec.z);

    const { size: s, roofTone } = spec; // 8 x 8
    const roofMat = materials.roofByTone[roofTone];
    const half = s * 0.5; // 4.0

    // Grounding contact shadow
    const shadow = new THREE.Mesh(contactPlane, materials.contactShadow);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    shadow.scale.set(s * 1.24, s * 1.24, 1);
    pvGroup.add(shadow);

    // Two-tier carved stone terrace platform (exact 8 x 8 outer base)
    const lowerStepGeo = new THREE.BoxGeometry(s, 0.22, s);
    const upperStepGeo = new THREE.BoxGeometry(s - 0.85, 0.22, s - 0.85);
    disposables.push(lowerStepGeo, upperStepGeo);

    const lowerStep = new THREE.Mesh(lowerStepGeo, materials.stoneBeige);
    lowerStep.position.y = 0.11;
    lowerStep.castShadow = true;
    lowerStep.receiveShadow = true;
    pvGroup.add(lowerStep);

    const upperStep = new THREE.Mesh(upperStepGeo, materials.stoneTrim);
    upperStep.position.y = 0.31;
    upperStep.castShadow = true;
    upperStep.receiveShadow = true;
    pvGroup.add(upperStep);

    // 4 sturdy corner timber columns with carved plinths, braces & climbing vines
    const colOffset = half - 0.82; // 3.18
    const colH = 4.55;
    const baseTopY = 0.42;
    const vineFlowerTones: Array<'rose' | 'cream' | 'lavender'> = ['rose', 'cream', 'lavender'];

    const corners: Array<[number, number]> = [
      [-colOffset, -colOffset],
      [colOffset, -colOffset],
      [-colOffset, colOffset],
      [colOffset, colOffset],
    ];

    corners.forEach(([cx, cz], cIdx) => {
      const colBase = new THREE.Mesh(unitBox, materials.stoneBeige);
      colBase.scale.set(0.66, 0.58, 0.66);
      colBase.position.set(cx, baseTopY + 0.29, cz);
      colBase.castShadow = true;
      pvGroup.add(colBase);

      const post = new THREE.Mesh(unitCyl, materials.woodTimber);
      post.scale.set(0.21, colH, 0.21);
      post.position.set(cx, baseTopY + colH * 0.5, cz);
      post.castShadow = true;
      pvGroup.add(post);

      // Climbing vine spiraling around the column with lush leaves & rose/cream/lavender blooms
      const vine = new THREE.Mesh(vineGeo, materials.foliageDeep);
      vine.position.set(cx, baseTopY, cz);
      vine.rotation.y = (idx + cIdx) * 1.1;
      pvGroup.add(vine);

      for (let k = 0; k < 8; k++) {
        const t = 0.12 + (k / 7) * 0.78;
        const a = t * Math.PI * 3.8 + (idx + cIdx) * 1.1;
        const leaf = new THREE.Mesh(
          unitSphere,
          k % 2 === 0 ? materials.foliagePrimary : materials.foliageLight,
        );
        leaf.scale.set(0.28, 0.22, 0.28);
        leaf.position.set(
          cx + Math.cos(a) * 0.31,
          baseTopY + 0.4 + t * 3.9,
          cz + Math.sin(a) * 0.31,
        );
        pvGroup.add(leaf);

        if (k % 2 === 1) {
          const bloom = new THREE.Mesh(
            unitSphere,
            getFlowerMat(vineFlowerTones[(idx + cIdx + k) % 3]),
          );
          bloom.scale.set(0.16, 0.14, 0.16);
          bloom.position.set(
            cx + Math.cos(a + 0.5) * 0.38,
            baseTopY + 0.46 + t * 3.9,
            cz + Math.sin(a + 0.5) * 0.38,
          );
          pvGroup.add(bloom);
        }
      }
    });

    // Open perimeter timber eave beams & decorative corner brackets (completely open sides)
    const eaveY = baseTopY + colH;
    for (const side of [-1, 1]) {
      const beamX = new THREE.Mesh(unitBox, materials.woodDark);
      beamX.scale.set(s - 1.1, 0.34, 0.3);
      beamX.position.set(0, eaveY, side * colOffset);
      beamX.castShadow = true;
      pvGroup.add(beamX);

      const beamZ = new THREE.Mesh(unitBox, materials.woodDark);
      beamZ.scale.set(0.3, 0.34, s - 1.1);
      beamZ.position.set(side * colOffset, eaveY, 0);
      beamZ.castShadow = true;
      pvGroup.add(beamZ);
    }

    // Graceful pyramidal tiled gazebo roof in lavender (#B8A6D9) or dusty rose (#E8A0B4)
    const roofConeGeo = new THREE.ConeGeometry(half * 1.54, 2.75, 4);
    roofConeGeo.rotateY(Math.PI / 4);
    disposables.push(roofConeGeo);
    const roof = new THREE.Mesh(roofConeGeo, roofMat);
    roof.position.y = eaveY + 1.44;
    roof.castShadow = true;
    roof.receiveShadow = true;
    pvGroup.add(roof);

    // Gilded brass roof finial (#D9A441)
    const finial = new THREE.Mesh(unitSphere, materials.lanternGold);
    finial.scale.set(0.3, 0.46, 0.3);
    finial.position.y = eaveY + 2.95;
    pvGroup.add(finial);

    // Round carved stone garden table & 4 low stone stools inside the open 8x8 pavilion
    const tableStem = new THREE.Mesh(unitCyl, materials.stoneBeige);
    tableStem.scale.set(0.32, 0.95, 0.32);
    tableStem.position.y = baseTopY + 0.48;
    pvGroup.add(tableStem);

    const tableTop = new THREE.Mesh(unitCyl, materials.stoneTrim);
    tableTop.scale.set(1.12, 0.16, 1.12);
    tableTop.position.y = baseTopY + 1.02;
    tableTop.castShadow = true;
    pvGroup.add(tableTop);

    for (let sIdx = 0; sIdx < 4; sIdx++) {
      const sa = sIdx * (Math.PI / 2) + Math.PI / 4;
      const stool = new THREE.Mesh(unitCyl, materials.stoneBeige);
      stool.scale.set(0.36, 0.56, 0.36);
      stool.position.set(Math.cos(sa) * 1.85, baseTopY + 0.28, Math.sin(sa) * 1.85);
      stool.castShadow = true;
      pvGroup.add(stool);
    }

    return pvGroup;
  };

  GARDEN_PAVILIONS.forEach((pv, idx) => {
    group.add(buildPavilion(pv, idx));
  });

  // ---------------------------------------------------------------------------
  // 5. Eight Serene Garden Benches (Strictly 5 Units Long x 2 Units Deep Each)
  // ---------------------------------------------------------------------------
  const benchLen = GARDEN_CONFIG.benchLength; // 5.0 units
  const benchDep = GARDEN_CONFIG.benchDepth; // 2.0 units
  for (const spec of GARDEN_BENCHES) {
    const bGroup = new THREE.Group();
    bGroup.name = spec.id;
    bGroup.position.set(spec.x, 0.0, spec.z);
    bGroup.rotation.y = spec.rotationY;

    const shadow = new THREE.Mesh(contactPlane, materials.contactShadow);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    shadow.scale.set(benchLen + 0.7, benchDep + 0.65, 1);
    bGroup.add(shadow);

    // 3 carved stone support pedestals with wide plinth footings
    for (const sx of [-1.92, 0, 1.92]) {
      const plinth = new THREE.Mesh(unitBox, materials.stoneBeige);
      plinth.scale.set(0.56, 0.16, benchDep - 0.08);
      plinth.position.set(sx, 0.08, 0);
      plinth.receiveShadow = true;
      bGroup.add(plinth);

      const leg = new THREE.Mesh(unitBox, materials.stoneTrim);
      leg.scale.set(0.42, 0.74, benchDep - 0.24);
      leg.position.set(sx, 0.45, 0);
      leg.castShadow = true;
      leg.receiveShadow = true;
      bGroup.add(leg);

      // Gently angled wrought-iron backrest support brackets
      const upright = new THREE.Mesh(unitBox, materials.ironDark);
      upright.scale.set(0.14, 1.05, 0.14);
      upright.position.set(sx, 1.28, -0.78);
      upright.rotation.x = -0.16;
      bGroup.add(upright);
    }

    // 4 broad timber seat planks spanning the full 5.0 length and 2.0 depth profile
    for (const sz of [-0.66, -0.22, 0.22, 0.66]) {
      const slat = new THREE.Mesh(unitBox, materials.woodTimber);
      slat.scale.set(benchLen, 0.15, 0.36);
      slat.position.set(0, 0.88, sz);
      slat.castShadow = true;
      slat.receiveShadow = true;
      bGroup.add(slat);
    }

    // Sculpted side armrests with vertical timber posts & gilded finials
    for (const sideX of [-benchLen * 0.5 + 0.16, benchLen * 0.5 - 0.16]) {
      const frontPost = new THREE.Mesh(unitBox, materials.woodDark);
      frontPost.scale.set(0.18, 0.46, 0.18);
      frontPost.position.set(sideX, 1.12, 0.72);
      frontPost.castShadow = true;
      bGroup.add(frontPost);

      const armRest = new THREE.Mesh(unitBox, materials.woodWarm);
      armRest.scale.set(0.26, 0.14, benchDep - 0.32);
      armRest.position.set(sideX, 1.38, 0.02);
      armRest.castShadow = true;
      bGroup.add(armRest);

      const knob = new THREE.Mesh(unitSphere, materials.lanternGold);
      knob.scale.set(0.11, 0.11, 0.11);
      knob.position.set(sideX, 1.49, 0.78);
      bGroup.add(knob);
    }

    // 2 generous timber backrest boards (full 5.0 length)
    for (const sy of [1.3, 1.72]) {
      const back = new THREE.Mesh(unitBox, materials.woodWarm);
      back.scale.set(benchLen, 0.28, 0.14);
      back.position.set(0, sy, -0.82 - (sy - 1.3) * 0.16);
      back.rotation.x = -0.16;
      back.castShadow = true;
      bGroup.add(back);
    }

    group.add(bGroup);
  }

  // ---------------------------------------------------------------------------
  // 6. Eight Stylized Rounded Garden Trees (6 to 8 Units Tall, #6FA85B)
  // ---------------------------------------------------------------------------
  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.52, 1, 9);
  disposables.push(trunkGeo);

  const buildGardenTree = (spec: GardenTreeSpec): THREE.Group => {
    const rand = seededRand(spec.seed * 131);
    const tGroup = new THREE.Group();
    tGroup.name = spec.id;
    tGroup.position.set(spec.x, 0, spec.z);

    const H = spec.height; // strictly 6.4 .. 7.6 units (within 6..8)
    const trunkH = H * 0.44;
    const crownRadius = H * 0.31;

    // Ground contact shadow
    const shadow = new THREE.Mesh(contactPlane, materials.contactShadow);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    shadow.scale.set(crownRadius * 2.1, crownRadius * 2.1, 1);
    tGroup.add(shadow);

    // Tapered warm brown trunk
    const trunk = new THREE.Mesh(trunkGeo, materials.woodTimber);
    trunk.scale.set(0.82, trunkH, 0.82);
    trunk.position.y = trunkH * 0.5;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    tGroup.add(trunk);

    // Main central canopy dome hitting exact target height H
    const topY = H - crownRadius;
    const mainCanopy = new THREE.Mesh(canopyGeo, materials.foliagePrimary);
    mainCanopy.position.set(0, topY, 0);
    mainCanopy.scale.set(crownRadius * 1.04, crownRadius, crownRadius * 1.04);
    mainCanopy.castShadow = true;
    mainCanopy.receiveShadow = true;
    tGroup.add(mainCanopy);

    // Soft overlapping peripheral canopy lobes in matching #6FA85B shades
    const lobeMats = [materials.foliageLight, materials.foliagePrimary, materials.foliageDeep];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + rand() * 0.45;
      const dist = crownRadius * (0.52 + rand() * 0.14);
      const lobeR = crownRadius * (0.68 + rand() * 0.14);
      const lobe = new THREE.Mesh(canopyGeo, lobeMats[i % lobeMats.length]);
      lobe.position.set(
        Math.cos(a) * dist,
        topY - crownRadius * (0.28 + (i % 2) * 0.12),
        Math.sin(a) * dist,
      );
      lobe.scale.set(lobeR, lobeR * 0.86, lobeR);
      lobe.castShadow = true;
      lobe.receiveShadow = true;
      tGroup.add(lobe);
    }

    return tGroup;
  };

  for (const tree of GARDEN_TREES) {
    group.add(buildGardenTree(tree));
  }

  // ---------------------------------------------------------------------------
  // 7. Twelve Flower Pots (1.5u Diameter) & Ten Flowering Bushes (2u Wide)
  // ---------------------------------------------------------------------------
  const buildGardenPot = (spec: GardenPotSpec): THREE.Group => {
    const fGroup = new THREE.Group();
    fGroup.name = spec.id;
    fGroup.position.set(spec.x, 0.0, spec.z);
    fGroup.rotation.y = spec.rotationY;

    const shadow = new THREE.Mesh(contactPlane, materials.contactShadow);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    shadow.scale.set(spec.diameter * 1.35, spec.diameter * 1.35, 1);
    fGroup.add(shadow);

    const pot = new THREE.Mesh(
      potGeo,
      spec.flowerTone === 'cream' ? materials.stoneBeige : materials.terracotta,
    );
    pot.castShadow = true;
    pot.receiveShadow = true;
    fGroup.add(pot);

    const leaf = new THREE.Mesh(unitSphere, materials.foliagePrimary);
    leaf.scale.set(0.68, 0.44, 0.68);
    leaf.position.y = 1.18;
    leaf.castShadow = true;
    fGroup.add(leaf);

    const tones: Array<'rose' | 'cream' | 'lavender'> = ['rose', 'cream', 'lavender'];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const rad = i === 0 ? 0.06 : 0.38;
      const by = i === 0 ? 1.58 : 1.4 + (i % 2) * 0.09;
      const mat =
        spec.flowerTone === 'mixed'
          ? getFlowerMat(tones[i % 3])
          : getFlowerMat(spec.flowerTone);
      const bloom = new THREE.Mesh(unitSphere, mat);
      bloom.scale.set(0.22, 0.19, 0.22);
      bloom.position.set(Math.cos(a) * rad, by, Math.sin(a) * rad);
      fGroup.add(bloom);
    }

    return fGroup;
  };

  for (const pot of GARDEN_FLOWER_POTS) {
    group.add(buildGardenPot(pot));
  }

  // Ten lush 2-unit-wide flowering bushes in rose (#E8A0B4), cream (#F2E4C9), and lavender (#B8A6D9)
  for (const bed of GARDEN_FLOWER_BEDS) {
    const rand = seededRand(bed.seed * 73);
    const bedGroup = new THREE.Group();
    bedGroup.name = bed.id;
    bedGroup.position.set(bed.x, 0, bed.z);

    const shadow = new THREE.Mesh(contactPlane, materials.contactShadow);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    shadow.scale.set(bed.diameter * 1.25, bed.diameter * 1.25, 1);
    bedGroup.add(shadow);

    // Central + 3 side foliage domes totaling ~2.0 units diameter
    const mainShrub = new THREE.Mesh(canopyGeo, materials.foliagePrimary);
    mainShrub.position.set(0, 0.62, 0);
    mainShrub.scale.set(0.86, 0.68, 0.86);
    mainShrub.castShadow = true;
    mainShrub.receiveShadow = true;
    bedGroup.add(mainShrub);

    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + rand();
      const dist = 0.44;
      const shrub = new THREE.Mesh(
        canopyGeo,
        i % 2 === 0 ? materials.foliageLight : materials.foliagePrimary,
      );
      shrub.position.set(Math.cos(a) * dist, 0.46, Math.sin(a) * dist);
      shrub.scale.set(0.56, 0.48, 0.56);
      shrub.castShadow = true;
      shrub.receiveShadow = true;
      bedGroup.add(shrub);
    }

    const secondaryTones: Array<'rose' | 'cream' | 'lavender'> = ['rose', 'cream', 'lavender'];
    for (let b = 0; b < 9; b++) {
      const a = (b / 9) * Math.PI * 2 + rand() * 0.35;
      const r = 0.22 + rand() * 0.62;
      const tone = b < 5 ? bed.primaryTone : secondaryTones[b % 3];
      const blossom = new THREE.Mesh(unitSphere, getFlowerMat(tone));
      blossom.scale.set(0.21, 0.18, 0.21);
      blossom.position.set(Math.cos(a) * r, 0.74 + rand() * 0.4, Math.sin(a) * r);
      bedGroup.add(blossom);
    }

    group.add(bedGroup);
  }

  // Instanced soft garden grass tufts across open 48x48 lawn patches
  const blockedRects = [
    ...GARDEN_PATHS,
    ...GARDEN_PONDS.map((p) => getFootprintRect(p.id, p.x, p.z, p.width, p.depth, 0, 1.0)),
    ...GARDEN_PAVILIONS.map((pv) => getFootprintRect(pv.id, pv.x, pv.z, pv.size, pv.size, 0, 1.0)),
    ...GARDEN_BENCHES.map((b) =>
      getFootprintRect(
        b.id,
        b.x,
        b.z,
        GARDEN_CONFIG.benchLength,
        GARDEN_CONFIG.benchDepth,
        b.rotationY,
        0.5,
      ),
    ),
  ];

  const gRand = seededRand(6123);
  const tufts: Array<{ x: number; z: number; rot: number; sx: number; sy: number; col: number }> = [];
  const tuftColors = [0x7eb668, 0x89c073, 0x72ab5d, 0x8ec477];

  let tries = 0;
  while (tufts.length < 160 && tries < 1200) {
    tries++;
    const x = minX + 1.2 + gRand() * (size - 2.4);
    const z = minZ + 1.2 + gRand() * (size - 2.4);
    let blocked = false;
    for (const r of blockedRects) {
      if (circleOverlapsRect(x, z, 0.6, r)) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;
    tufts.push({
      x,
      z,
      rot: gRand() * Math.PI * 2,
      sx: 0.8 + gRand() * 0.4,
      sy: 0.6 + gRand() * 0.4,
      col: tuftColors[Math.floor(gRand() * tuftColors.length)],
    });
  }

  const grassInst = new THREE.InstancedMesh(grassGeo, materials.grassBlade, tufts.length);
  grassInst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const colorObj = new THREE.Color();
  tufts.forEach((t, idx) => {
    dummy.position.set(t.x, 0, t.z);
    dummy.rotation.set(0, t.rot, 0);
    dummy.scale.set(t.sx, t.sy, t.sx);
    dummy.updateMatrix();
    grassInst.setMatrixAt(idx, dummy.matrix);
    colorObj.setHex(t.col);
    grassInst.setColorAt(idx, colorObj);
  });
  grassInst.instanceMatrix.needsUpdate = true;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  grassInst.computeBoundingSphere();
  group.add(grassInst);

  // Subtle tranquil water ripple animation
  const update = (elapsed: number) => {
    for (let i = 0; i < pondWaterMeshes.length; i++) {
      pondWaterMeshes[i].position.y = 0.34 + Math.sin(elapsed * 1.6 + i * 1.4) * 0.01;
    }
    for (let i = 0; i < pondRipples.length; i++) {
      const phase = (elapsed * 0.32 + i * 0.27) % 1;
      const scale = 0.75 + phase * 2.1;
      pondRipples[i].scale.set(scale, 1, scale);
    }
  };

  update(0.6);

  return { group, disposables, extraMaterials, update };
}
