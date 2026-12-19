import * as THREE from 'three';
import {
  ADVENTURE_CONFIG,
  ADVENTURE_STREAM,
  ADVENTURE_FOREST_PATHS,
  ADVENTURE_SECRET_TRAIL,
  ALL_ADVENTURE_PATHS,
  ADVENTURE_RUINS,
  ADVENTURE_TREES,
  ADVENTURE_BUSHES,
  ADVENTURE_FERNS,
  type AdventureRuinSpec,
  type AdventureTreeSpec,
} from '../adventureLayout';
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

export interface AdventureDistrictBuildResult {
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
    const halfW = 0.22;
    const h = 0.72 + (i % 2) * 0.16;
    const lean = 0.34;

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
 * Creates a radiating 6-frond woodland fern geometry with gentle downward arch.
 */
function createFernClusterGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const frondCount = 6;

  for (let i = 0; i < frondCount; i++) {
    const angle = (i / frondCount) * Math.PI * 2 + (i % 2) * 0.14;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const perpX = -sin;
    const perpZ = cos;

    const len = 0.76 + (i % 2) * 0.16;
    const midLen = len * 0.52;
    const midH = 0.38 + (i % 2) * 0.06;
    const tipH = 0.16;
    const midHalfW = 0.21;

    const bx = 0;
    const by = 0.04;
    const bz = 0;

    const mlX = cos * midLen + perpX * midHalfW;
    const mlY = midH;
    const mlZ = sin * midLen + perpZ * midHalfW;

    const mrX = cos * midLen - perpX * midHalfW;
    const mrY = midH;
    const mrZ = sin * midLen - perpZ * midHalfW;

    const tx = cos * len;
    const ty = tipH;
    const tz = sin * len;

    positions.push(bx, by, bz, mlX, mlY, mlZ, mrX, mrY, mrZ);
    normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
    positions.push(mlX, mlY, mlZ, tx, ty, tz, mrX, mrY, mrZ);
    normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return geo;
}

/**
 * Builds the grand-scale Terres d'Aventure directly north of Place Centrale (z in [-156, -40]):
 * - 2 woodland trails (8u wide) linking Place Centrale to a 40x40 sunlit clearing
 * - 8u-wide stream (#6FB7C9) crossed by 1 grand 16x8 wooden bridge (#7A5236) & 1 flat-stone ford
 * - 3 monumental ancient stone ruins (#D9C8A8): 10x12 archway, 16x8 collapsed wall, 10x10x12 tower base
 * - 10 towering trees (12-16u tall, #6FA85B), 4u bushes, ferns, and subtle wildflowers
 * - 1 hidden 12x10 grotto sanctuary reached by a 4u-wide trail
 */
export function buildAdventureDistrict(materials: MaterialLibrary): AdventureDistrictBuildResult {
  const group = new THREE.Group();
  group.name = 'AdventureDistrict';
  const disposables: THREE.BufferGeometry[] = [];
  const extraMaterials: THREE.Material[] = [];

  const forestTrailMat = new THREE.MeshStandardMaterial({
    color: 0xc9b48a,
    roughness: 0.94,
    metalness: 0.0,
  });
  const clearingGrassMat = new THREE.MeshStandardMaterial({
    color: 0x7cb565,
    roughness: 0.92,
    metalness: 0.0,
  });
  const fernMat = new THREE.MeshStandardMaterial({
    color: 0x5c964a,
    roughness: 0.84,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const flowerLavender = new THREE.MeshStandardMaterial({
    color: PALETTE.roofLavender,
    roughness: 0.7,
    metalness: 0.0,
  });
  const caveInteriorMat = new THREE.MeshStandardMaterial({
    color: 0x2d2a26,
    roughness: 0.98,
    metalness: 0.0,
  });
  extraMaterials.push(forestTrailMat, clearingGrassMat, fernMat, flowerLavender, caveInteriorMat);

  // Shared reusable geometries
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const unitCyl = new THREE.CylinderGeometry(1, 1, 1, 12);
  const unitSphere = new THREE.SphereGeometry(1, 10, 8);
  const contactPlane = new THREE.PlaneGeometry(1, 1);
  const canopyGeo = new THREE.IcosahedronGeometry(1.0, 2);
  const boulderGeo = new THREE.DodecahedronGeometry(1.0, 1);
  const trunkGeo = new THREE.CylinderGeometry(0.45, 0.82, 1, 9);
  const fernGeo = createFernClusterGeometry();
  const grassGeo = createGrassTuftGeometry();

  disposables.push(
    unitBox,
    unitCyl,
    unitSphere,
    contactPlane,
    canopyGeo,
    boulderGeo,
    trunkGeo,
    fernGeo,
    grassGeo,
  );

  const getFlowerMat = (tone: 'cream' | 'rose' | 'lavender') => {
    if (tone === 'rose') return materials.flowerRose;
    if (tone === 'cream') return materials.flowerCream;
    return flowerLavender;
  };

  // ---------------------------------------------------------------------------
  // 1. Grand Woodland Terrain (116 x 116, z = -156..-40) & 40 x 40 Clearing
  // ---------------------------------------------------------------------------
  const { width, depth, minX, minZ, centerZ } = ADVENTURE_CONFIG;

  const advTerrainGeo = new THREE.BoxGeometry(width, 0.24, depth);
  disposables.push(advTerrainGeo);
  const advTerrain = new THREE.Mesh(advTerrainGeo, materials.meadow);
  advTerrain.position.set(0, -0.12, centerZ);
  advTerrain.receiveShadow = true;
  advTerrain.name = 'AdventureTerrain116x116';
  group.add(advTerrain);

  // Sunlit 40 x 40 clearing meadow centered at (0, -110) embracing both 8-unit trails cleanly
  const clearingGeo = new THREE.CylinderGeometry(23.5, 24.5, 0.06, 36);
  disposables.push(clearingGeo);
  const clearingPatch = new THREE.Mesh(clearingGeo, clearingGrassMat);
  clearingPatch.position.set(
    ADVENTURE_CONFIG.clearingCenterX,
    0.012,
    ADVENTURE_CONFIG.clearingCenterZ,
  );
  clearingPatch.receiveShadow = true;
  clearingPatch.name = 'AdventureClearing40x40';
  group.add(clearingPatch);

  // Weathered ancient stone circle embedded flush in the clearing center
  const circleStoneGeo = new THREE.CylinderGeometry(4.8, 5.1, 0.08, 20);
  disposables.push(circleStoneGeo);
  const circleStone = new THREE.Mesh(circleStoneGeo, materials.stoneBeige);
  circleStone.position.set(0, 0.026, ADVENTURE_CONFIG.clearingCenterZ);
  circleStone.receiveShadow = true;
  group.add(circleStone);

  // ---------------------------------------------------------------------------
  // 2. Two 8-Unit Forest Trails & 4-Unit Secret Trail
  // ---------------------------------------------------------------------------
  const stoneRand = seededRand(1421);
  const buildTrailSegment = (
    minRX: number,
    maxRX: number,
    minRZ: number,
    maxRZ: number,
    isSecret: boolean,
  ) => {
    const w = maxRX - minRX;
    const d = maxRZ - minRZ;
    const cx = (minRX + maxRX) * 0.5;
    const cz = (minRZ + maxRZ) * 0.5;

    const segGeo = new THREE.BoxGeometry(w, 0.07, d);
    disposables.push(segGeo);
    const seg = new THREE.Mesh(segGeo, forestTrailMat);
    seg.position.set(cx, 0.024, cz);
    seg.receiveShadow = true;
    group.add(seg);

    // Scatter flat weathered trail flagstones proportional to the 8u and 4u trail widths
    const alongZ = d >= w;
    const span = alongZ ? d : w;
    const step = isSecret ? 2.8 : 3.6;
    const count = Math.max(2, Math.floor(span / step));
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const px = alongZ ? cx + (stoneRand() - 0.5) * (w * 0.48) : minRX + t * w;
      const pz = alongZ ? minRZ + t * d : cz + (stoneRand() - 0.5) * (d * 0.48);

      if (pz > ADVENTURE_STREAM.minZ - 0.5 && pz < ADVENTURE_STREAM.maxZ + 0.5) continue;

      const flag = new THREE.Mesh(
        unitCyl,
        i % 2 === 0 ? materials.stoneTrim : materials.stoneBeige,
      );
      const rad = (isSecret ? 0.8 : 1.35) + stoneRand() * 0.45;
      flag.scale.set(rad, 0.065, rad * (0.76 + stoneRand() * 0.34));
      flag.position.set(px, 0.048, pz);
      flag.rotation.y = stoneRand() * Math.PI;
      flag.receiveShadow = true;
      group.add(flag);
    }
  };

  for (const p of ADVENTURE_FOREST_PATHS) {
    if (p.minZ < ADVENTURE_STREAM.minZ && p.maxZ > ADVENTURE_STREAM.maxZ) {
      buildTrailSegment(p.minX, p.maxX, ADVENTURE_STREAM.maxZ, p.maxZ, false);
      buildTrailSegment(p.minX, p.maxX, p.minZ, ADVENTURE_STREAM.minZ, false);
    } else {
      buildTrailSegment(p.minX, p.maxX, p.minZ, p.maxZ, false);
    }
  }
  for (const sp of ADVENTURE_SECRET_TRAIL) {
    buildTrailSegment(sp.minX, sp.maxX, sp.minZ, sp.maxZ, true);
  }

  // Rustic wooden trailhead signpost framing the north entry from Place Centrale
  const signPost = new THREE.Group();
  signPost.position.set(5.4, 0, -42.5);
  const postPole = new THREE.Mesh(unitCyl, materials.woodTimber);
  postPole.scale.set(0.24, 4.2, 0.24);
  postPole.position.y = 2.1;
  postPole.castShadow = true;
  signPost.add(postPole);

  const plankA = new THREE.Mesh(unitBox, materials.woodWarm);
  plankA.scale.set(2.3, 0.52, 0.16);
  plankA.position.set(0.65, 3.6, 0);
  plankA.rotation.y = 0.25;
  plankA.castShadow = true;
  signPost.add(plankA);

  const plankB = new THREE.Mesh(unitBox, materials.woodTimber);
  plankB.scale.set(2.0, 0.48, 0.16);
  plankB.position.set(-0.58, 2.9, 0);
  plankB.rotation.y = -0.32;
  plankB.castShadow = true;
  signPost.add(plankB);
  group.add(signPost);

  // ---------------------------------------------------------------------------
  // 3. Eight-Unit Stream (#6FB7C9), Imposing 16 x 8 Wooden Bridge (#7A5236) & Ford
  // ---------------------------------------------------------------------------
  const streamZ = ADVENTURE_CONFIG.streamCenterZ; // -72
  const streamW = ADVENTURE_CONFIG.streamWidth; // 8

  const bedGeo = new THREE.PlaneGeometry(width, streamW + 1.0);
  bedGeo.rotateX(-Math.PI / 2);
  disposables.push(bedGeo);
  const streamBed = new THREE.Mesh(bedGeo, materials.stoneDark);
  streamBed.position.set(0, 0.03, streamZ);
  group.add(streamBed);

  const waterGeo = new THREE.PlaneGeometry(width, streamW);
  waterGeo.rotateX(-Math.PI / 2);
  disposables.push(waterGeo);
  const streamWater = new THREE.Mesh(waterGeo, materials.water);
  streamWater.position.set(0, 0.18, streamZ);
  streamWater.receiveShadow = true;
  streamWater.name = 'AdventureStreamWater';
  group.add(streamWater);

  // Gentle drifting current foam streaks across the 8-unit stream
  const foamStreaks: Array<{ mesh: THREE.Mesh; speed: number }> = [];
  const streakGeo = new THREE.PlaneGeometry(4.4, 0.48);
  streakGeo.rotateX(-Math.PI / 2);
  disposables.push(streakGeo);
  for (let i = 0; i < 10; i++) {
    const streak = new THREE.Mesh(streakGeo, materials.waterFoam);
    streak.position.set(
      minX + 6 + i * 10.5,
      0.21,
      streamZ + (i % 3 === 0 ? -1.8 : i % 3 === 1 ? 0.1 : 1.9),
    );
    group.add(streak);
    foamStreaks.push({ mesh: streak, speed: 2.1 + (i % 3) * 0.55 });
  }

  // Sculpted river bank boulders framing the 8-unit stream (keeping bridge x=[13,23] and ford x=[-23,-13] open)
  const bankRand = seededRand(2503);
  for (let i = 0; i < 56; i++) {
    const bx = minX + 2.0 + bankRand() * (width - 4.0);
    if ((bx > 12.8 && bx < 23.2) || (bx > -23.2 && bx < -12.8)) continue;
    const side = i % 2 === 0 ? -1 : 1;
    const bz = streamZ + side * (streamW * 0.5 + 0.35 + bankRand() * 0.85);
    const pebble = new THREE.Mesh(
      boulderGeo,
      i % 3 === 0 ? materials.stoneTrim : materials.stoneBeige,
    );
    const r = 0.6 + bankRand() * 0.65;
    pebble.scale.set(r * 1.35, r * 0.62, r * 1.05);
    pebble.position.set(bx, r * 0.25, bz);
    pebble.rotation.y = bankRand() * Math.PI * 2;
    pebble.castShadow = true;
    pebble.receiveShadow = true;
    group.add(pebble);
  }

  // Wide natural flat-stone ford on Trail 2 (West trail, x = -18) crossing the 8-unit stream
  for (let i = 0; i < 5; i++) {
    const fz = ADVENTURE_STREAM.maxZ - 0.85 - i * 1.58;
    const fx = -18.0 + (i % 2 === 0 ? -0.55 : 0.55);
    const stepStone = new THREE.Mesh(unitCyl, materials.stoneTrim);
    stepStone.scale.set(2.45, 0.32, 1.25);
    stepStone.position.set(fx, 0.14, fz);
    stepStone.rotation.y = i * 0.35;
    stepStone.receiveShadow = true;
    stepStone.castShadow = true;
    group.add(stepStone);
  }

  // 1 Imposing Arched Wooden Bridge (#7A5236): strictly 16 units long x 8 units wide at x = 18
  const bridgeGroup = new THREE.Group();
  bridgeGroup.name = 'AdventureWoodenBridge16x8';
  bridgeGroup.position.set(ADVENTURE_CONFIG.bridgeX, 0, streamZ);

  const bSpan = ADVENTURE_CONFIG.bridgeLength; // 16 units
  const bWidth = ADVENTURE_CONFIG.bridgeWidth; // 8 units
  const plankCount = 21;
  const archPeak = 1.85;

  // Heavy carved stone bridge abutments anchoring both ends into the banks
  for (const sz of [-1, 1]) {
    const abut = new THREE.Mesh(unitBox, materials.stoneTrim);
    abut.scale.set(bWidth + 1.0, 0.78, 1.75);
    abut.position.set(0, 0.35, sz * (bSpan * 0.5 - 0.35));
    abut.castShadow = true;
    abut.receiveShadow = true;
    bridgeGroup.add(abut);
  }

  for (let i = 0; i < plankCount; i++) {
    const u = i / (plankCount - 1);
    const pz = (u - 0.5) * bSpan;
    const py = 0.44 + Math.sin(u * Math.PI) * archPeak;
    const slope = (Math.cos(u * Math.PI) * (archPeak * Math.PI)) / bSpan;

    const plank = new THREE.Mesh(
      unitBox,
      i % 2 === 0 ? materials.woodTimber : materials.woodWarm,
    );
    plank.scale.set(bWidth, 0.24, (bSpan / plankCount) * 0.85);
    plank.position.set(0, py, pz);
    plank.rotation.x = -Math.atan(slope);
    plank.castShadow = true;
    plank.receiveShadow = true;
    bridgeGroup.add(plank);
  }

  // Heavy curved side beams, 6 sturdy timber posts per side, gilded end finials & double handrails
  for (const sideX of [-bWidth * 0.46, bWidth * 0.46]) {
    const postUs = [0.04, 0.22, 0.41, 0.59, 0.78, 0.96];
    const upperRailPts: THREE.Vector3[] = [];
    const midRailPts: THREE.Vector3[] = [];
    const beamPts: THREE.Vector3[] = [];

    postUs.forEach((u, pIdx) => {
      const pz = (u - 0.5) * bSpan;
      const py = 0.44 + Math.sin(u * Math.PI) * archPeak;
      const isEndPost = pIdx === 0 || pIdx === postUs.length - 1;
      const postH = isEndPost ? 2.15 : 1.78;

      const post = new THREE.Mesh(unitBox, materials.woodDark);
      post.scale.set(isEndPost ? 0.46 : 0.36, postH, isEndPost ? 0.46 : 0.36);
      post.position.set(sideX, py + postH * 0.5, pz);
      post.castShadow = true;
      bridgeGroup.add(post);

      const cap = new THREE.Mesh(
        unitSphere,
        isEndPost ? materials.lanternGold : materials.woodWarm,
      );
      cap.scale.set(isEndPost ? 0.32 : 0.24, isEndPost ? 0.32 : 0.2, isEndPost ? 0.32 : 0.24);
      cap.position.set(sideX, py + postH + 0.14, pz);
      bridgeGroup.add(cap);

      upperRailPts.push(new THREE.Vector3(sideX, py + 1.66, pz));
      midRailPts.push(new THREE.Vector3(sideX, py + 0.95, pz));
      beamPts.push(new THREE.Vector3(sideX, py - 0.12, pz));
    });

    const upperGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(upperRailPts), 22, 0.17, 8, false);
    const midGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(midRailPts), 22, 0.11, 6, false);
    const beamGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(beamPts), 22, 0.24, 6, false);
    disposables.push(upperGeo, midGeo, beamGeo);

    const upperRail = new THREE.Mesh(upperGeo, materials.woodTimber);
    upperRail.castShadow = true;
    bridgeGroup.add(upperRail);

    const midRail = new THREE.Mesh(midGeo, materials.woodWarm);
    midRail.castShadow = true;
    bridgeGroup.add(midRail);

    const beam = new THREE.Mesh(beamGeo, materials.woodDark);
    beam.castShadow = true;
    bridgeGroup.add(beam);
  }

  group.add(bridgeGroup);

  // ---------------------------------------------------------------------------
  // 4. Three Monumental Ancient Stone Ruins (#D9C8A8):
  //    Arch (10w x 12h), Collapsed Wall (16l x 8h), Tower Base (10x10 x 12h)
  // ---------------------------------------------------------------------------
  const buildAncientArch = (spec: AdventureRuinSpec): THREE.Group => {
    const rGroup = new THREE.Group();
    rGroup.name = spec.id;
    rGroup.position.set(spec.x, 0, spec.z);

    const shadow = new THREE.Mesh(contactPlane, materials.contactShadow);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.018;
    shadow.scale.set(12.8, 6.8, 1);
    rGroup.add(shadow);

    // Twin monumental stone piers spanning exact 10 units total width (x in [-5, +5])
    for (const sx of [-3.75, 3.75]) {
      const plinth = new THREE.Mesh(unitBox, materials.stoneBeige);
      plinth.scale.set(2.5, 1.15, 2.75);
      plinth.position.set(sx, 0.575, 0);
      plinth.castShadow = true;
      plinth.receiveShadow = true;
      rGroup.add(plinth);

      const pier = new THREE.Mesh(unitBox, materials.stoneTrim);
      pier.scale.set(1.95, 6.2, 2.15);
      pier.position.set(sx, 4.25, 0);
      pier.castShadow = true;
      pier.receiveShadow = true;
      rGroup.add(pier);

      const capital = new THREE.Mesh(unitBox, materials.stoneBeige);
      capital.scale.set(2.45, 0.65, 2.55);
      capital.position.set(sx, 7.6, 0);
      capital.castShadow = true;
      rGroup.add(capital);
    }

    // Semicircular 11-voussoir stone arch rising cleanly to exact 12 units height at the keystone
    const archR = 3.65;
    const archCenterY = 7.6;
    const blockCount = 11;
    for (let i = 0; i < blockCount; i++) {
      const angle = (i / (blockCount - 1)) * Math.PI;
      const vx = Math.cos(angle) * archR;
      const vy = archCenterY + Math.sin(angle) * archR;
      const isKeystone = i === 5;

      const stone = new THREE.Mesh(
        unitBox,
        isKeystone ? materials.stoneBeige : materials.stoneTrim,
      );
      stone.scale.set(isKeystone ? 1.25 : 1.08, isKeystone ? 1.65 : 1.38, isKeystone ? 2.35 : 2.1);
      stone.position.set(vx, vy, 0);
      stone.rotation.z = angle - Math.PI / 2;
      stone.castShadow = true;
      stone.receiveShadow = true;
      rGroup.add(stone);
    }

    // Lush moss cushions & weathered rubble stones around the grand archway
    const mossSpots: Array<[number, number, number, number]> = [
      [-3.8, 8.15, 0.9, 0.92],
      [3.15, 10.35, 0.78, 0.85],
      [-0.85, 11.75, 0.65, 0.78],
      [4.25, 2.6, 0.95, 0.72],
      [-4.1, 3.8, -0.85, 0.68],
    ];
    for (const [mx, my, mz, mr] of mossSpots) {
      const moss = new THREE.Mesh(canopyGeo, materials.foliagePrimary);
      moss.scale.set(mr * 1.15, mr * 0.65, mr * 0.92);
      moss.position.set(mx, my, mz);
      moss.castShadow = true;
      rGroup.add(moss);
    }

    for (const [rx, ry, rz] of [
      [-4.6, 0.55, 1.55],
      [4.5, 0.45, -1.45],
      [-4.1, 0.4, -1.6],
      [4.7, 0.38, 1.45],
    ]) {
      const block = new THREE.Mesh(boulderGeo, materials.stoneTrim);
      block.scale.set(0.95, 0.62, 0.78);
      block.position.set(rx, ry, rz);
      block.rotation.set(0.2, rx, 0.12);
      block.castShadow = true;
      rGroup.add(block);
    }

    return rGroup;
  };

  const buildCollapsedWall = (spec: AdventureRuinSpec): THREE.Group => {
    const rGroup = new THREE.Group();
    rGroup.name = spec.id;
    rGroup.position.set(spec.x, 0, spec.z);

    const shadow = new THREE.Mesh(contactPlane, materials.contactShadow);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.018;
    shadow.scale.set(6.8, 17.8, 1);
    rGroup.add(shadow);

    // Monumental 16-unit-long collapsed fortress wall rising to exact 8 units tall at north end
    const wallBlocks: Array<{
      x: number;
      y: number;
      z: number;
      sx: number;
      sy: number;
      sz: number;
      beige?: boolean;
    }> = [
      // Full 16-unit stone foundation plinth
      { x: 0, y: 0.65, z: 0, sx: 2.85, sy: 1.3, sz: 16.0, beige: true },
      // Tall northern pier (reaches y = 7.45 + merlon to 8.0)
      { x: 0, y: 4.15, z: -5.9, sx: 2.2, sy: 6.2, sz: 3.6 },
      // Merlon battlement block hitting exact height 8.0
      { x: 0, y: 7.55, z: -6.2, sx: 2.05, sy: 0.9, sz: 2.0, beige: true },
      // Central pier right of carved Gothic window opening
      { x: 0, y: 3.75, z: -0.6, sx: 2.2, sy: 5.5, sz: 3.2 },
      // Low window sill
      { x: 0, y: 1.95, z: -3.2, sx: 2.05, sy: 1.6, sz: 2.6 },
      // Heavy lintel spanning top of Gothic window opening
      { x: 0, y: 6.45, z: -3.3, sx: 2.35, sy: 1.15, sz: 4.8, beige: true },
      // Jagged stepped collapsed southern masonry descending down to ground
      { x: 0, y: 2.85, z: 3.1, sx: 2.1, sy: 3.6, sz: 3.8 },
      { x: 0, y: 1.85, z: 6.2, sx: 1.95, sy: 1.7, sz: 2.8, beige: true },
    ];

    for (const b of wallBlocks) {
      const m = new THREE.Mesh(unitBox, b.beige ? materials.stoneBeige : materials.stoneTrim);
      m.scale.set(b.sx, b.sy, b.sz);
      m.position.set(b.x, b.y, b.z);
      m.castShadow = true;
      m.receiveShadow = true;
      rGroup.add(m);
    }

    // Scattered tumbled ashlar boulders & lush moss drapes
    for (const [rx, ry, rz, rs] of [
      [1.75, 0.55, 5.2, 0.85],
      [-1.65, 0.48, 3.8, 0.72],
      [1.55, 0.45, 7.1, 0.68],
      [-1.55, 0.45, -4.6, 0.66],
      [1.55, 0.5, -1.2, 0.62],
    ]) {
      const stone = new THREE.Mesh(boulderGeo, materials.stoneTrim);
      stone.scale.set(rs * 1.2, rs * 0.72, rs);
      stone.position.set(rx, ry, rz);
      stone.rotation.set(0.25, rz, 0.15);
      stone.castShadow = true;
      rGroup.add(stone);
    }

    for (const [mx, my, mz] of [
      [0.85, 4.7, 3.1],
      [-0.75, 7.2, -4.2],
      [0.9, 2.75, 6.2],
      [-0.85, 6.55, -0.6],
    ]) {
      const moss = new THREE.Mesh(canopyGeo, materials.foliagePrimary);
      moss.scale.set(0.95, 0.55, 1.1);
      moss.position.set(mx, my, mz);
      rGroup.add(moss);
    }

    return rGroup;
  };

  const buildTowerBase = (spec: AdventureRuinSpec): THREE.Group => {
    const rGroup = new THREE.Group();
    rGroup.name = spec.id;
    rGroup.position.set(spec.x, 0, spec.z);

    const shadow = new THREE.Mesh(contactPlane, materials.contactShadow);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.018;
    shadow.scale.set(12.6, 12.6, 1);
    rGroup.add(shadow);

    // Stout circular 10 x 10 stone keep foundation plinth (radius = 5.0)
    const plinthGeo = new THREE.CylinderGeometry(4.75, 5.0, 1.5, 18);
    disposables.push(plinthGeo);
    const plinth = new THREE.Mesh(plinthGeo, materials.stoneBeige);
    plinth.position.y = 0.75;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    rGroup.add(plinth);

    // Cobblestone interior floor inside the hollow keep base
    const floorGeo = new THREE.CylinderGeometry(3.65, 3.65, 1.56, 16);
    disposables.push(floorGeo);
    const floor = new THREE.Mesh(floorGeo, materials.plazaCobble);
    floor.position.y = 0.78;
    floor.receiveShadow = true;
    rGroup.add(floor);

    // Ring of 12 thick curved stone tower wall segments rising up to exact 12 units height
    const wallCount = 12;
    const ringR = 4.0;
    for (let i = 0; i < wallCount; i++) {
      // Leave grand West archway opening facing the clearing (i === 6)
      if (i === 6) continue;
      const a = (i / wallCount) * Math.PI * 2;
      // Monumental broken ancient tower parapet heights from 7.2 to 10.6 (+ 1.4 plinth = 12.0 peak!)
      const h = i < 5 ? 8.8 + (i % 2) * 1.7 : 6.2 + ((i + 1) % 3) * 1.4;
      const seg = new THREE.Mesh(
        unitBox,
        i % 3 === 0 ? materials.stoneBeige : materials.stoneTrim,
      );
      seg.scale.set(2.35, h, 1.25);
      seg.position.set(Math.cos(a) * ringR, 1.45 + h * 0.5, Math.sin(a) * ringR);
      seg.rotation.y = -a + Math.PI / 2;
      seg.castShadow = true;
      seg.receiveShadow = true;
      rGroup.add(seg);
    }

    // 7 weathered spiral stair steps climbing inside the grand hollow tower
    for (let s = 0; s < 7; s++) {
      const sa = -0.8 + s * 0.42;
      const step = new THREE.Mesh(unitBox, materials.stoneTrim);
      step.scale.set(1.75, 0.52, 0.95);
      step.position.set(Math.cos(sa) * 2.65, 1.9 + s * 0.65, Math.sin(sa) * 2.65);
      step.rotation.y = -sa;
      step.castShadow = true;
      rGroup.add(step);
    }

    // Trailing moss & ivy cushions softening the ruined parapets
    for (const [a, y] of [
      [0.45, 11.4],
      [1.8, 10.8],
      [4.2, 8.6],
      [5.5, 9.8],
    ]) {
      const moss = new THREE.Mesh(canopyGeo, materials.foliagePrimary);
      moss.scale.set(1.05, 0.62, 1.05);
      moss.position.set(Math.cos(a) * ringR, y, Math.sin(a) * ringR);
      rGroup.add(moss);
    }

    return rGroup;
  };

  for (const ruin of ADVENTURE_RUINS) {
    if (ruin.kind === 'arch') group.add(buildAncientArch(ruin));
    else if (ruin.kind === 'wall') group.add(buildCollapsedWall(ruin));
    else group.add(buildTowerBase(ruin));
  }

  // ---------------------------------------------------------------------------
  // 5. Secret Place: 12 x 10 Hidden Mossy Grotto Accessed by the 4-Unit Trail
  // ---------------------------------------------------------------------------
  const gSpec = ADVENTURE_CONFIG.secretGrotto;
  const grottoGroup = new THREE.Group();
  grottoGroup.name = gSpec.id;
  grottoGroup.position.set(gSpec.x, 0, gSpec.z);
  grottoGroup.rotation.y = gSpec.rotationY;

  const grottoShadow = new THREE.Mesh(contactPlane, materials.contactShadow);
  grottoShadow.rotation.x = -Math.PI / 2;
  grottoShadow.position.y = 0.018;
  grottoShadow.scale.set(14.5, 12.5, 1);
  grottoGroup.add(grottoShadow);

  // Sculpted organic stone cavern hillock (12 x 10 footprint)
  const rockClusters: Array<{
    x: number;
    y: number;
    z: number;
    sx: number;
    sy: number;
    sz: number;
    dark?: boolean;
  }> = [
    { x: 0, y: 3.4, z: -1.6, sx: 5.4, sy: 3.8, sz: 4.0 },
    { x: -3.9, y: 2.6, z: 0.6, sx: 2.8, sy: 2.9, sz: 3.1, dark: true },
    { x: 3.9, y: 2.6, z: 0.6, sx: 2.8, sy: 2.9, sz: 3.1, dark: true },
    { x: -3.0, y: 4.6, z: -0.4, sx: 3.0, sy: 2.2, sz: 2.8 },
    { x: 3.0, y: 4.6, z: -0.4, sx: 3.0, sy: 2.2, sz: 2.8 },
    { x: 0, y: 5.6, z: 0.3, sx: 3.8, sy: 1.9, sz: 3.0 },
  ];
  for (const rc of rockClusters) {
    const rock = new THREE.Mesh(boulderGeo, rc.dark ? materials.stoneBeige : materials.stoneTrim);
    rock.scale.set(rc.sx, rc.sy, rc.sz);
    rock.position.set(rc.x, rc.y, rc.z);
    rock.castShadow = true;
    rock.receiveShadow = true;
    grottoGroup.add(rock);
  }

  // Lush mossy woodland crown blanketing the 12x10 cavern roof (#6FA85B)
  const mossCaps: Array<[number, number, number, number, number, number]> = [
    [0, 6.9, -0.5, 4.1, 1.55, 3.3],
    [-3.1, 5.8, 0.3, 2.5, 1.3, 2.3],
    [3.1, 5.8, 0.3, 2.5, 1.3, 2.3],
    [0, 6.3, 2.0, 2.7, 1.0, 1.55],
  ];
  mossCaps.forEach(([mx, my, mz, sx, sy, sz], i) => {
    const cap = new THREE.Mesh(
      canopyGeo,
      i % 2 === 0 ? materials.foliagePrimary : materials.foliageLight,
    );
    cap.scale.set(sx, sy, sz);
    cap.position.set(mx, my, mz);
    cap.castShadow = true;
    grottoGroup.add(cap);
  });

  // Carved ancient stone portal framing the deep shadowed grotto mouth
  const caveDepth = new THREE.Mesh(unitBox, caveInteriorMat);
  caveDepth.scale.set(4.2, 4.0, 3.1);
  caveDepth.position.set(0, 2.0, 0.85);
  grottoGroup.add(caveDepth);

  for (const sx of [-2.35, 2.35]) {
    const jamb = new THREE.Mesh(unitBox, materials.stoneTrim);
    jamb.scale.set(1.0, 4.1, 1.35);
    jamb.position.set(sx, 2.05, 2.6);
    jamb.castShadow = true;
    grottoGroup.add(jamb);
  }
  const lintel = new THREE.Mesh(unitBox, materials.stoneBeige);
  lintel.scale.set(6.0, 1.05, 1.65);
  lintel.position.set(0, 4.4, 2.6);
  lintel.castShadow = true;
  grottoGroup.add(lintel);

  // Seamless 4-unit mossy stone threshold apron meeting the 4-unit secret trail at z = -138
  const grottoApron = new THREE.Mesh(unitBox, forestTrailMat);
  grottoApron.scale.set(4.1, 0.07, 4.2);
  grottoApron.position.set(0, 0.024, 4.35);
  grottoApron.receiveShadow = true;
  grottoGroup.add(grottoApron);

  for (const [fx, fz, fr] of [
    [-0.65, 3.6, 1.05],
    [0.62, 4.9, 0.95],
  ]) {
    const stepFlag = new THREE.Mesh(unitCyl, materials.stoneTrim);
    stepFlag.scale.set(fr, 0.07, fr * 0.85);
    stepFlag.position.set(fx, 0.05, fz);
    stepFlag.receiveShadow = true;
    grottoGroup.add(stepFlag);
  }

  // Warm softly glowing golden sanctuary lantern (#D9A441) resting on a stone altar inside
  const altar = new THREE.Mesh(unitCyl, materials.stoneTrim);
  altar.scale.set(0.95, 1.25, 0.95);
  altar.position.set(0, 0.62, 1.95);
  grottoGroup.add(altar);

  const secretLantern = new THREE.Mesh(unitSphere, materials.lanternGlow);
  secretLantern.scale.set(0.52, 0.66, 0.52);
  secretLantern.position.set(0, 1.68, 1.95);
  grottoGroup.add(secretLantern);

  const lanternCap = new THREE.Mesh(unitCyl, materials.lanternGold);
  lanternCap.scale.set(0.58, 0.22, 0.58);
  lanternCap.position.set(0, 2.28, 1.95);
  grottoGroup.add(lanternCap);

  group.add(grottoGroup);

  // ---------------------------------------------------------------------------
  // 6. Ten Towering Trees (12-16u tall, #6FA85B), 4u Bushes, 24 Ferns & Flowers
  // ---------------------------------------------------------------------------
  const buildAdventureTree = (spec: AdventureTreeSpec): THREE.Group => {
    const rand = seededRand(spec.seed * 97);
    const tGroup = new THREE.Group();
    tGroup.name = spec.id;
    tGroup.position.set(spec.x, 0, spec.z);

    const H = spec.height; // strictly 12.6 .. 15.8 (within 12..16)
    const trunkH = H * 0.43;
    const crownR = H * 0.31;

    const shadow = new THREE.Mesh(contactPlane, materials.contactShadow);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.018;
    shadow.scale.set(crownR * 2.15, crownR * 2.15, 1);
    tGroup.add(shadow);

    const trunk = new THREE.Mesh(trunkGeo, materials.woodTimber);
    trunk.scale.set(1.05, trunkH, 1.05);
    trunk.position.y = trunkH * 0.5;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    tGroup.add(trunk);

    const topY = H - crownR;
    const mainCanopy = new THREE.Mesh(canopyGeo, materials.foliagePrimary);
    mainCanopy.position.set(0, topY, 0);
    mainCanopy.scale.set(crownR * 1.08, crownR, crownR * 1.08);
    mainCanopy.castShadow = true;
    mainCanopy.receiveShadow = true;
    tGroup.add(mainCanopy);

    // 5 generous lush canopy lobes forming a grand rounded storybook woodland silhouette
    const lobeMats = [materials.foliageLight, materials.foliagePrimary, materials.foliageDeep];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + rand() * 0.4;
      const dist = crownR * (0.56 + rand() * 0.14);
      const lobeR = crownR * (0.68 + rand() * 0.14);
      const lobe = new THREE.Mesh(canopyGeo, lobeMats[i % lobeMats.length]);
      lobe.position.set(
        Math.cos(a) * dist,
        topY - crownR * (0.28 + (i % 2) * 0.14),
        Math.sin(a) * dist,
      );
      lobe.scale.set(lobeR, lobeR * 0.84, lobeR);
      lobe.castShadow = true;
      lobe.receiveShadow = true;
      tGroup.add(lobe);
    }

    return tGroup;
  };

  for (const tree of ADVENTURE_TREES) {
    group.add(buildAdventureTree(tree));
  }

  // 12 lush 4-unit-wide woodland bushes with subtle discrete wildflowers
  for (const bush of ADVENTURE_BUSHES) {
    const rand = seededRand(bush.seed * 67);
    const bGroup = new THREE.Group();
    bGroup.name = bush.id;
    bGroup.position.set(bush.x, 0, bush.z);

    const r = bush.radius; // 2.0 (diameter = 4.0)
    const shadow = new THREE.Mesh(contactPlane, materials.contactShadow);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.018;
    shadow.scale.set(r * 2.25, r * 2.25, 1);
    bGroup.add(shadow);

    const core = new THREE.Mesh(canopyGeo, materials.foliagePrimary);
    core.position.set(0, r * 0.56, 0);
    core.scale.set(r * 0.86, r * 0.68, r * 0.86);
    core.castShadow = true;
    core.receiveShadow = true;
    bGroup.add(core);

    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + rand();
      const lobe = new THREE.Mesh(
        canopyGeo,
        i % 2 === 0 ? materials.foliageLight : materials.foliageDeep,
      );
      lobe.position.set(Math.cos(a) * r * 0.44, r * 0.42, Math.sin(a) * r * 0.44);
      lobe.scale.set(r * 0.56, r * 0.46, r * 0.56);
      lobe.castShadow = true;
      bGroup.add(lobe);
    }

    if (bush.hasFlowers) {
      const fMat = getFlowerMat(bush.flowerTone);
      for (let f = 0; f < 6; f++) {
        const a = (f / 6) * Math.PI * 2 + rand() * 0.5;
        const fr = r * (0.28 + rand() * 0.48);
        const bloom = new THREE.Mesh(unitSphere, fMat);
        bloom.scale.set(0.24, 0.2, 0.24);
        bloom.position.set(Math.cos(a) * fr, r * (0.64 + rand() * 0.34), Math.sin(a) * fr);
        bGroup.add(bloom);
      }
    }

    group.add(bGroup);
  }

  // 24 generous woodland fern clusters
  for (const fern of ADVENTURE_FERNS) {
    const fMesh = new THREE.Mesh(fernGeo, fernMat);
    fMesh.name = fern.id;
    fMesh.position.set(fern.x, 0.025, fern.z);
    fMesh.rotation.y = fern.rotationY;
    fMesh.scale.setScalar(fern.scale);
    fMesh.castShadow = true;
    fMesh.receiveShadow = true;
    group.add(fMesh);
  }

  // Subtle wildflower tufts scattered gently around the 40x40 clearing rim
  const wildRand = seededRand(3371);
  const wildTones: Array<'cream' | 'rose' | 'lavender'> = ['cream', 'rose', 'lavender'];
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + 0.18;
    const rx = ADVENTURE_CONFIG.clearingCenterX + Math.cos(a) * (16.5 + wildRand() * 3.2);
    const rz = ADVENTURE_CONFIG.clearingCenterZ + Math.sin(a) * (16.5 + wildRand() * 3.2);
    let blocked = false;
    for (const p of ALL_ADVENTURE_PATHS) {
      if (circleOverlapsRect(rx, rz, 1.0, p)) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;
    for (let k = 0; k < 3; k++) {
      const bloom = new THREE.Mesh(unitSphere, getFlowerMat(wildTones[(i + k) % 3]));
      bloom.scale.set(0.24, 0.2, 0.24);
      bloom.position.set(rx + (k - 1) * 0.55, 0.22, rz + ((k % 2) - 0.5) * 0.45);
      group.add(bloom);
    }
  }

  // Instanced soft woodland grass tufts across open forest floor (zero extra draw calls)
  const blockedRects = [
    ADVENTURE_STREAM,
    ...ALL_ADVENTURE_PATHS,
    ...ADVENTURE_RUINS.map((r) => getFootprintRect(r.id, r.x, r.z, r.width, r.depth, 0, 1.5)),
    getFootprintRect(gSpec.id, gSpec.x, gSpec.z, gSpec.width, gSpec.depth, 0, 2.0),
  ];

  const gRand = seededRand(8831);
  const tufts: Array<{ x: number; z: number; rot: number; sx: number; sy: number; col: number }> = [];
  const tuftColors = [0x6da658, 0x7ab464, 0x629b4d, 0x85bd6e];

  let tries = 0;
  while (tufts.length < 200 && tries < 1800) {
    tries++;
    const x = minX + 2.5 + gRand() * (width - 5.0);
    const z = minZ + 2.5 + gRand() * (depth - 5.0);
    let blocked = false;
    for (const r of blockedRects) {
      if (circleOverlapsRect(x, z, 0.9, r)) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;
    tufts.push({
      x,
      z,
      rot: gRand() * Math.PI * 2,
      sx: 0.9 + gRand() * 0.45,
      sy: 0.72 + gRand() * 0.45,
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

  // Subtle tranquil woodland stream & secret grotto lantern glow animation
  const update = (elapsed: number) => {
    streamWater.position.y = 0.18 + Math.sin(elapsed * 1.9) * 0.012;
    for (let i = 0; i < foamStreaks.length; i++) {
      const f = foamStreaks[i];
      const offset = ((elapsed * f.speed + i * 11.4) % (width - 8)) - (width * 0.5 - 4);
      f.mesh.position.x = offset;
    }
    const pulse = 1 + Math.sin(elapsed * 2.4) * 0.06;
    secretLantern.scale.set(0.52 * pulse, 0.66 * pulse, 0.52 * pulse);
  };

  update(0.5);

  return { group, disposables, extraMaterials, update };
}
