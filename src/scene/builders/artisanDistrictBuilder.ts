import * as THREE from 'three';
import {
  ARTISAN_CONFIG,
  ARTISAN_WORKSHOPS,
  ARTISAN_STALLS,
  OUTDOOR_WORKSHOPS,
  ARTISAN_LANTERNS,
  ARTISAN_FLOWER_POTS,
  ARTISAN_TREES,
  ARTISAN_BUSHES,
  type WorkshopSpec,
  type ArtisanStallSpec,
  type OutdoorWorkshopSpec,
} from '../artisanLayout';
import { getFootprintRect, circleOverlapsRect, type FlowerPotSpec } from '../layout';
import { PALETTE } from '../palette';
import type { MaterialLibrary } from '../materials';

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface ArtisanDistrictBuildResult {
  group: THREE.Group;
  disposables: THREE.BufferGeometry[];
  extraMaterials: THREE.Material[];
  update: (elapsed: number) => void;
}

interface SmokeParticle {
  mesh: THREE.Mesh;
  material: THREE.MeshStandardMaterial;
  phaseOffset: number;
  driftSign: number;
}

function createGableWallTriangle(width: number, roofHeight: number): THREE.ExtrudeGeometry {
  const halfW = width * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-halfW, 0);
  shape.lineTo(0, roofHeight - 0.14);
  shape.lineTo(halfW, 0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.24,
    bevelEnabled: false,
  });
  geo.translate(0, 0, -0.12);
  return geo;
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
    const h = 0.46 + (i % 2) * 0.1;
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
 * Builds the entire Quartier des Artisans directly east of the Central Plaza (x >= 40),
 * connected seamlessly to the existing 4-unit eastern stone path.
 */
export function buildArtisanDistrict(materials: MaterialLibrary): ArtisanDistrictBuildResult {
  const group = new THREE.Group();
  group.name = 'ArtisanDistrict';
  const disposables: THREE.BufferGeometry[] = [];
  const extraMaterials: THREE.Material[] = [];

  // Dedicated lightweight accent materials for the forge ember & translucent smoke puffs
  const emberMat = new THREE.MeshStandardMaterial({
    color: 0xf2c572,
    emissive: new THREE.Color(PALETTE.lanternGold),
    emissiveIntensity: 1.4,
    roughness: 0.4,
    metalness: 0.0,
  });
  extraMaterials.push(emberMat);

  // Shared reusable primitive geometries
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const unitCyl = new THREE.CylinderGeometry(1, 1, 1, 10);
  const unitSphere = new THREE.SphereGeometry(1, 10, 8);
  const contactPlane = new THREE.PlaneGeometry(1, 1);
  const hexCyl = new THREE.CylinderGeometry(0.24, 0.18, 0.52, 6);
  const hexCap = new THREE.ConeGeometry(0.32, 0.28, 6);
  const scallopGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.08, 8);
  scallopGeo.rotateX(Math.PI / 2);

  // Curved lantern bracket
  const bracketCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 3.3, 0),
    new THREE.Vector3(0.45, 3.72, 0),
    new THREE.Vector3(0.95, 3.65, 0),
    new THREE.Vector3(1.05, 3.42, 0),
  ]);
  const bracketGeo = new THREE.TubeGeometry(bracketCurve, 12, 0.055, 6, false);

  // Sculpted amphora / pottery vase LatheGeometry
  const amphoraGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.18, 0.0),
      new THREE.Vector2(0.28, 0.28),
      new THREE.Vector2(0.24, 0.52),
      new THREE.Vector2(0.12, 0.68),
      new THREE.Vector2(0.17, 0.78),
      new THREE.Vector2(0.13, 0.8),
      new THREE.Vector2(0.0, 0.76),
    ],
    14,
  );

  // Sculpted domed pottery kiln LatheGeometry
  const kilnGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(1.18, 0.0),
      new THREE.Vector2(1.16, 0.75),
      new THREE.Vector2(0.95, 1.45),
      new THREE.Vector2(0.54, 1.95),
      new THREE.Vector2(0.28, 2.38),
      new THREE.Vector2(0.32, 2.52),
      new THREE.Vector2(0.0, 2.52),
    ],
    16,
  );

  // Flower planter LatheGeometry
  const potGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.3, 0.0),
      new THREE.Vector2(0.38, 0.46),
      new THREE.Vector2(0.45, 0.56),
      new THREE.Vector2(0.45, 0.66),
      new THREE.Vector2(0.36, 0.66),
      new THREE.Vector2(0.32, 0.54),
      new THREE.Vector2(0.0, 0.54),
    ],
    14,
  );

  // Tree trunk, branch, canopy & grass tuft geometries
  const trunkGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.74, 0.0),
      new THREE.Vector2(0.55, 0.45),
      new THREE.Vector2(0.45, 1.35),
      new THREE.Vector2(0.36, 2.55),
      new THREE.Vector2(0.27, 3.5),
      new THREE.Vector2(0.0, 3.6),
    ],
    12,
  );
  const branchGeo = new THREE.CylinderGeometry(0.14, 0.24, 1.7, 8);
  const canopyGeo = new THREE.IcosahedronGeometry(1.0, 2);
  const blossomGeo = new THREE.SphereGeometry(0.14, 6, 6);
  const smokeGeo = new THREE.SphereGeometry(0.48, 8, 6);
  const grassGeo = createGrassTuftGeometry();

  disposables.push(
    unitBox,
    unitCyl,
    unitSphere,
    contactPlane,
    hexCyl,
    hexCap,
    scallopGeo,
    bracketGeo,
    amphoraGeo,
    kilnGeo,
    potGeo,
    trunkGeo,
    branchGeo,
    canopyGeo,
    blossomGeo,
    smokeGeo,
    grassGeo,
  );

  // ---------------------------------------------------------------------------
  // 1. East Meadow Terrain Extension & Seamless Road Link from x = 40
  // ---------------------------------------------------------------------------
  const {
    terrainMinX,
    terrainMaxX,
    terrainHalfZ,
    roadStartX,
    roadEndX,
    roadWidth,
    squareMinX,
    squareMaxX,
    squareMinZ,
    squareMaxZ,
  } = ARTISAN_CONFIG;

  const extW = terrainMaxX - terrainMinX; // 62
  const extD = terrainHalfZ * 2; // 68
  const extCenterX = (terrainMinX + terrainMaxX) * 0.5; // 71

  const extMeadowGeo = new THREE.BoxGeometry(extW, 0.24, extD);
  disposables.push(extMeadowGeo);
  const extMeadow = new THREE.Mesh(extMeadowGeo, materials.meadow);
  extMeadow.position.set(extCenterX, -0.12, 0);
  extMeadow.receiveShadow = true;
  extMeadow.name = 'ArtisanTerrainMeadow';
  group.add(extMeadow);

  // Subtle green rim along North, South, and East perimeter (West merges flush at x = 40)
  const rimNSGeo = new THREE.BoxGeometry(extW + 0.7, 0.09, 0.7);
  const rimEGeo = new THREE.BoxGeometry(0.7, 0.09, extD + 0.7);
  disposables.push(rimNSGeo, rimEGeo);
  for (const sign of [-1, 1]) {
    const rimNS = new THREE.Mesh(rimNSGeo, materials.foliageDeep);
    rimNS.position.set(extCenterX, -0.03, sign * terrainHalfZ);
    rimNS.receiveShadow = true;
    group.add(rimNS);
  }
  const rimEast = new THREE.Mesh(rimEGeo, materials.foliageDeep);
  rimEast.position.set(terrainMaxX, -0.03, 0);
  rimEast.receiveShadow = true;
  group.add(rimEast);

  // Main East-West 4-unit stone road continuing flush from existing path at x = 40
  const roadWestLen = squareMinX - roadStartX; // 16 units (40 -> 56)
  const roadWestGeo = new THREE.BoxGeometry(roadWestLen, 0.08, roadWidth);
  const roadWestCurbGeo = new THREE.BoxGeometry(roadWestLen, 0.11, 0.28);
  disposables.push(roadWestGeo, roadWestCurbGeo);

  const roadWest = new THREE.Mesh(roadWestGeo, materials.pathCobbleEW);
  roadWest.position.set(roadStartX + roadWestLen * 0.5, 0.02, 0);
  roadWest.receiveShadow = true;
  roadWest.name = 'ArtisanConnectorRoad';
  group.add(roadWest);

  for (const edge of [-1, 1]) {
    const curb = new THREE.Mesh(roadWestCurbGeo, materials.stoneBeige);
    curb.position.set(roadStartX + roadWestLen * 0.5, 0.045, edge * (roadWidth * 0.5 + 0.12));
    curb.receiveShadow = true;
    curb.castShadow = true;
    group.add(curb);
  }

  // Eastern tail road from Artisan Square (x = 80 -> 90)
  const roadEastLen = roadEndX - squareMaxX; // 10 units
  const roadEastGeo = new THREE.BoxGeometry(roadEastLen, 0.08, roadWidth);
  const roadEastCurbGeo = new THREE.BoxGeometry(roadEastLen, 0.11, 0.28);
  disposables.push(roadEastGeo, roadEastCurbGeo);

  const roadEast = new THREE.Mesh(roadEastGeo, materials.pathCobbleEW);
  roadEast.position.set(squareMaxX + roadEastLen * 0.5, 0.02, 0);
  roadEast.receiveShadow = true;
  group.add(roadEast);

  for (const edge of [-1, 1]) {
    const curb = new THREE.Mesh(roadEastCurbGeo, materials.stoneBeige);
    curb.position.set(squareMaxX + roadEastLen * 0.5, 0.045, edge * (roadWidth * 0.5 + 0.12));
    curb.receiveShadow = true;
    curb.castShadow = true;
    group.add(curb);
  }

  // Central Artisan cobbled square (24 x 18 units: x in [56, 80], z in [-9, 9])
  const sqW = squareMaxX - squareMinX;
  const sqD = squareMaxZ - squareMinZ;
  const sqCenterX = (squareMinX + squareMaxX) * 0.5;
  const sqGeo = new THREE.BoxGeometry(sqW, 0.1, sqD);
  disposables.push(sqGeo);
  const artisanSquare = new THREE.Mesh(sqGeo, materials.plazaCobble);
  artisanSquare.position.set(sqCenterX, 0.02, 0);
  artisanSquare.receiveShadow = true;
  artisanSquare.name = 'ArtisanCourtyard';
  group.add(artisanSquare);

  // Subtle stone curbs along the artisan square border (leaving openings for roads)
  const sqSideCurbX = new THREE.BoxGeometry(sqW, 0.12, 0.36);
  const sqSideCurbZ = new THREE.BoxGeometry(0.36, 0.12, (sqD - roadWidth) * 0.5);
  disposables.push(sqSideCurbX, sqSideCurbZ);
  for (const sz of [-1, 1]) {
    const cNS = new THREE.Mesh(sqSideCurbX, materials.stoneTrim);
    cNS.position.set(sqCenterX, 0.06, sz * squareMaxZ);
    cNS.receiveShadow = true;
    cNS.castShadow = true;
    group.add(cNS);
  }
  for (const sx of [squareMinX, squareMaxX]) {
    for (const sz of [-1, 1]) {
      const cEW = new THREE.Mesh(sqSideCurbZ, materials.stoneTrim);
      cEW.position.set(sx, 0.06, sz * (roadWidth * 0.5 + (sqD - roadWidth) * 0.25));
      cEW.receiveShadow = true;
      cEW.castShadow = true;
      group.add(cEW);
    }
  }

  // Short stone walkway spurs linking each of the 4 workshops directly to the Artisan Square
  const spurGeo = new THREE.BoxGeometry(3.2, 0.07, 3.6);
  disposables.push(spurGeo);
  for (const w of ARTISAN_WORKSHOPS) {
    const spurZ = w.z < 0 ? -10.6 : 10.6;
    const spur = new THREE.Mesh(spurGeo, materials.pathCobbleNS);
    spur.position.set(w.x, 0.015, spurZ);
    spur.receiveShadow = true;
    group.add(spur);
  }

  // Welcoming timber-and-stone village archway framing the road transition at x = 42.6
  const archGroup = new THREE.Group();
  archGroup.position.set(42.6, 0, 0);
  for (const sz of [-2.45, 2.45]) {
    const base = new THREE.Mesh(unitBox, materials.stoneTrim);
    base.scale.set(0.68, 0.9, 0.68);
    base.position.set(0, 0.45, sz);
    base.castShadow = true;
    base.receiveShadow = true;
    archGroup.add(base);

    const post = new THREE.Mesh(unitBox, materials.woodTimber);
    post.scale.set(0.32, 3.7, 0.32);
    post.position.set(0, 2.6, sz);
    post.castShadow = true;
    archGroup.add(post);

    const brace = new THREE.Mesh(unitBox, materials.woodDark);
    brace.scale.set(0.22, 1.15, 0.22);
    brace.position.set(0, 3.85, sz * 0.78);
    brace.rotation.x = sz > 0 ? 0.65 : -0.65;
    archGroup.add(brace);
  }
  const crossBeam = new THREE.Mesh(unitBox, materials.woodTimber);
  crossBeam.scale.set(0.38, 0.34, 5.8);
  crossBeam.position.set(0, 4.42, 0);
  crossBeam.castShadow = true;
  archGroup.add(crossBeam);

  // Small lavender pitched shingle cap on top of the entrance beam
  for (const sx of [-1, 1]) {
    const cap = new THREE.Mesh(unitBox, materials.roofByTone.lavender);
    cap.scale.set(0.85, 0.14, 6.0);
    cap.position.set(sx * 0.36, 4.74, 0);
    cap.rotation.z = -sx * 0.42;
    cap.castShadow = true;
    archGroup.add(cap);
  }
  // Hanging gilded emblem plaque in the center of the archway
  const emblem = new THREE.Mesh(unitBox, materials.lanternGold);
  emblem.scale.set(0.12, 0.55, 1.45);
  emblem.position.set(0, 3.92, 0);
  archGroup.add(emblem);
  group.add(archGroup);

  // ---------------------------------------------------------------------------
  // 2. Four Identifiable 8 x 6 Workshops (Menuiserie, Forge, Tissage, Poterie)
  // ---------------------------------------------------------------------------
  const smokeParticles: SmokeParticle[] = [];
  const chimneyTopWorld = new THREE.Vector3();

  const buildWorkshop = (spec: WorkshopSpec): THREE.Group => {
    const wGroup = new THREE.Group();
    wGroup.name = spec.id;
    wGroup.position.set(spec.x, 0, spec.z);
    wGroup.rotation.y = spec.rotationY;

    const { width, depth, wallHeight, roofHeight, roofTone, craft } = spec;
    const roofMat = materials.roofByTone[roofTone];

    // Grounding contact shadow
    const shadow = new THREE.Mesh(contactPlane, materials.contactShadow);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    shadow.scale.set(width * 1.24, depth * 1.28, 1);
    wGroup.add(shadow);

    // Stone foundation plinth
    const plinthH = 0.62;
    const plinth = new THREE.Mesh(unitBox, materials.stoneDark);
    plinth.scale.set(width + 0.32, plinthH, depth + 0.32);
    plinth.position.y = plinthH * 0.5;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    wGroup.add(plinth);

    // Main stone-plaster walls (#D9C8A8)
    const wall = new THREE.Mesh(unitBox, materials.facadeStone);
    wall.scale.set(width, wallHeight, depth);
    wall.position.y = plinthH + wallHeight * 0.5;
    wall.castShadow = true;
    wall.receiveShadow = true;
    wGroup.add(wall);

    const topWallY = plinthH + wallHeight;
    const beamT = 0.2;

    const addBeam = (
      x: number,
      y: number,
      z: number,
      sx: number,
      sy: number,
      sz: number,
      rotZ = 0,
    ) => {
      const b = new THREE.Mesh(unitBox, materials.woodTimber);
      b.position.set(x, y, z);
      b.scale.set(sx, sy, sz);
      b.rotation.z = rotZ;
      b.castShadow = true;
      b.receiveShadow = true;
      wGroup.add(b);
    };

    // Half-timbered belts (#7A5236)
    for (const beltY of [plinthH + 0.08, plinthH + wallHeight * 0.52, topWallY - 0.08]) {
      addBeam(0, beltY, depth * 0.5 + 0.04, width + 0.22, 0.22, beamT);
      addBeam(0, beltY, -depth * 0.5 - 0.04, width + 0.22, 0.22, beamT);
      addBeam(width * 0.5 + 0.04, beltY, 0, beamT, 0.22, depth + 0.22);
      addBeam(-width * 0.5 - 0.04, beltY, 0, beamT, 0.22, depth + 0.22);
    }

    // Vertical timber posts & corner diagonal braces
    for (const fx of [-0.5, -0.17, 0.17, 0.5]) {
      addBeam(fx * width, plinthH + wallHeight * 0.5, depth * 0.5 + 0.04, beamT, wallHeight, beamT);
      addBeam(
        fx * width,
        plinthH + wallHeight * 0.5,
        -depth * 0.5 - 0.04,
        beamT,
        wallHeight,
        beamT,
      );
    }
    for (const fz of [-0.5, 0, 0.5]) {
      addBeam(
        width * 0.5 + 0.04,
        plinthH + wallHeight * 0.5,
        fz * depth,
        beamT,
        wallHeight,
        beamT,
      );
      addBeam(
        -width * 0.5 - 0.04,
        plinthH + wallHeight * 0.5,
        fz * depth,
        beamT,
        wallHeight,
        beamT,
      );
    }
    for (const sz of [-1, 1]) {
      addBeam(
        -width * 0.34,
        plinthH + wallHeight * 0.76,
        sz * (depth * 0.5 + 0.05),
        0.15,
        wallHeight * 0.42,
        0.15,
        0.52,
      );
      addBeam(
        width * 0.34,
        plinthH + wallHeight * 0.76,
        sz * (depth * 0.5 + 0.05),
        0.15,
        wallHeight * 0.42,
        0.15,
        -0.52,
      );
    }

    // Framed doorway facing +Z (toward Artisan Square)
    const doorW = 1.38;
    const doorH = 2.25;
    const doorZ = depth * 0.5 + 0.07;

    const step = new THREE.Mesh(unitBox, materials.stoneTrim);
    step.scale.set(doorW + 0.65, 0.22, 0.7);
    step.position.set(0, 0.11, depth * 0.5 + 0.32);
    step.receiveShadow = true;
    wGroup.add(step);

    const doorFrame = new THREE.Mesh(unitBox, materials.woodDark);
    doorFrame.scale.set(doorW + 0.3, doorH + 0.2, 0.22);
    doorFrame.position.set(0, plinthH * 0.35 + doorH * 0.5, doorZ);
    wGroup.add(doorFrame);

    const doorLeaf = new THREE.Mesh(unitBox, materials.woodWarm);
    doorLeaf.scale.set(doorW, doorH, 0.1);
    doorLeaf.position.set(0, plinthH * 0.35 + doorH * 0.5, doorZ + 0.07);
    wGroup.add(doorLeaf);

    const porchRoof = new THREE.Mesh(unitBox, roofMat);
    porchRoof.scale.set(doorW + 0.95, 0.16, 0.95);
    porchRoof.position.set(0, plinthH * 0.35 + doorH + 0.26, doorZ + 0.36);
    porchRoof.rotation.x = 0.26;
    porchRoof.castShadow = true;
    wGroup.add(porchRoof);

    // Multi-pane windows with shutters
    const addWindow = (x: number, y: number, z: number, rotY: number, w = 1.0, h = 1.08) => {
      const wg = new THREE.Group();
      wg.position.set(x, y, z);
      wg.rotation.y = rotY;

      const f = new THREE.Mesh(unitBox, materials.woodTimber);
      f.scale.set(w + 0.2, h + 0.2, 0.14);
      wg.add(f);

      const p = new THREE.Mesh(unitBox, materials.windowWarm);
      p.scale.set(w, h, 0.08);
      p.position.z = 0.05;
      wg.add(p);

      const sill = new THREE.Mesh(unitBox, materials.stoneTrim);
      sill.scale.set(w + 0.34, 0.14, 0.26);
      sill.position.set(0, -h * 0.5 - 0.1, 0.08);
      wg.add(sill);

      for (const s of [-1, 1]) {
        const sh = new THREE.Mesh(unitBox, materials.woodWarm);
        sh.scale.set(w * 0.34, h + 0.06, 0.07);
        sh.position.set(s * (w * 0.5 + w * 0.2), 0, 0.06);
        sh.rotation.y = -s * 0.16;
        wg.add(sh);
      }
      wGroup.add(wg);
    };

    const winY = plinthH + wallHeight * 0.44;
    addWindow(-width * 0.32, winY, depth * 0.5 + 0.05, 0);
    addWindow(width * 0.32, winY, depth * 0.5 + 0.05, 0);
    addWindow(0, plinthH + wallHeight * 0.72, -depth * 0.5 - 0.05, Math.PI, 1.15, 1.1);
    addWindow(width * 0.5 + 0.05, plinthH + wallHeight * 0.65, 0, Math.PI / 2);
    addWindow(-width * 0.5 - 0.05, plinthH + wallHeight * 0.65, 0, -Math.PI / 2);

    // Exposed half-timbered gable walls + overhanging twin sloped shingle roof
    const gableGeo = createGableWallTriangle(width, roofHeight);
    disposables.push(gableGeo);
    for (const sz of [-1, 1]) {
      const gable = new THREE.Mesh(gableGeo, materials.facadeStone);
      gable.position.set(0, topWallY - 0.04, sz * (depth * 0.5 - 0.1));
      gable.castShadow = true;
      gable.receiveShadow = true;
      wGroup.add(gable);

      const gz = sz * (depth * 0.5 + 0.04);
      addBeam(0, topWallY + roofHeight * 0.44, gz, 0.18, roofHeight * 0.82, 0.16);
      addBeam(-width * 0.18, topWallY + roofHeight * 0.24, gz, 0.14, roofHeight * 0.48, 0.14, 0.46);
      addBeam(width * 0.18, topWallY + roofHeight * 0.24, gz, 0.14, roofHeight * 0.48, 0.14, -0.46);
      addWindow(0, topWallY + roofHeight * 0.36, sz * (depth * 0.5 + 0.05), sz > 0 ? 0 : Math.PI, 0.72, 0.76);
    }

    const overhangX = 0.76;
    const overhangZ = 0.68;
    const halfSpan = width * 0.5 + overhangX;
    const slopeLen = Math.hypot(halfSpan, roofHeight) + 0.18;
    const slopeAngle = Math.atan2(roofHeight, halfSpan);
    const roofDepthTotal = depth + overhangZ * 2;

    for (const sx of [-1, 1]) {
      const slab = new THREE.Mesh(unitBox, roofMat);
      slab.scale.set(slopeLen, 0.26, roofDepthTotal);
      slab.position.set(sx * (halfSpan * 0.5), topWallY + roofHeight * 0.5 - 0.05, 0);
      slab.rotation.z = -sx * slopeAngle;
      slab.castShadow = true;
      slab.receiveShadow = true;
      wGroup.add(slab);
    }

    const ridge = new THREE.Mesh(unitBox, materials.woodDark);
    ridge.scale.set(0.34, 0.3, roofDepthTotal + 0.12);
    ridge.position.set(0, topWallY + roofHeight + 0.02, 0);
    ridge.castShadow = true;
    wGroup.add(ridge);

    for (const sz of [-1, 1]) {
      for (const sx of [-1, 1]) {
        const barge = new THREE.Mesh(unitBox, materials.woodDark);
        barge.scale.set(slopeLen, 0.2, 0.2);
        barge.position.set(
          sx * (halfSpan * 0.5),
          topWallY + roofHeight * 0.5 - 0.1,
          sz * (depth * 0.5 + overhangZ),
        );
        barge.rotation.z = -sx * slopeAngle;
        wGroup.add(barge);
      }
    }

    // Hanging guild signboard arm on front-right facade
    const signBracket = new THREE.Mesh(unitBox, materials.ironDark);
    signBracket.scale.set(0.1, 0.08, 1.05);
    signBracket.position.set(width * 0.36, plinthH + wallHeight * 0.74, depth * 0.5 + 0.52);
    wGroup.add(signBracket);

    const signPlaque = new THREE.Mesh(unitBox, materials.woodWarm);
    signPlaque.scale.set(0.12, 0.62, 0.82);
    signPlaque.position.set(width * 0.36, plinthH + wallHeight * 0.74 - 0.36, depth * 0.5 + 0.68);
    signPlaque.castShadow = true;
    wGroup.add(signPlaque);

    // -------------------------------------------------------------------------
    // Craft-Specific Identifiable Architectural Details
    // -------------------------------------------------------------------------
    if (craft === 'menuiserie') {
      // Stacked lumber planks & logs under side shelter on +X wall
      for (let i = 0; i < 4; i++) {
        const log = new THREE.Mesh(unitCyl, i % 2 === 0 ? materials.woodTimber : materials.woodWarm);
        log.rotation.x = Math.PI / 2;
        log.scale.set(0.24, 3.2, 0.24);
        log.position.set(width * 0.5 + 0.45 + (i % 2) * 0.42, 0.25 + Math.floor(i / 2) * 0.42, 0.2);
        log.castShadow = true;
        wGroup.add(log);
      }
      // Leaning sawn planks by front-left wall
      for (let p = 0; p < 3; p++) {
        const plank = new THREE.Mesh(unitBox, materials.woodWarm);
        plank.scale.set(0.22, 2.3, 0.08);
        plank.position.set(-width * 0.38 + p * 0.26, 1.15, depth * 0.5 + 0.32);
        plank.rotation.x = -0.18;
        plank.castShadow = true;
        wGroup.add(plank);
      }
      // Guild sign emblem: gilded wooden mallet/square
      const mark = new THREE.Mesh(unitBox, materials.lanternGold);
      mark.scale.set(0.16, 0.28, 0.44);
      mark.position.set(width * 0.36, plinthH + wallHeight * 0.74 - 0.36, depth * 0.5 + 0.68);
      wGroup.add(mark);
    } else if (craft === 'forge') {
      // Prominent stone forge hearth + tall chimney with dark flue + 5 transparent smoke puffs
      const chimX = width * 0.34;
      const chimZ = -depth * 0.18;

      // Exterior stone forge hearth box on +X wall
      const hearth = new THREE.Mesh(unitBox, materials.stoneDark);
      hearth.scale.set(1.5, 2.2, 2.3);
      hearth.position.set(width * 0.5 + 0.65, 1.1, 0);
      hearth.castShadow = true;
      hearth.receiveShadow = true;
      wGroup.add(hearth);

      // Glowing warm forge ember opening
      const ember = new THREE.Mesh(unitBox, emberMat);
      ember.scale.set(0.28, 0.65, 1.05);
      ember.position.set(width * 0.5 + 1.32, 1.05, 0);
      wGroup.add(ember);

      // Tall heavy stone chimney rising above the roof
      const chimBaseY = topWallY + 0.3;
      const chimH = roofHeight + 2.1;
      const chimShaft = new THREE.Mesh(unitBox, materials.stoneDark);
      chimShaft.scale.set(1.38, chimH, 1.38);
      chimShaft.position.set(chimX, chimBaseY + chimH * 0.5, chimZ);
      chimShaft.castShadow = true;
      chimShaft.receiveShadow = true;
      wGroup.add(chimShaft);

      const chimTrim = new THREE.Mesh(unitBox, materials.stoneTrim);
      chimTrim.scale.set(1.65, 0.3, 1.65);
      chimTrim.position.set(chimX, chimBaseY + chimH + 0.1, chimZ);
      chimTrim.castShadow = true;
      wGroup.add(chimTrim);

      const chimFlue = new THREE.Mesh(unitBox, materials.ironDark);
      chimFlue.scale.set(0.86, 0.2, 0.86);
      chimFlue.position.set(chimX, chimBaseY + chimH + 0.24, chimZ);
      wGroup.add(chimFlue);

      // Record world-space chimney mouth for the 5 transparent rising smoke particles
      chimneyTopWorld.set(spec.x + chimX, chimBaseY + chimH + 0.55, spec.z + chimZ);

      // Dark iron anvil on oak stump & quench barrel beside the front door
      const stump = new THREE.Mesh(unitCyl, materials.woodTimber);
      stump.scale.set(0.36, 0.62, 0.36);
      stump.position.set(-width * 0.24, 0.31, depth * 0.5 + 0.95);
      stump.castShadow = true;
      wGroup.add(stump);

      const anvilBody = new THREE.Mesh(unitBox, materials.ironDark);
      anvilBody.scale.set(0.75, 0.3, 0.36);
      anvilBody.position.set(-width * 0.24, 0.78, depth * 0.5 + 0.95);
      anvilBody.castShadow = true;
      wGroup.add(anvilBody);

      const barrel = new THREE.Mesh(unitCyl, materials.woodDark);
      barrel.scale.set(0.34, 0.78, 0.34);
      barrel.position.set(-width * 0.42, 0.39, depth * 0.5 + 0.82);
      barrel.castShadow = true;
      wGroup.add(barrel);

      // Guild sign emblem: dark iron anvil shape
      const mark = new THREE.Mesh(unitBox, materials.ironDark);
      mark.scale.set(0.16, 0.24, 0.46);
      mark.position.set(width * 0.36, plinthH + wallHeight * 0.74 - 0.36, depth * 0.5 + 0.68);
      wGroup.add(mark);
    } else if (craft === 'tissage') {
      // Wooden outdoor dyed-fabric drying rack draped with lavender, rose, and cream textiles
      const rackX = -width * 0.5 - 0.95;
      for (const rz of [-1.2, 1.2]) {
        const post = new THREE.Mesh(unitBox, materials.woodTimber);
        post.scale.set(0.14, 2.2, 0.14);
        post.position.set(rackX, 1.1, rz);
        post.castShadow = true;
        wGroup.add(post);
      }
      const bar = new THREE.Mesh(unitBox, materials.woodWarm);
      bar.scale.set(0.12, 0.12, 2.7);
      bar.position.set(rackX, 2.1, 0);
      wGroup.add(bar);

      const bannerMats = [
        materials.roofByTone.lavender,
        materials.roofByTone.rose,
        materials.creamCloth,
      ];
      for (let i = 0; i < 3; i++) {
        const cloth = new THREE.Mesh(unitBox, bannerMats[i]);
        cloth.scale.set(0.14, 1.45, 0.65);
        cloth.position.set(rackX, 1.35, (i - 1) * 0.78);
        cloth.castShadow = true;
        wGroup.add(cloth);
      }

      // Rolled cloth bolts stacked beside the front door
      for (let i = 0; i < 3; i++) {
        const bolt = new THREE.Mesh(unitCyl, bannerMats[i]);
        bolt.rotation.z = Math.PI / 2;
        bolt.scale.set(0.18, 0.9, 0.18);
        bolt.position.set(
          -width * 0.26,
          0.22 + (i === 2 ? 0.3 : 0),
          depth * 0.5 + 0.68 + (i === 1 ? 0.36 : i === 2 ? 0.18 : 0),
        );
        bolt.castShadow = true;
        wGroup.add(bolt);
      }
      // Guild sign emblem: lavender textile swatch
      const mark = new THREE.Mesh(unitBox, materials.roofByTone.lavender);
      mark.scale.set(0.16, 0.32, 0.44);
      mark.position.set(width * 0.36, plinthH + wallHeight * 0.74 - 0.36, depth * 0.5 + 0.68);
      wGroup.add(mark);
    } else if (craft === 'poterie') {
      // Sculpted domed clay kiln on +X side wall
      const kiln = new THREE.Mesh(kilnGeo, materials.terracotta);
      kiln.position.set(width * 0.5 + 1.05, 0, -0.2);
      kiln.castShadow = true;
      kiln.receiveShadow = true;
      wGroup.add(kiln);

      const kilnMouth = new THREE.Mesh(unitBox, emberMat);
      kilnMouth.scale.set(0.55, 0.55, 0.2);
      kilnMouth.position.set(width * 0.5 + 1.05, 0.45, 0.85);
      wGroup.add(kilnMouth);

      // Display bench & terracotta/cream amphorae outside front facade
      const shelf = new THREE.Mesh(unitBox, materials.woodTimber);
      shelf.scale.set(2.1, 0.58, 0.68);
      shelf.position.set(-width * 0.25, 0.29, depth * 0.5 + 0.72);
      shelf.castShadow = true;
      wGroup.add(shelf);

      for (let i = 0; i < 4; i++) {
        const amph = new THREE.Mesh(
          amphoraGeo,
          i % 2 === 0 ? materials.terracotta : materials.creamCloth,
        );
        amph.scale.setScalar(0.85 + (i % 2) * 0.15);
        amph.position.set(-width * 0.25 - 0.72 + i * 0.48, 0.58, depth * 0.5 + 0.72);
        amph.castShadow = true;
        wGroup.add(amph);
      }
      // Guild sign emblem: cream vase silhouette
      const mark = new THREE.Mesh(unitCyl, materials.creamCloth);
      mark.scale.set(0.16, 0.38, 0.16);
      mark.position.set(width * 0.36, plinthH + wallHeight * 0.74 - 0.36, depth * 0.5 + 0.68);
      wGroup.add(mark);
    }

    return wGroup;
  };

  for (const w of ARTISAN_WORKSHOPS) {
    group.add(buildWorkshop(w));
  }

  // Create exactly 5 lightweight transparent smoke particles rising from the Forge chimney
  for (let i = 0; i < ARTISAN_CONFIG.forgeSmokeCount; i++) {
    const sMat = new THREE.MeshStandardMaterial({
      color: PALETTE.cream,
      transparent: true,
      opacity: 0.42,
      roughness: 1.0,
      metalness: 0.0,
      depthWrite: false,
    });
    extraMaterials.push(sMat);
    const mesh = new THREE.Mesh(smokeGeo, sMat);
    mesh.name = `forge-smoke-${i + 1}`;
    mesh.position.copy(chimneyTopWorld);
    group.add(mesh);
    smokeParticles.push({
      mesh,
      material: sMat,
      phaseOffset: i / ARTISAN_CONFIG.forgeSmokeCount,
      driftSign: i % 2 === 0 ? 1 : -1,
    });
  }

  // ---------------------------------------------------------------------------
  // 3. Three Artisan Market Stalls (Échoppes) with Wooden Counters & Signs
  // ---------------------------------------------------------------------------
  const buildArtisanStall = (spec: ArtisanStallSpec): THREE.Group => {
    const sGroup = new THREE.Group();
    sGroup.name = spec.id;
    sGroup.position.set(spec.x, 0.07, spec.z);
    sGroup.rotation.y = spec.rotationY;

    const { width, depth, awningTone, craft } = spec;
    const awningMat = awningTone === 'lavender' ? materials.awningLavender : materials.awningRose;

    const shadow = new THREE.Mesh(contactPlane, materials.contactShadow);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    shadow.scale.set(width * 1.25, depth * 1.35, 1);
    sGroup.add(shadow);

    // Wooden counter & tabletop (#7A5236)
    const counterH = 1.0;
    const counter = new THREE.Mesh(unitBox, materials.woodTimber);
    counter.scale.set(width - 0.16, counterH, depth * 0.56);
    counter.position.set(0, counterH * 0.5, depth * 0.15);
    counter.castShadow = true;
    counter.receiveShadow = true;
    sGroup.add(counter);

    const top = new THREE.Mesh(unitBox, materials.woodWarm);
    top.scale.set(width + 0.14, 0.14, depth * 0.72);
    top.position.set(0, counterH + 0.07, depth * 0.16);
    top.castShadow = true;
    sGroup.add(top);

    const cloth = new THREE.Mesh(unitBox, materials.creamCloth);
    cloth.scale.set(width * 0.7, 0.4, 0.05);
    cloth.position.set(0, counterH - 0.1, depth * 0.5);
    sGroup.add(cloth);

    // Corner timber posts
    const frontH = 2.55;
    const backH = 3.0;
    for (const [px, ph, pz] of [
      [-width * 0.46, frontH, depth * 0.42],
      [width * 0.46, frontH, depth * 0.42],
      [-width * 0.46, backH, -depth * 0.42],
      [width * 0.46, backH, -depth * 0.42],
    ] as Array<[number, number, number]>) {
      const post = new THREE.Mesh(unitBox, materials.woodDark);
      post.scale.set(0.15, ph, 0.15);
      post.position.set(px, ph * 0.5, pz);
      post.castShadow = true;
      sGroup.add(post);
    }

    // Sloped striped awning + scalloped valance
    const slope = Math.atan2(backH - frontH, depth);
    const awningD = Math.hypot(depth + 0.65, backH - frontH);
    const awning = new THREE.Mesh(unitBox, awningMat);
    awning.scale.set(width + 0.5, 0.1, awningD);
    awning.position.set(0, (frontH + backH) * 0.5 + 0.06, 0.06);
    awning.rotation.x = slope;
    awning.castShadow = true;
    sGroup.add(awning);

    for (let i = 0; i < 9; i++) {
      const sx = -width * 0.46 + (i / 8) * (width * 0.92);
      const sc = new THREE.Mesh(
        scallopGeo,
        i % 2 === 0
          ? awningTone === 'lavender'
            ? materials.roofByTone.lavender
            : materials.roofByTone.rose
          : materials.creamCloth,
      );
      sc.position.set(sx, frontH - 0.04, depth * 0.48 + 0.3);
      sGroup.add(sc);
    }

    // Prominent wooden signboard post beside each échoppe
    const signX = width * 0.5 + 0.42;
    const signPost = new THREE.Mesh(unitBox, materials.woodDark);
    signPost.scale.set(0.14, 2.35, 0.14);
    signPost.position.set(signX, 1.18, depth * 0.35);
    signPost.castShadow = true;
    sGroup.add(signPost);

    const signArm = new THREE.Mesh(unitBox, materials.woodTimber);
    signArm.scale.set(0.88, 0.1, 0.1);
    signArm.position.set(signX + 0.32, 2.22, depth * 0.35);
    sGroup.add(signArm);

    const signBoard = new THREE.Mesh(unitBox, materials.woodWarm);
    signBoard.scale.set(0.76, 0.54, 0.09);
    signBoard.position.set(signX + 0.34, 1.84, depth * 0.35);
    signBoard.castShadow = true;
    sGroup.add(signBoard);

    const signBorder = new THREE.Mesh(unitBox, materials.lanternGold);
    signBorder.scale.set(0.56, 0.34, 0.11);
    signBorder.position.set(signX + 0.34, 1.84, depth * 0.35);
    sGroup.add(signBorder);

    // Craft-specific wares displayed on the wooden counter
    const topY = counterH + 0.14;
    if (craft === 'menuiserie') {
      // Carved wooden boxes, round shield blanks & timber mallets
      for (let i = -1; i <= 1; i++) {
        const box = new THREE.Mesh(unitBox, i === 0 ? materials.woodWarm : materials.woodTimber);
        box.scale.set(0.85, 0.38, 0.62);
        box.position.set(i * 1.15, topY + 0.19, depth * 0.16);
        box.castShadow = true;
        sGroup.add(box);
      }
      const wheel = new THREE.Mesh(unitCyl, materials.woodDark);
      wheel.rotation.x = Math.PI / 2;
      wheel.scale.set(0.45, 0.12, 0.45);
      wheel.position.set(-width * 0.54, 0.48, depth * 0.2);
      wheel.castShadow = true;
      sGroup.add(wheel);
    } else if (craft === 'tissage') {
      // Stacked lavender, rose, and cream fabric rolls
      const clothMats = [
        materials.roofByTone.lavender,
        materials.roofByTone.rose,
        materials.creamCloth,
      ];
      for (let i = -1; i <= 1; i++) {
        for (let r = 0; r < 2; r++) {
          const roll = new THREE.Mesh(unitCyl, clothMats[(i + 1 + r) % 3]);
          roll.rotation.z = Math.PI / 2;
          roll.scale.set(0.16, 0.92, 0.16);
          roll.position.set(i * 1.15, topY + 0.17 + r * 0.26, depth * 0.16 + (r - 0.5) * 0.14);
          roll.castShadow = true;
          sGroup.add(roll);
        }
      }
    } else {
      // Terracotta & cream pottery vessels & bowls
      for (let i = 0; i < 6; i++) {
        const v = new THREE.Mesh(
          amphoraGeo,
          i % 2 === 0 ? materials.terracotta : materials.creamCloth,
        );
        v.scale.setScalar(0.68 + (i % 3) * 0.12);
        v.position.set(-1.35 + i * 0.54, topY, depth * 0.16 + (i % 2 === 0 ? 0.1 : -0.1));
        v.castShadow = true;
        sGroup.add(v);
      }
    }

    return sGroup;
  };

  for (const stall of ARTISAN_STALLS) {
    group.add(buildArtisanStall(stall));
  }

  // ---------------------------------------------------------------------------
  // 4. Two Outdoor Workshops (Workbenches, Tools & Materials)
  // ---------------------------------------------------------------------------
  const buildOutdoorWorkshop = (spec: OutdoorWorkshopSpec): THREE.Group => {
    const oGroup = new THREE.Group();
    oGroup.name = spec.id;
    const onSquare =
      spec.x >= squareMinX &&
      spec.x <= squareMaxX &&
      spec.z >= squareMinZ &&
      spec.z <= squareMaxZ;
    oGroup.position.set(spec.x, onSquare ? 0.07 : 0.0, spec.z);
    oGroup.rotation.y = spec.rotationY;

    // Paved stone work pad when placed on the meadow
    if (!onSquare) {
      const padGeo = new THREE.BoxGeometry(spec.width + 0.8, 0.08, spec.depth + 0.8);
      disposables.push(padGeo);
      const pad = new THREE.Mesh(padGeo, materials.plazaCobble);
      pad.position.y = 0.03;
      pad.receiveShadow = true;
      oGroup.add(pad);
    }

    // Sturdy heavy timber workbench
    const benchW = 2.4;
    const benchD = 0.95;
    const benchH = 0.94;
    const benchTop = new THREE.Mesh(unitBox, materials.woodWarm);
    benchTop.scale.set(benchW, 0.14, benchD);
    benchTop.position.set(-0.5, benchH, -0.4);
    benchTop.castShadow = true;
    benchTop.receiveShadow = true;
    oGroup.add(benchTop);

    for (const lx of [-1.55, 0.55]) {
      for (const lz of [-0.78, -0.02]) {
        const leg = new THREE.Mesh(unitBox, materials.woodDark);
        leg.scale.set(0.14, benchH, 0.14);
        leg.position.set(lx, benchH * 0.5, lz);
        leg.castShadow = true;
        oGroup.add(leg);
      }
    }

    // Lower tool shelf
    const shelf = new THREE.Mesh(unitBox, materials.woodTimber);
    shelf.scale.set(benchW - 0.2, 0.08, benchD - 0.18);
    shelf.position.set(-0.5, 0.32, -0.4);
    oGroup.add(shelf);

    if (spec.craft === 'menuiserie') {
      // Carpentry tools on workbench: mallet, hand-saw blade, carved wood plank
      const workPlank = new THREE.Mesh(unitBox, materials.stoneBeige);
      workPlank.scale.set(1.35, 0.07, 0.34);
      workPlank.position.set(-0.85, benchH + 0.1, -0.42);
      oGroup.add(workPlank);

      const malletHandle = new THREE.Mesh(unitCyl, materials.woodDark);
      malletHandle.rotation.z = Math.PI / 2;
      malletHandle.scale.set(0.04, 0.42, 0.04);
      malletHandle.position.set(0.2, benchH + 0.11, -0.25);
      oGroup.add(malletHandle);

      const malletHead = new THREE.Mesh(unitBox, materials.woodTimber);
      malletHead.scale.set(0.14, 0.14, 0.24);
      malletHead.position.set(0.38, benchH + 0.13, -0.25);
      oGroup.add(malletHead);

      const sawBlade = new THREE.Mesh(unitBox, materials.ironDark);
      sawBlade.scale.set(0.55, 0.03, 0.14);
      sawBlade.position.set(0.05, benchH + 0.09, -0.62);
      sawBlade.rotation.y = 0.25;
      oGroup.add(sawBlade);

      // Sawhorse + stacked timber logs & cut planks beside the workbench
      for (const sx of [1.15, 1.85]) {
        const sh = new THREE.Mesh(unitBox, materials.woodTimber);
        sh.scale.set(0.16, 0.72, 0.8);
        sh.position.set(sx, 0.36, -0.3);
        sh.castShadow = true;
        oGroup.add(sh);
      }
      const beamOnHorse = new THREE.Mesh(unitBox, materials.woodWarm);
      beamOnHorse.scale.set(1.65, 0.18, 0.24);
      beamOnHorse.position.set(1.5, 0.8, -0.3);
      beamOnHorse.castShadow = true;
      oGroup.add(beamOnHorse);

      // Stack of raw round logs in front
      for (let i = 0; i < 4; i++) {
        const log = new THREE.Mesh(unitCyl, materials.woodTimber);
        log.rotation.z = Math.PI / 2;
        log.scale.set(0.22, 1.9, 0.22);
        log.position.set(
          -0.2,
          0.22 + (i === 3 ? 0.34 : 0),
          0.65 + (i < 3 ? (i - 1) * 0.44 : 0),
        );
        log.castShadow = true;
        oGroup.add(log);
      }
    } else {
      // Outdoor smithy workbench: iron ingots, tongs, hammer, anvil on oak stump & quench barrel
      for (let i = 0; i < 3; i++) {
        const ingot = new THREE.Mesh(unitBox, materials.ironDark);
        ingot.scale.set(0.45, 0.12, 0.18);
        ingot.position.set(-1.15 + i * 0.32, benchH + 0.13, -0.48 + (i % 2) * 0.16);
        ingot.rotation.y = 0.18 * i;
        oGroup.add(ingot);
      }
      // Hammer resting on workbench
      const hShaft = new THREE.Mesh(unitCyl, materials.woodTimber);
      hShaft.rotation.z = Math.PI / 2;
      hShaft.scale.set(0.04, 0.48, 0.04);
      hShaft.position.set(0.15, benchH + 0.11, -0.32);
      oGroup.add(hShaft);

      const hHead = new THREE.Mesh(unitBox, materials.ironDark);
      hHead.scale.set(0.15, 0.16, 0.26);
      hHead.position.set(0.36, benchH + 0.14, -0.32);
      oGroup.add(hHead);

      // Anvil on heavy oak block
      const stump = new THREE.Mesh(unitCyl, materials.woodTimber);
      stump.scale.set(0.38, 0.68, 0.38);
      stump.position.set(1.35, 0.34, -0.15);
      stump.castShadow = true;
      oGroup.add(stump);

      const anvil = new THREE.Mesh(unitBox, materials.ironDark);
      anvil.scale.set(0.86, 0.32, 0.38);
      anvil.position.set(1.35, 0.84, -0.15);
      anvil.castShadow = true;
      oGroup.add(anvil);

      // Quench water barrel + glowing brazier coal basket
      const barrel = new THREE.Mesh(unitCyl, materials.woodDark);
      barrel.scale.set(0.36, 0.82, 0.36);
      barrel.position.set(-1.55, 0.41, 0.72);
      barrel.castShadow = true;
      oGroup.add(barrel);

      const barrelWater = new THREE.Mesh(unitCyl, materials.water);
      barrelWater.scale.set(0.3, 0.05, 0.3);
      barrelWater.position.set(-1.55, 0.8, 0.72);
      oGroup.add(barrelWater);

      const brazier = new THREE.Mesh(unitCyl, materials.ironDark);
      brazier.scale.set(0.42, 0.54, 0.42);
      brazier.position.set(0.3, 0.27, 0.72);
      brazier.castShadow = true;
      oGroup.add(brazier);

      const coals = new THREE.Mesh(unitSphere, emberMat);
      coals.scale.set(0.34, 0.18, 0.34);
      coals.position.set(0.3, 0.56, 0.72);
      oGroup.add(coals);
    }

    return oGroup;
  };

  for (const ow of OUTDOOR_WORKSHOPS) {
    group.add(buildOutdoorWorkshop(ow));
  }

  // ---------------------------------------------------------------------------
  // 5. Golden Lanterns (#D9A441) & Flower Pots (#E8A0B4 / #F2E4C9)
  // ---------------------------------------------------------------------------
  const lanternCores: THREE.Mesh[] = [];
  const lanternLights: THREE.PointLight[] = [];

  ARTISAN_LANTERNS.forEach((spec, idx) => {
    const lGroup = new THREE.Group();
    lGroup.name = spec.id;
    const onSquare =
      spec.x >= squareMinX &&
      spec.x <= squareMaxX &&
      spec.z >= squareMinZ &&
      spec.z <= squareMaxZ;
    lGroup.position.set(spec.x, onSquare ? 0.07 : 0.0, spec.z);
    lGroup.rotation.y = spec.rotationY;

    const shadow = new THREE.Mesh(contactPlane, materials.contactShadow);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    shadow.scale.set(1.5, 1.5, 1);
    lGroup.add(shadow);

    const base = new THREE.Mesh(unitCyl, materials.stoneTrim);
    base.scale.set(0.38, 0.58, 0.38);
    base.position.y = 0.29;
    base.castShadow = true;
    lGroup.add(base);

    const pole = new THREE.Mesh(unitCyl, materials.ironDark);
    pole.scale.set(0.085, 3.15, 0.085);
    pole.position.y = 2.05;
    pole.castShadow = true;
    lGroup.add(pole);

    for (const ry of [0.62, 1.85, 3.25]) {
      const ring = new THREE.Mesh(unitCyl, materials.lanternGold);
      ring.scale.set(0.13, 0.1, 0.13);
      ring.position.y = ry;
      lGroup.add(ring);
    }

    const arm = new THREE.Mesh(bracketGeo, materials.lanternGold);
    arm.castShadow = true;
    lGroup.add(arm);

    const hx = 1.05;
    const hy = 3.05;
    const cap = new THREE.Mesh(hexCap, materials.lanternGold);
    cap.position.set(hx, hy + 0.35, 0);
    lGroup.add(cap);

    const core = new THREE.Mesh(hexCyl, materials.lanternGlow);
    core.position.set(hx, hy, 0);
    lGroup.add(core);
    lanternCores.push(core);

    const bottom = new THREE.Mesh(unitCyl, materials.lanternGold);
    bottom.scale.set(0.22, 0.1, 0.22);
    bottom.position.set(hx, hy - 0.28, 0);
    lGroup.add(bottom);

    // Keep total scene PointLights <= 6 for high FPS (2 warm fill PointLights in Artisan Quarter)
    if (idx === 2 || idx === 5) {
      const pl = new THREE.PointLight(PALETTE.lanternGold, 2.0, 14, 2);
      pl.position.set(hx, hy - 0.1, 0);
      lGroup.add(pl);
      lanternLights.push(pl);
    }

    group.add(lGroup);
  });

  const buildFlowerPot = (spec: FlowerPotSpec): THREE.Group => {
    const fGroup = new THREE.Group();
    fGroup.name = spec.id;
    fGroup.position.set(spec.x, 0.0, spec.z);
    fGroup.rotation.y = spec.rotationY;
    fGroup.scale.setScalar(spec.scale);

    const pot = new THREE.Mesh(
      potGeo,
      spec.flowerTone === 'cream' ? materials.stoneBeige : materials.terracotta,
    );
    pot.castShadow = true;
    pot.receiveShadow = true;
    fGroup.add(pot);

    const leaf = new THREE.Mesh(unitSphere, materials.foliagePrimary);
    leaf.scale.set(0.42, 0.28, 0.42);
    leaf.position.y = 0.72;
    fGroup.add(leaf);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const rad = i === 0 ? 0.04 : 0.22;
      const by = i === 0 ? 0.98 : 0.86 + (i % 2) * 0.05;
      const mat =
        spec.flowerTone === 'rose'
          ? materials.flowerRose
          : spec.flowerTone === 'cream'
            ? materials.flowerCream
            : i % 2 === 0
              ? materials.flowerRose
              : materials.flowerCream;
      const bloom = new THREE.Mesh(unitSphere, mat);
      bloom.scale.set(0.14, 0.12, 0.14);
      bloom.position.set(Math.cos(a) * rad, by, Math.sin(a) * rad);
      fGroup.add(bloom);
    }

    return fGroup;
  };

  for (const pot of ARTISAN_FLOWER_POTS) {
    group.add(buildFlowerPot(pot));
  }

  // ---------------------------------------------------------------------------
  // 6. Rounded Stylized Vegetation Linking the Quarter to the Rest of the World
  // ---------------------------------------------------------------------------
  for (const tree of ARTISAN_TREES) {
    const rand = seededRand(tree.seed * 97);
    const tGroup = new THREE.Group();
    tGroup.name = tree.id;
    tGroup.position.set(tree.x, 0, tree.z);
    tGroup.rotation.y = rand() * Math.PI * 2;
    tGroup.scale.setScalar(tree.scale);

    const shadow = new THREE.Mesh(contactPlane, materials.contactShadow);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.018;
    shadow.scale.set(6.2, 6.2, 1);
    tGroup.add(shadow);

    const trunk = new THREE.Mesh(trunkGeo, materials.woodTimber);
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    tGroup.add(trunk);

    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + rand() * 0.4;
      const br = new THREE.Mesh(branchGeo, materials.woodTimber);
      br.position.set(Math.cos(a) * 0.45, 2.7 + i * 0.16, Math.sin(a) * 0.45);
      br.rotation.z = -Math.cos(a) * 0.56;
      br.rotation.x = Math.sin(a) * 0.56;
      tGroup.add(br);
    }

    const lobes = [
      { x: 0.0, y: 5.0, z: 0.0, rx: 2.3, ry: 1.9, rz: 2.2, mat: materials.foliagePrimary },
      { x: 0.0, y: 6.1, z: 0.12, rx: 1.6, ry: 1.35, rz: 1.52, mat: materials.foliageLight },
      { x: 1.4, y: 4.4, z: 0.5, rx: 1.48, ry: 1.25, rz: 1.42, mat: materials.foliagePrimary },
      { x: -1.38, y: 4.45, z: -0.45, rx: 1.5, ry: 1.28, rz: 1.44, mat: materials.foliageDeep },
      { x: -0.4, y: 4.3, z: 1.4, rx: 1.38, ry: 1.18, rz: 1.35, mat: materials.foliageLight },
      { x: 0.62, y: 4.2, z: -1.32, rx: 1.44, ry: 1.18, rz: 1.38, mat: materials.foliageDeep },
    ];
    for (const l of lobes) {
      const lobe = new THREE.Mesh(canopyGeo, l.mat);
      const j = 0.94 + rand() * 0.12;
      lobe.position.set(l.x, l.y, l.z);
      lobe.scale.set(l.rx * j, l.ry * j, l.rz * j);
      lobe.rotation.set(rand() * 0.4, rand() * Math.PI, rand() * 0.4);
      lobe.castShadow = true;
      lobe.receiveShadow = true;
      tGroup.add(lobe);
    }

    group.add(tGroup);
  }

  for (const bush of ARTISAN_BUSHES) {
    const rand = seededRand(bush.seed * 131);
    const bGroup = new THREE.Group();
    bGroup.name = bush.id;
    bGroup.position.set(bush.x, 0, bush.z);
    bGroup.rotation.y = rand() * Math.PI * 2;
    bGroup.scale.setScalar(bush.scale);

    const shadow = new THREE.Mesh(contactPlane, materials.contactShadow);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.016;
    shadow.scale.set(2.8, 2.6, 1);
    bGroup.add(shadow);

    for (const c of [
      { x: 0, y: 0.6, z: 0, rx: 0.94, ry: 0.76, rz: 0.9, mat: materials.foliagePrimary },
      { x: 0.66, y: 0.46, z: 0.2, rx: 0.66, ry: 0.54, rz: 0.62, mat: materials.foliageLight },
      { x: -0.6, y: 0.44, z: -0.24, rx: 0.64, ry: 0.52, rz: 0.6, mat: materials.foliageDeep },
    ]) {
      const m = new THREE.Mesh(canopyGeo, c.mat);
      m.position.set(c.x, c.y, c.z);
      m.scale.set(c.rx, c.ry, c.rz);
      m.castShadow = true;
      m.receiveShadow = true;
      bGroup.add(m);
    }

    if (bush.seed % 2 === 1) {
      const mat = bush.seed % 3 === 0 ? materials.flowerCream : materials.flowerRose;
      for (let i = 0; i < 4; i++) {
        const a = rand() * Math.PI * 2;
        const bud = new THREE.Mesh(blossomGeo, mat);
        bud.position.set(Math.cos(a) * 0.65, 0.72 + rand() * 0.3, Math.sin(a) * 0.65);
        bGroup.add(bud);
      }
    }

    group.add(bGroup);
  }

  // Instanced stylized meadow grass tufts across the Artisan Quarter meadow
  const sqRect = {
    id: 'sq',
    minX: squareMinX - 1.2,
    maxX: squareMaxX + 1.2,
    minZ: squareMinZ - 1.2,
    maxZ: squareMaxZ + 1.2,
  };
  const blockedRects = [
    sqRect,
    ...ARTISAN_WORKSHOPS.map((w) => getFootprintRect(w.id, w.x, w.z, w.width, w.depth, w.rotationY, 1.5)),
    ...OUTDOOR_WORKSHOPS.map((o) => getFootprintRect(o.id, o.x, o.z, o.width, o.depth, o.rotationY, 1.0)),
  ];

  const grassRand = seededRand(9907);
  const grassSpots: Array<{ x: number; z: number; rot: number; sx: number; sy: number; col: number }> = [];
  const grassTones = [0x7eb668, 0x89c073, 0x72ab5d, 0x8ec477];

  let attempts = 0;
  while (grassSpots.length < 150 && attempts < 1000) {
    attempts++;
    const x = terrainMinX + 1.5 + grassRand() * (extW - 3);
    const z = (grassRand() - 0.5) * (extD - 3);
    if (Math.abs(z) < roadWidth * 0.5 + 1.2 && x <= roadEndX + 1) continue;

    let blocked = false;
    for (const r of blockedRects) {
      if (circleOverlapsRect(x, z, 0.6, r)) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;

    grassSpots.push({
      x,
      z,
      rot: grassRand() * Math.PI * 2,
      sx: 0.72 + grassRand() * 0.45,
      sy: 0.5 + grassRand() * 0.4,
      col: grassTones[Math.floor(grassRand() * grassTones.length)],
    });
  }

  const grassInst = new THREE.InstancedMesh(grassGeo, materials.grassBlade, grassSpots.length);
  grassInst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const colorObj = new THREE.Color();
  grassSpots.forEach((g, idx) => {
    dummy.position.set(g.x, 0, g.z);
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

  // ---------------------------------------------------------------------------
  // Lightweight Animation Update (5 Forge Smoke Particles + Lantern Shimmer)
  // ---------------------------------------------------------------------------
  const update = (elapsed: number) => {
    // 5 rising, gently drifting, transparent smoke puffs from the Forge chimney
    for (let i = 0; i < smokeParticles.length; i++) {
      const p = smokeParticles[i];
      const t = (elapsed * 0.22 + p.phaseOffset) % 1;
      const rise = t * 5.2;
      const swayX = Math.sin(elapsed * 1.1 + i * 1.4) * 0.25 + t * 1.1;
      const swayZ = Math.cos(elapsed * 0.9 + i * 1.2) * 0.22 * p.driftSign;

      p.mesh.position.set(
        chimneyTopWorld.x + swayX,
        chimneyTopWorld.y + rise,
        chimneyTopWorld.z + swayZ,
      );
      const scale = 0.58 + t * 1.35;
      p.mesh.scale.set(scale, scale * 0.86, scale);

      // Smooth fade-in at chimney mouth and gentle fade-out at peak
      const fadeIn = Math.min(1, t / 0.16);
      const fadeOut = 1 - Math.max(0, (t - 0.55) / 0.45);
      p.material.opacity = 0.46 * fadeIn * fadeOut;
    }

    // Subtle warm shimmer on artisan lantern cores & forge lights
    for (let i = 0; i < lanternCores.length; i++) {
      const wave = 1 + Math.sin(elapsed * 2.3 + i * 1.3) * 0.03;
      lanternCores[i].scale.setScalar(wave);
    }
    for (let i = 0; i < lanternLights.length; i++) {
      lanternLights[i].intensity = 2.0 + Math.sin(elapsed * 2.5 + i * 2.1) * 0.18;
    }
  };

  // Initialize first-frame smoke particle positions immediately so static captures show all 5 puffs
  update(1.4);

  return { group, disposables, extraMaterials, update };
}
