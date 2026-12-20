import * as THREE from 'three';
import {
  BIOME_GROUND_PATCHES,
  NATURAL_TRANSITION_PATHS,
  RIVER_BRIDGES,
  RIVER_CONTROL_POINTS,
  TRANSITION_ARCHWAYS,
  TRANSITION_CLIFF_STAIRS,
  TRANSITION_CROSSROADS,
  TRANSITION_CUL_DE_SACS,
  TRANSITION_WAYPOINT_HUTS,
  VALLEY_TRANSITION_HILLS,
  WORLD_RIVER_WIDTH,
  distanceToAnyRoadOrRiver,
  isPointInsideAnyExpandedDistrict,
  sampleSmoothPolyline,
  type CliffStairSpec,
  type NaturalTransitionPathSpec,
  type RiverBridgeSpec,
  type TransitionArchwaySpec,
  type TransitionWaypointHutSpec,
} from '../naturalTransitionsLayout';
import type { MaterialLibrary } from '../materials';
import { PALETTE } from '../palette';

export interface NaturalTransitionsStats {
  bridges: number;
  cliffStairs: number;
  crossroads: number;
  culDeSacs: number;
  shortcuts: number;
  secondaryPaths: number;
  forestTrees: number;
  snowTrees: number;
  valleyHills: number;
  archways: number;
  waypointHuts: number;
}

export interface NaturalTransitionsBuildResult {
  group: THREE.Group;
  disposables: THREE.BufferGeometry[];
  extraMaterials: THREE.Material[];
  extraTextures: THREE.Texture[];
  update: (elapsed: number) => void;
  stats: NaturalTransitionsStats;
}

/**
 * Deterministic pseudo-random generator for natural organic forest & snow tree scatter.
 */
function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

/**
 * Generates a soft feathered radial alpha mask texture so biome ground pads (Forest moss,
 * Snowy alpine pass) melt organically into the valley meadow with zero hard borders.
 */
function createFeatheredMaskTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size * 0.5,
      size * 0.5,
      size * 0.14,
      size * 0.5,
      size * 0.5,
      size * 0.5,
    );
    grad.addColorStop(0.0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.55, 'rgba(255,255,255,0.86)');
    grad.addColorStop(0.82, 'rgba(255,255,255,0.34)');
    grad.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds a smooth upward-facing curved ribbon BufferGeometry along a sampled 2D polyline.
 * Uses counter-clockwise winding when viewed from +Y so FrontSide faces cleanly upward.
 */
function createCurveRibbonGeometry(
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
    const nx = -pt.dirZ;
    const nz = pt.dirX;

    const vBase = i * 2;
    positions[vBase * 3] = pt.x - nx * halfWidth;
    positions[vBase * 3 + 1] = yTop;
    positions[vBase * 3 + 2] = pt.z - nz * halfWidth;

    positions[(vBase + 1) * 3] = pt.x + nx * halfWidth;
    positions[(vBase + 1) * 3 + 1] = yTop;
    positions[(vBase + 1) * 3 + 2] = pt.z + nz * halfWidth;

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
 * Builds one grand arched stone/timber bridge spanning La Rivière Claire.
 */
function buildRiverBridge(
  spec: RiverBridgeSpec,
  materials: MaterialLibrary,
  unitBox: THREE.BufferGeometry,
  unitCyl: THREE.BufferGeometry,
  castShadows: boolean,
): THREE.Group {
  const g = new THREE.Group();
  g.name = spec.id;
  g.position.set(spec.x, 0, spec.z);
  g.rotation.y = spec.rotationY;

  const span = spec.length;
  const bw = spec.width;
  const archPeak = 1.45;
  const segments = 9;
  const segLen = span / segments;

  const deckPrimaryMat =
    spec.style === 'stone-arch'
      ? materials.plazaCobble
      : spec.style === 'garden-stone'
        ? materials.stoneTrim
        : materials.woodWarm;
  const deckAltMat =
    spec.style === 'timber-arch' ? materials.woodTimber : materials.stoneBeige;
  const railMat = spec.style === 'timber-arch' ? materials.woodTimber : materials.stoneBeige;
  const capMat = spec.style === 'garden-stone' ? materials.stoneTrim : materials.woodDark;

  // Twin masonry bridge abutments & river piers grounded below water surface
  for (const sz of [-1, 1]) {
    const abutment = new THREE.Mesh(unitBox, materials.stoneDark);
    abutment.scale.set(bw + 1.2, 1.35, 3.2);
    abutment.position.set(0, 0.22, sz * (span * 0.45));
    abutment.castShadow = castShadows;
    abutment.receiveShadow = true;
    g.add(abutment);

    const pier = new THREE.Mesh(unitBox, materials.stoneBeige);
    pier.scale.set(bw + 0.5, 1.9, 1.35);
    pier.position.set(0, 0.45, sz * (span * 0.24));
    pier.castShadow = castShadows;
    pier.receiveShadow = true;
    g.add(pier);
  }

  // Arched segmented bridge roadway + side stringers + parapets
  for (let i = 0; i < segments; i++) {
    const u0 = i / segments;
    const u1 = (i + 1) / segments;
    const uMid = (u0 + u1) * 0.5;
    const y0 = 0.08 + Math.sin(u0 * Math.PI) * archPeak;
    const y1 = 0.08 + Math.sin(u1 * Math.PI) * archPeak;
    const yMid = (y0 + y1) * 0.5;
    const zMid = (uMid - 0.5) * span;
    const tilt = Math.atan2(y1 - y0, segLen);
    const plankLen = Math.hypot(segLen, y1 - y0) + 0.12;

    const deck = new THREE.Mesh(unitBox, i % 2 === 0 ? deckPrimaryMat : deckAltMat);
    deck.scale.set(bw, 0.26, plankLen);
    deck.position.set(0, yMid, zMid);
    deck.rotation.x = -tilt;
    deck.castShadow = castShadows;
    deck.receiveShadow = true;
    g.add(deck);

    for (const sx of [-1, 1]) {
      const girder = new THREE.Mesh(unitBox, materials.stoneDark);
      girder.scale.set(0.32, 0.44, plankLen + 0.06);
      girder.position.set(sx * (bw * 0.5 - 0.14), yMid - 0.16, zMid);
      girder.rotation.x = -tilt;
      g.add(girder);

      const rail = new THREE.Mesh(unitBox, railMat);
      rail.scale.set(0.28, spec.style === 'timber-arch' ? 0.2 : 0.88, plankLen + 0.06);
      rail.position.set(
        sx * (bw * 0.5 - 0.12),
        yMid + (spec.style === 'timber-arch' ? 1.05 : 0.54),
        zMid,
      );
      rail.rotation.x = -tilt;
      rail.castShadow = castShadows;
      g.add(rail);

      const coping = new THREE.Mesh(unitBox, capMat);
      coping.scale.set(0.38, 0.14, plankLen + 0.08);
      coping.position.set(sx * (bw * 0.5 - 0.12), yMid + 1.08, zMid);
      coping.rotation.x = -tilt;
      g.add(coping);
    }
  }

  // Bridge posts + warm glowing bridgehead lanterns at all 4 corners (and flower pots on garden bridge)
  const postSteps = 6;
  for (let i = 0; i <= postSteps; i++) {
    const u = i / postSteps;
    const yBase = 0.08 + Math.sin(u * Math.PI) * archPeak;
    const zPos = (u - 0.5) * (span - 0.7);
    const isEnd = i === 0 || i === postSteps;
    for (const sx of [-1, 1]) {
      const post = new THREE.Mesh(
        isEnd ? unitBox : unitCyl,
        isEnd ? materials.stoneTrim : materials.woodTimber,
      );
      post.scale.set(isEnd ? 0.56 : 0.13, isEnd ? 1.65 : 1.15, isEnd ? 0.56 : 0.13);
      post.position.set(sx * (bw * 0.5 - 0.12), yBase + (isEnd ? 0.82 : 0.58), zPos);
      post.castShadow = castShadows;
      g.add(post);

      if (isEnd) {
        const lGlow = new THREE.Mesh(unitBox, materials.lanternGlow);
        lGlow.scale.set(0.42, 0.54, 0.42);
        lGlow.position.set(sx * (bw * 0.5 - 0.12), yBase + 1.92, zPos);
        g.add(lGlow);

        const lCap = new THREE.Mesh(unitBox, materials.ironDark);
        lCap.scale.set(0.56, 0.16, 0.56);
        lCap.position.set(sx * (bw * 0.5 - 0.12), yBase + 2.26, zPos);
        g.add(lCap);
      } else if (spec.style === 'garden-stone' && i === 3) {
        const planter = new THREE.Mesh(unitBox, materials.terracotta);
        planter.scale.set(0.58, 0.36, 0.9);
        planter.position.set(sx * (bw * 0.5 - 0.12), yBase + 1.28, zPos);
        g.add(planter);

        const blooms = new THREE.Mesh(unitBox, materials.flowerRose);
        blooms.scale.set(0.5, 0.24, 0.78);
        blooms.position.set(sx * (bw * 0.5 - 0.12), yBase + 1.54, zPos);
        g.add(blooms);
      }
    }
  }

  return g;
}

/**
 * Builds a dramatic sculpted rocky cliff escarpment with a broad 10-step carved stone staircase,
 * handrails, panoramic summit platform, bench, and beacon lantern.
 */
function buildCliffWithStaircase(
  spec: CliffStairSpec,
  materials: MaterialLibrary,
  snowMat: THREE.Material,
  cliffRockMat: THREE.Material,
  cliffAlpineMat: THREE.Material,
  unitBox: THREE.BufferGeometry,
  rockGeo: THREE.BufferGeometry,
  castShadows: boolean,
): THREE.Group {
  const g = new THREE.Group();
  g.name = spec.id;
  g.position.set(spec.x, 0, spec.z);
  g.rotation.y = spec.rotationY;

  const isSnow = spec.theme === 'alpine-snow';
  const rockMat = isSnow ? cliffAlpineMat : cliffRockMat;
  const capMat = isSnow ? snowMat : materials.foliagePrimary;
  const w = spec.width;
  const d = spec.depth;
  const h = spec.height;

  // Main stepped cliff rock body (3 tiered strata for natural geological profile)
  for (let tier = 0; tier < 3; tier++) {
    const f = 1 - tier * 0.14;
    const tierH = h / 3;
    const slab = new THREE.Mesh(unitBox, tier === 1 ? materials.stoneDark : rockMat);
    slab.scale.set(w * f, tierH + 0.35, d * f);
    slab.position.set(0, tierH * (tier + 0.5), -tier * 0.6);
    slab.castShadow = castShadows;
    slab.receiveShadow = true;
    g.add(slab);
  }

  // Sculpted jagged rocky crags flanking the cliff walls
  for (let i = 0; i < spec.cragCount; i++) {
    const t = spec.cragCount > 1 ? i / (spec.cragCount - 1) - 0.5 : 0;
    if (Math.abs(t) < 0.16) continue; // Keep central staircase corridor wide open!
    const crag = new THREE.Mesh(rockGeo, i % 2 === 0 ? rockMat : materials.stoneDark);
    const ch = h * (0.55 + (i % 3) * 0.14);
    crag.scale.set(4.8, ch * 0.65, 4.2);
    crag.position.set(t * w * 0.88, ch * 0.42, d * 0.34);
    crag.rotation.set(0.12 * i, i * 0.9, 0.06 * i);
    crag.castShadow = castShadows;
    crag.receiveShadow = true;
    g.add(crag);

    if (isSnow) {
      const snowCap = new THREE.Mesh(rockGeo, snowMat);
      snowCap.scale.set(3.8, 1.15, 3.2);
      snowCap.position.set(t * w * 0.88, ch * 0.84, d * 0.32);
      g.add(snowCap);
    }
  }

  // Grassy or snow-covered cliff summit cap + paved stone belvedere landing
  const summitCap = new THREE.Mesh(unitBox, capMat);
  summitCap.scale.set(w * 0.74, 0.42, d * 0.74);
  summitCap.position.set(0, h + 0.18, -1.2);
  summitCap.receiveShadow = true;
  g.add(summitCap);

  const landing = new THREE.Mesh(unitBox, materials.plazaCobble);
  landing.scale.set(8.2, 0.18, 6.4);
  landing.position.set(0, h + 0.44, -0.4);
  landing.receiveShadow = true;
  g.add(landing);

  // Summit overlook bench + warm beacon lantern
  const bench = new THREE.Mesh(unitBox, materials.woodWarm);
  bench.scale.set(3.4, 0.24, 0.76);
  bench.position.set(-2.1, h + 0.95, -2.2);
  g.add(bench);

  const lPole = new THREE.Mesh(unitBox, materials.woodTimber);
  lPole.scale.set(0.24, 4.2, 0.24);
  lPole.position.set(3.2, h + 2.5, -1.8);
  g.add(lPole);

  const lGlow = new THREE.Mesh(unitBox, materials.lanternGlow);
  lGlow.scale.set(0.54, 0.68, 0.54);
  lGlow.position.set(3.2, h + 4.7, -1.8);
  g.add(lGlow);

  // Broad 10-step carved stone cliff staircase descending smoothly along +Z
  const stepCount = 10;
  const stairW = 5.4;
  const runTotal = 10.5;
  const stepRun = runTotal / stepCount;
  const startZ = d * 0.36;

  for (let i = 0; i < stepCount; i++) {
    const frac = (stepCount - i) / stepCount;
    const stepH = h * frac + 0.35;
    const step = new THREE.Mesh(
      unitBox,
      isSnow && i % 3 === 0 ? snowMat : i % 2 === 0 ? materials.stoneTrim : materials.stoneBeige,
    );
    step.scale.set(stairW, stepH, stepRun + 0.14);
    step.position.set(0, stepH * 0.5, startZ + stepRun * (i + 0.5));
    step.castShadow = castShadows;
    step.receiveShadow = true;
    g.add(step);
  }

  // Stepped stone cheek walls & wooden handrails flanking the cliff stairs
  const slopeAngle = Math.atan2(h, runTotal);
  const railLen = Math.hypot(h, runTotal) + 0.8;
  for (const sx of [-1, 1]) {
    const rail = new THREE.Mesh(unitBox, materials.woodTimber);
    rail.scale.set(0.24, 0.24, railLen);
    rail.position.set(sx * (stairW * 0.5 + 0.24), h * 0.5 + 1.25, startZ + runTotal * 0.5);
    rail.rotation.x = slopeAngle;
    g.add(rail);

    for (let p = 0; p <= 3; p++) {
      const pu = p / 3;
      const py = h * (1 - pu) + 0.4;
      const pz = startZ + runTotal * pu;
      const post = new THREE.Mesh(unitBox, materials.stoneDark);
      post.scale.set(0.46, 1.35, 0.46);
      post.position.set(sx * (stairW * 0.5 + 0.24), py + 0.42, pz);
      g.add(post);
      if (p === 0 || p === 3) {
        const capGlow = new THREE.Mesh(unitBox, materials.lanternGlow);
        capGlow.scale.set(0.36, 0.42, 0.36);
        capGlow.position.set(sx * (stairW * 0.5 + 0.24), py + 1.3, pz);
        g.add(capGlow);
      }
    }
  }

  return g;
}

/**
 * Builds an architectural gateway straddling a transition road to telegraph the approaching district.
 */
function buildTransitionArchway(
  spec: TransitionArchwaySpec,
  materials: MaterialLibrary,
  snowMat: THREE.Material,
  unitBox: THREE.BufferGeometry,
  unitCyl: THREE.BufferGeometry,
  castShadows: boolean,
): THREE.Group {
  const g = new THREE.Group();
  g.name = spec.id;
  g.position.set(spec.x, 0, spec.z);
  g.rotation.y = spec.rotationY;

  const halfS = spec.spanWidth * 0.5;
  const h = spec.theme === 'lantern' ? 7.2 : 6.2;

  const pillarMat =
    spec.theme === 'artisan' || spec.theme === 'forest'
      ? materials.stoneBeige
      : materials.woodTimber;
  const lintelMat =
    spec.theme === 'forest' ? materials.stoneDark : materials.woodTimber;

  for (const sx of [-1, 1]) {
    const plinth = new THREE.Mesh(unitBox, materials.stoneDark);
    plinth.scale.set(1.35, 0.9, 1.35);
    plinth.position.set(sx * halfS, 0.45, 0);
    g.add(plinth);

    const pillar = new THREE.Mesh(unitBox, pillarMat);
    pillar.scale.set(0.82, h, 0.82);
    pillar.position.set(sx * halfS, h * 0.5, 0);
    pillar.castShadow = castShadows;
    pillar.receiveShadow = true;
    g.add(pillar);
  }

  // Overhead crossbeam lintel + pitched rooflet or flower pergola beams
  const lintel = new THREE.Mesh(unitBox, lintelMat);
  lintel.scale.set(spec.spanWidth + 2.2, 0.62, 0.95);
  lintel.position.set(0, h + 0.1, 0);
  lintel.castShadow = castShadows;
  g.add(lintel);

  if (spec.theme === 'garden') {
    // Sunlit rose & foliage pergola overhead
    for (let i = -2; i <= 2; i++) {
      const rafter = new THREE.Mesh(unitBox, materials.woodWarm);
      rafter.scale.set(0.24, 0.24, 2.2);
      rafter.position.set(i * (spec.spanWidth * 0.22), h + 0.45, 0);
      g.add(rafter);
    }
    const vines = new THREE.Mesh(unitBox, materials.foliagePrimary);
    vines.scale.set(spec.spanWidth + 1.2, 0.34, 1.4);
    vines.position.set(0, h + 0.65, 0);
    g.add(vines);

    const blossoms = new THREE.Mesh(unitBox, materials.flowerRose);
    blossoms.scale.set(spec.spanWidth * 0.82, 0.22, 1.0);
    blossoms.position.set(0, h + 0.88, 0);
    g.add(blossoms);
  } else {
    const roofMat =
      spec.theme === 'lantern'
        ? materials.roofByTone.lavender
        : spec.theme === 'artisan'
          ? materials.roofByTone.brown
          : spec.theme === 'snow'
            ? snowMat
            : materials.foliageDeep;
    const roofCap = new THREE.Mesh(unitBox, roofMat);
    roofCap.scale.set(spec.spanWidth + 2.8, 0.56, 1.75);
    roofCap.position.set(0, h + 0.68, 0);
    roofCap.castShadow = castShadows;
    g.add(roofCap);
  }

  // Hanging warm lanterns beneath the archway
  const lanternXs = spec.theme === 'lantern' ? [-2.2, 0, 2.2] : [-halfS + 0.85, halfS - 0.85];
  for (const lx of lanternXs) {
    const chain = new THREE.Mesh(unitCyl, materials.ironDark);
    chain.scale.set(0.05, 0.72, 0.05);
    chain.position.set(lx, h - 0.4, 0);
    g.add(chain);

    const glow = new THREE.Mesh(unitBox, materials.lanternGlow);
    glow.scale.set(0.46, 0.6, 0.46);
    glow.position.set(lx, h - 0.96, 0);
    g.add(glow);
  }

  return g;
}

/**
 * Builds a small charming wayside architectural refuge/tollhouse heralding a neighboring biome.
 */
function buildWaypointHut(
  spec: TransitionWaypointHutSpec,
  materials: MaterialLibrary,
  snowMat: THREE.Material,
  unitBox: THREE.BufferGeometry,
  castShadows: boolean,
): THREE.Group {
  const g = new THREE.Group();
  g.name = spec.id;
  g.position.set(spec.x, 0, spec.z);
  g.rotation.y = spec.rotationY;

  const w = 6.2;
  const d = 5.0;
  const h = 3.8;
  const rh = 2.4;

  const plinth = new THREE.Mesh(unitBox, materials.stoneDark);
  plinth.scale.set(w + 0.4, 0.48, d + 0.4);
  plinth.position.y = 0.24;
  g.add(plinth);

  const wallMat =
    spec.theme === 'forest' ? materials.woodWarm : materials.facadeStone;
  const body = new THREE.Mesh(unitBox, wallMat);
  body.scale.set(w, h, d);
  body.position.y = 0.48 + h * 0.5;
  body.castShadow = castShadows;
  body.receiveShadow = true;
  g.add(body);

  // Corner timber posts
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(unitBox, materials.woodTimber);
      post.scale.set(0.26, h + 0.1, 0.26);
      post.position.set(sx * (w * 0.5 + 0.02), 0.48 + h * 0.5, sz * (d * 0.5 + 0.02));
      g.add(post);
    }
  }

  // Door + glowing warm windows
  const door = new THREE.Mesh(unitBox, materials.woodDark);
  door.scale.set(1.25, 2.15, 0.16);
  door.position.set(0, 0.48 + 1.07, d * 0.5 + 0.06);
  g.add(door);

  const winMat = spec.theme === 'lantern' ? materials.lanternGlow : materials.windowWarm;
  for (const sx of [-1, 1]) {
    const pane = new THREE.Mesh(unitBox, winMat);
    pane.scale.set(0.95, 0.98, 0.16);
    pane.position.set(sx * 1.9, 0.48 + 2.1, d * 0.5 + 0.06);
    g.add(pane);
  }

  // Twin sloped roof (snow-laden on winter refuge!)
  const roofMat =
    spec.theme === 'lantern'
      ? materials.roofByTone.lavender
      : spec.theme === 'artisan'
        ? materials.roofByTone.rose
        : materials.roofByTone.brown;
  const halfSpan = (d + 1.4) * 0.5;
  const slopeLen = Math.hypot(halfSpan, rh);
  const slopeAngle = Math.atan2(rh, halfSpan);

  for (const sz of [-1, 1]) {
    const slope = new THREE.Mesh(unitBox, roofMat);
    slope.scale.set(w + 1.3, 0.26, slopeLen + 0.2);
    slope.position.set(0, 0.48 + h + rh * 0.5, sz * (halfSpan * 0.5));
    slope.rotation.x = sz * slopeAngle;
    slope.castShadow = castShadows;
    g.add(slope);

    if (spec.theme === 'snow') {
      const snowBlanket = new THREE.Mesh(unitBox, snowMat);
      snowBlanket.scale.set(w + 1.15, 0.22, slopeLen + 0.1);
      snowBlanket.position.set(0, 0.48 + h + rh * 0.5 + 0.2, sz * (halfSpan * 0.5));
      snowBlanket.rotation.x = sz * slopeAngle;
      g.add(snowBlanket);
    }
  }

  // Warm lantern outside the refuge door
  const sconce = new THREE.Mesh(unitBox, materials.lanternGlow);
  sconce.scale.set(0.32, 0.42, 0.32);
  sconce.position.set(1.0, 2.55, d * 0.5 + 0.24);
  g.add(sconce);

  return g;
}

/**
 * Builds all natural inter-district transitions:
 * - Full-world flowing river ("La Rivière Claire") with 4 sculpted arched bridges
 * - Organic road network: Grand Axe, secondary trails, 4 crossroads, 3 shortcuts & 3 cul-de-sacs
 * - 2 dramatic rocky cliffs with 10-step carved stone staircases & summit overlooks
 * - Dense Forest (InstancedMesh pines/oaks + mossy floor), Snowy Zone (snow-capped firs + feathered snow ground),
 *   and mid-valley rolling hills
 * - Architectural transition gateways & wayside refuges heralding each neighboring district
 */
export function buildNaturalTransitions(
  materials: MaterialLibrary,
  isSoftwareGl = false,
): NaturalTransitionsBuildResult {
  const group = new THREE.Group();
  group.name = 'NaturalDistrictTransitions';

  const disposables: THREE.BufferGeometry[] = [];
  const extraMaterials: THREE.Material[] = [];
  const extraTextures: THREE.Texture[] = [];
  const castShadows = !isSoftwareGl;

  // Shared base geometries
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const unitCyl = new THREE.CylinderGeometry(1, 1, 1, 10);
  const coneGeo = new THREE.ConeGeometry(1, 1, 8);
  const canopyGeo = new THREE.IcosahedronGeometry(1, 1);
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const hillGeo = new THREE.SphereGeometry(1, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5);
  const patchPlane = new THREE.PlaneGeometry(1, 1);
  patchPlane.rotateX(-Math.PI / 2);
  const discGeo = new THREE.CylinderGeometry(1, 1, 0.08, 20);
  disposables.push(unitBox, unitCyl, coneGeo, canopyGeo, rockGeo, hillGeo, patchPlane, discGeo);

  // Biome-specific materials harmoniously calibrated to SIDEQUEST's palette
  const featherMask = createFeatheredMaskTexture();
  extraTextures.push(featherMask);

  const forestFloorMat = new THREE.MeshStandardMaterial({
    color: 0x4f7f44,
    alphaMap: featherMask,
    transparent: true,
    depthWrite: false,
    roughness: 0.96,
    metalness: 0.0,
  });
  const forestPineLeafMat = new THREE.MeshStandardMaterial({
    color: 0x3f703d,
    roughness: 0.88,
    metalness: 0.0,
  });
  const forestPineDeepMat = new THREE.MeshStandardMaterial({
    color: 0x335c35,
    roughness: 0.9,
    metalness: 0.0,
  });
  const snowFrostRimMat = new THREE.MeshStandardMaterial({
    color: 0xcbe0e6,
    alphaMap: featherMask,
    transparent: true,
    depthWrite: false,
    roughness: 0.9,
    metalness: 0.0,
  });
  const snowGroundMat = new THREE.MeshStandardMaterial({
    color: 0xf1f6fa,
    alphaMap: featherMask,
    transparent: true,
    depthWrite: false,
    roughness: 0.84,
    metalness: 0.02,
  });
  const snowSolidMat = new THREE.MeshStandardMaterial({
    color: 0xf2f7fb,
    roughness: 0.82,
    metalness: 0.02,
  });
  const snowPineMat = new THREE.MeshStandardMaterial({
    color: 0x3d6858,
    roughness: 0.86,
    metalness: 0.0,
  });
  const cliffSandstoneMat = new THREE.MeshStandardMaterial({
    color: 0xa29582,
    roughness: 0.9,
    metalness: 0.02,
    flatShading: true,
  });
  const cliffAlpineMat = new THREE.MeshStandardMaterial({
    color: 0x86939e,
    roughness: 0.88,
    metalness: 0.04,
    flatShading: true,
  });
  const riverbankMat = new THREE.MeshStandardMaterial({
    color: 0xc9bc9a,
    roughness: 0.92,
    metalness: 0.0,
  });
  const dirtTrailMat = new THREE.MeshStandardMaterial({
    color: 0xc7ad82,
    roughness: 0.93,
    metalness: 0.0,
  });
  const forestTrailMat = new THREE.MeshStandardMaterial({
    color: 0x99876a,
    roughness: 0.94,
    metalness: 0.0,
  });
  const snowPathMat = new THREE.MeshStandardMaterial({
    color: 0xdce6ed,
    roughness: 0.86,
    metalness: 0.02,
  });
  const gardenGravelMat = new THREE.MeshStandardMaterial({
    color: 0xe3d7be,
    roughness: 0.88,
    metalness: 0.0,
  });
  const hillMeadowMat = new THREE.MeshStandardMaterial({
    color: 0x6ba258,
    roughness: 0.95,
    metalness: 0.0,
  });
  const hillForestMat = new THREE.MeshStandardMaterial({
    color: 0x4b7941,
    roughness: 0.96,
    metalness: 0.0,
  });
  const riverFoamMat = new THREE.MeshStandardMaterial({
    color: PALETTE.waterFoam,
    roughness: 0.35,
    metalness: 0.0,
    transparent: true,
    opacity: 0.72,
  });

  extraMaterials.push(
    forestFloorMat,
    forestPineLeafMat,
    forestPineDeepMat,
    snowFrostRimMat,
    snowGroundMat,
    snowSolidMat,
    snowPineMat,
    cliffSandstoneMat,
    cliffAlpineMat,
    riverbankMat,
    dirtTrailMat,
    forestTrailMat,
    snowPathMat,
    gardenGravelMat,
    hillMeadowMat,
    hillForestMat,
    riverFoamMat,
  );

  // -------------------------------------------------------------------------
  // 1. Feathered Biome Ground Transitions (Forest & Snowy Zone)
  // -------------------------------------------------------------------------
  for (let i = 0; i < BIOME_GROUND_PATCHES.length; i++) {
    const p = BIOME_GROUND_PATCHES[i];
    if (p.biome === 'snow') {
      // Soft outer frost halo so green meadow gradually cools into snow (XZ plane scaling!)
      const halo = new THREE.Mesh(patchPlane, snowFrostRimMat);
      halo.position.set(p.x, -0.022 + i * 0.0005, p.z);
      halo.scale.set(p.radiusX * 2.5, 1, p.radiusZ * 2.5);
      halo.rotation.y = p.rotationY;
      halo.receiveShadow = true;
      group.add(halo);

      const core = new THREE.Mesh(patchPlane, snowGroundMat);
      core.position.set(p.x, -0.014 + i * 0.0005, p.z);
      core.scale.set(p.radiusX * 1.95, 1, p.radiusZ * 1.95);
      core.rotation.y = p.rotationY;
      core.receiveShadow = true;
      group.add(core);
    } else if (p.biome === 'forest') {
      const floor = new THREE.Mesh(patchPlane, forestFloorMat);
      floor.position.set(p.x, -0.02 + i * 0.0005, p.z);
      floor.scale.set(p.radiusX * 2.2, 1, p.radiusZ * 2.2);
      floor.rotation.y = p.rotationY;
      floor.receiveShadow = true;
      group.add(floor);
    }
  }

  // -------------------------------------------------------------------------
  // 2. Full-World Flowing River ("La Rivière Claire") + Animated Foam Ribbons
  // -------------------------------------------------------------------------
  const sampledRiver = sampleSmoothPolyline(RIVER_CONTROL_POINTS, 12);

  const bankGeo = createCurveRibbonGeometry(
    sampledRiver,
    WORLD_RIVER_WIDTH * 0.5 + 2.8,
    0.004,
    24,
  );
  const waterGeo = createCurveRibbonGeometry(sampledRiver, WORLD_RIVER_WIDTH * 0.5, 0.028, 22);
  disposables.push(bankGeo, waterGeo);

  const bankMesh = new THREE.Mesh(bankGeo, riverbankMat);
  bankMesh.name = 'RiverBanks';
  bankMesh.receiveShadow = true;
  group.add(bankMesh);

  const waterMesh = new THREE.Mesh(waterGeo, materials.water);
  waterMesh.name = 'WorldRiverWater';
  waterMesh.receiveShadow = true;
  group.add(waterMesh);

  // Subtle flowing foam streaks drifting along the river surface
  const riverFoamMeshes: Array<{ mesh: THREE.Mesh; baseIdx: number; lateral: number }> = [];
  const foamStreakCount = 16;
  for (let i = 0; i < foamStreakCount; i++) {
    const idx = Math.floor(((i + 0.5) / foamStreakCount) * (sampledRiver.length - 2));
    const pt = sampledRiver[idx];
    const lateral = (i % 3 - 1) * 3.1;
    const foam = new THREE.Mesh(unitBox, riverFoamMat);
    foam.scale.set(0.42, 0.02, 5.2);
    foam.position.set(pt.x - pt.dirZ * lateral, 0.048, pt.z + pt.dirX * lateral);
    foam.rotation.y = Math.atan2(pt.dirX, pt.dirZ);
    group.add(foam);
    riverFoamMeshes.push({ mesh: foam, baseIdx: idx, lateral });
  }

  // Scattered mossy river boulders along both banks (avoiding bridges)
  const rngRiver = seededRandom(4207);
  for (let i = 4; i < sampledRiver.length - 4; i += 4) {
    const pt = sampledRiver[i];
    const side = i % 8 === 0 ? 1 : -1;
    const bx = pt.x + -pt.dirZ * side * (WORLD_RIVER_WIDTH * 0.5 + 1.4 + rngRiver() * 1.4);
    const bz = pt.z + pt.dirX * side * (WORLD_RIVER_WIDTH * 0.5 + 1.4 + rngRiver() * 1.4);
    const nearBridge = RIVER_BRIDGES.some((br) => Math.hypot(bx - br.x, bz - br.z) < 16);
    if (nearBridge || isPointInsideAnyExpandedDistrict(bx, bz, 3)) continue;

    const boulder = new THREE.Mesh(rockGeo, i % 3 === 0 ? materials.stoneBeige : materials.stoneDark);
    const sc = 0.8 + rngRiver() * 1.1;
    boulder.scale.set(1.25 * sc, 0.62 * sc, 1.05 * sc);
    boulder.position.set(bx, 0.34 * sc, bz);
    boulder.rotation.set(0.15, rngRiver() * Math.PI * 2, 0.08);
    boulder.receiveShadow = true;
    group.add(boulder);
  }

  // -------------------------------------------------------------------------
  // 3. 4 Grand Sculpted Bridges Spanning La Rivière Claire
  // -------------------------------------------------------------------------
  for (const br of RIVER_BRIDGES) {
    group.add(buildRiverBridge(br, materials, unitBox, unitCyl, castShadows));
  }

  // -------------------------------------------------------------------------
  // 4. Organic Road Network: Grand Axe, Secondary Paths, Shortcuts & Cul-de-Sacs
  // -------------------------------------------------------------------------
  const getPathMat = (p: NaturalTransitionPathSpec): THREE.Material => {
    switch (p.surface) {
      case 'cobble':
        return materials.pathCobbleNS;
      case 'dirt-trail':
        return dirtTrailMat;
      case 'forest-moss':
        return forestTrailMat;
      case 'snow-stone':
        return snowPathMat;
      case 'garden-gravel':
        return gardenGravelMat;
    }
  };

  for (let i = 0; i < NATURAL_TRANSITION_PATHS.length; i++) {
    const p = NATURAL_TRANSITION_PATHS[i];
    const sampled = sampleSmoothPolyline(p.controlPoints, 10);
    const yRoad = p.kind === 'main-axis' ? 0.068 : 0.052 + (i % 4) * 0.0025;
    const ribbonGeo = createCurveRibbonGeometry(sampled, p.width * 0.5, yRoad, 20);
    disposables.push(ribbonGeo);

    const mesh = new THREE.Mesh(ribbonGeo, getPathMat(p));
    mesh.name = p.id;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // -------------------------------------------------------------------------
  // 5. 4 Sculpted Crossroads (Carrefours) & 3 Scenic Cul-de-Sacs
  // -------------------------------------------------------------------------
  for (const cr of TRANSITION_CROSSROADS) {
    const cg = new THREE.Group();
    cg.name = cr.id;
    cg.position.set(cr.x, 0, cr.z);

    const plazaDisc = new THREE.Mesh(discGeo, materials.plazaCobble);
    plazaDisc.scale.set(cr.radius, 1, cr.radius);
    plazaDisc.position.y = 0.045;
    plazaDisc.receiveShadow = true;
    cg.add(plazaDisc);

    const innerRing = new THREE.Mesh(discGeo, materials.stoneTrim);
    innerRing.scale.set(cr.radius * 0.34, 1.3, cr.radius * 0.34);
    innerRing.position.y = 0.062;
    cg.add(innerRing);

    if (cr.hasSignpost) {
      const pole = new THREE.Mesh(unitCyl, materials.woodTimber);
      pole.scale.set(0.18, 3.8, 0.18);
      pole.position.set(0, 1.9, 0);
      pole.castShadow = castShadows;
      cg.add(pole);

      for (let a = 0; a < 3; a++) {
        const arm = new THREE.Mesh(unitBox, materials.woodWarm);
        arm.scale.set(1.75, 0.34, 0.12);
        arm.position.set(Math.cos(a * 2.1) * 0.65, 3.35 - a * 0.42, Math.sin(a * 2.1) * 0.65);
        arm.rotation.y = a * 2.1;
        cg.add(arm);
      }
    }

    if (cr.hasLantern) {
      const lx = cr.radius * 0.72;
      const lPole = new THREE.Mesh(unitCyl, materials.woodTimber);
      lPole.scale.set(0.15, 4.6, 0.15);
      lPole.position.set(lx, 2.3, -1.6);
      cg.add(lPole);

      const lGlow = new THREE.Mesh(unitBox, materials.lanternGlow);
      lGlow.scale.set(0.46, 0.6, 0.46);
      lGlow.position.set(lx, 4.8, -1.6);
      cg.add(lGlow);
    }

    if (cr.hasBench) {
      const bench = new THREE.Mesh(unitBox, materials.woodWarm);
      bench.scale.set(3.0, 0.22, 0.72);
      bench.position.set(-cr.radius * 0.68, 0.62, 1.8);
      bench.rotation.y = 0.6;
      cg.add(bench);
    }

    group.add(cg);
  }

  for (const cds of TRANSITION_CUL_DE_SACS) {
    const ng = new THREE.Group();
    ng.name = cds.id;
    ng.position.set(cds.x, 0, cds.z);

    const floorMat =
      cds.theme === 'snow'
        ? snowPathMat
        : cds.theme === 'forest'
          ? materials.stoneBeige
          : materials.plazaCobble;
    const disc = new THREE.Mesh(discGeo, floorMat);
    disc.scale.set(cds.radius, 1, cds.radius);
    disc.position.y = 0.044;
    disc.receiveShadow = true;
    ng.add(disc);

    // Cozy overlook bench + glowing sanctuary lantern + centerpiece boulder/flower pot
    const bench = new THREE.Mesh(unitBox, materials.woodWarm);
    bench.scale.set(3.2, 0.22, 0.74);
    bench.position.set(0, 0.62, -cds.radius * 0.56);
    ng.add(bench);

    const lPole = new THREE.Mesh(unitCyl, materials.woodTimber);
    lPole.scale.set(0.16, 4.4, 0.16);
    lPole.position.set(cds.radius * 0.54, 2.2, -1.2);
    ng.add(lPole);

    const lGlow = new THREE.Mesh(unitBox, materials.lanternGlow);
    lGlow.scale.set(0.48, 0.62, 0.48);
    lGlow.position.set(cds.radius * 0.54, 4.6, -1.2);
    ng.add(lGlow);

    const centerpiece = new THREE.Mesh(
      rockGeo,
      cds.theme === 'snow' ? snowSolidMat : materials.stoneTrim,
    );
    centerpiece.scale.set(1.35, 1.25, 1.35);
    centerpiece.position.set(-cds.radius * 0.48, 0.85, 0.6);
    ng.add(centerpiece);

    group.add(ng);
  }

  // -------------------------------------------------------------------------
  // 6. 2 Sculpted Cliffs with 10-Step Stone Staircases
  // -------------------------------------------------------------------------
  for (const cl of TRANSITION_CLIFF_STAIRS) {
    group.add(
      buildCliffWithStaircase(
        cl,
        materials,
        snowSolidMat,
        cliffSandstoneMat,
        cliffAlpineMat,
        unitBox,
        rockGeo,
        castShadows,
      ),
    );
  }

  // -------------------------------------------------------------------------
  // 7. Mid-Valley Rolling Hills (Meadow, Forest, & Snow-Capped Alpine Foothills)
  // -------------------------------------------------------------------------
  for (const h of VALLEY_TRANSITION_HILLS) {
    const hg = new THREE.Group();
    hg.name = h.id;
    hg.position.set(h.x, -0.4, h.z);
    hg.rotation.y = h.rotationY;

    const baseMat =
      h.tone === 'snow'
        ? cliffAlpineMat
        : h.tone === 'forest'
          ? hillForestMat
          : hillMeadowMat;
    const base = new THREE.Mesh(hillGeo, baseMat);
    base.scale.set(h.radiusX, h.height, h.radiusZ);
    base.receiveShadow = true;
    hg.add(base);

    if (h.tone === 'snow') {
      const cap = new THREE.Mesh(hillGeo, snowSolidMat);
      cap.scale.set(h.radiusX * 0.86, h.height * 0.62, h.radiusZ * 0.86);
      cap.position.y = h.height * 0.42;
      cap.receiveShadow = true;
      hg.add(cap);
    }

    group.add(hg);
  }

  // -------------------------------------------------------------------------
  // 8. Architectural Transition Gateways & Wayside Huts
  // -------------------------------------------------------------------------
  for (const a of TRANSITION_ARCHWAYS) {
    group.add(buildTransitionArchway(a, materials, snowSolidMat, unitBox, unitCyl, castShadows));
  }
  for (const hut of TRANSITION_WAYPOINT_HUTS) {
    group.add(buildWaypointHut(hut, materials, snowSolidMat, unitBox, castShadows));
  }

  // -------------------------------------------------------------------------
  // 9. Dense Forest Trees (InstancedMesh) & Snow-Capped Alpine Firs (InstancedMesh)
  // -------------------------------------------------------------------------
  const forestSpots: Array<{ x: number; z: number; sc: number }> = [];
  const rngForest = seededRandom(8813);
  for (let attempt = 0; attempt < 420 && forestSpots.length < 95; attempt++) {
    const x = -278 + rngForest() * 255;
    const z = -238 + rngForest() * 145;
    // Keep strictly inside the NW forest zone, outside districts, roads, river, crossroads & cul-de-sacs
    if (isPointInsideAnyExpandedDistrict(x, z, 8.5)) continue;
    if (distanceToAnyRoadOrRiver(x, z) < 7.5) continue;
    if (TRANSITION_CROSSROADS.some((c) => Math.hypot(x - c.x, z - c.z) < c.radius + 5)) continue;
    if (TRANSITION_CUL_DE_SACS.some((c) => Math.hypot(x - c.x, z - c.z) < c.radius + 5)) continue;
    if (TRANSITION_WAYPOINT_HUTS.some((h) => Math.hypot(x - h.x, z - h.z) < 11)) continue;
    if (forestSpots.some((p) => Math.hypot(x - p.x, z - p.z) < 9.5)) continue;
    forestSpots.push({ x, z, sc: 0.92 + rngForest() * 0.55 });
  }

  const dummy = new THREE.Object3D();
  if (forestSpots.length > 0) {
    const fCount = forestSpots.length;
    const fTrunks = new THREE.InstancedMesh(unitCyl, materials.woodTimber, fCount);
    const fTier1 = new THREE.InstancedMesh(coneGeo, forestPineDeepMat, fCount);
    const fTier2 = new THREE.InstancedMesh(coneGeo, forestPineLeafMat, fCount);
    const fTier3 = new THREE.InstancedMesh(coneGeo, materials.foliagePrimary, fCount);
    fTrunks.castShadow = castShadows;
    fTier1.castShadow = castShadows;
    fTier2.castShadow = castShadows;

    for (let i = 0; i < fCount; i++) {
      const { x, z, sc } = forestSpots[i];
      const trunkH = 3.2 * sc;
      dummy.position.set(x, trunkH * 0.5, z);
      dummy.rotation.set(0, i * 0.9, 0);
      dummy.scale.set(0.38 * sc, trunkH, 0.38 * sc);
      dummy.updateMatrix();
      fTrunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x, trunkH + 2.1 * sc, z);
      dummy.scale.set(2.85 * sc, 4.2 * sc, 2.85 * sc);
      dummy.updateMatrix();
      fTier1.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x, trunkH + 4.3 * sc, z);
      dummy.scale.set(2.25 * sc, 3.6 * sc, 2.25 * sc);
      dummy.updateMatrix();
      fTier2.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x, trunkH + 6.2 * sc, z);
      dummy.scale.set(1.45 * sc, 2.8 * sc, 1.45 * sc);
      dummy.updateMatrix();
      fTier3.setMatrixAt(i, dummy.matrix);
    }
    fTrunks.instanceMatrix.needsUpdate = true;
    fTier1.instanceMatrix.needsUpdate = true;
    fTier2.instanceMatrix.needsUpdate = true;
    fTier3.instanceMatrix.needsUpdate = true;
    fTrunks.computeBoundingSphere();
    fTier1.computeBoundingSphere();
    fTier2.computeBoundingSphere();
    fTier3.computeBoundingSphere();
    group.add(fTrunks, fTier1, fTier2, fTier3);
  }

  const snowSpots: Array<{ x: number; z: number; sc: number }> = [];
  const rngSnow = seededRandom(9941);
  for (let attempt = 0; attempt < 380 && snowSpots.length < 75; attempt++) {
    const x = 34 + rngSnow() * 215;
    const z = -268 + rngSnow() * 124;
    if (isPointInsideAnyExpandedDistrict(x, z, 8.5)) continue;
    if (distanceToAnyRoadOrRiver(x, z) < 7.5) continue;
    if (TRANSITION_CLIFF_STAIRS.some((c) => Math.hypot(x - c.x, z - c.z) < 24)) continue;
    if (TRANSITION_CUL_DE_SACS.some((c) => Math.hypot(x - c.x, z - c.z) < c.radius + 5)) continue;
    if (TRANSITION_WAYPOINT_HUTS.some((h) => Math.hypot(x - h.x, z - h.z) < 11)) continue;
    if (snowSpots.some((p) => Math.hypot(x - p.x, z - p.z) < 9.5)) continue;
    snowSpots.push({ x, z, sc: 0.95 + rngSnow() * 0.55 });
  }

  if (snowSpots.length > 0) {
    const sCount = snowSpots.length;
    const sTrunks = new THREE.InstancedMesh(unitCyl, materials.woodDark, sCount);
    const sTier1 = new THREE.InstancedMesh(coneGeo, snowPineMat, sCount);
    const sTier2 = new THREE.InstancedMesh(coneGeo, snowPineMat, sCount);
    const sSnowCap = new THREE.InstancedMesh(coneGeo, snowSolidMat, sCount);
    sTrunks.castShadow = castShadows;
    sTier1.castShadow = castShadows;
    sSnowCap.castShadow = castShadows;

    for (let i = 0; i < sCount; i++) {
      const { x, z, sc } = snowSpots[i];
      const trunkH = 2.9 * sc;
      dummy.position.set(x, trunkH * 0.5, z);
      dummy.rotation.set(0, i * 1.1, 0);
      dummy.scale.set(0.36 * sc, trunkH, 0.36 * sc);
      dummy.updateMatrix();
      sTrunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x, trunkH + 2.0 * sc, z);
      dummy.scale.set(2.75 * sc, 4.1 * sc, 2.75 * sc);
      dummy.updateMatrix();
      sTier1.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x, trunkH + 4.1 * sc, z);
      dummy.scale.set(2.1 * sc, 3.4 * sc, 2.1 * sc);
      dummy.updateMatrix();
      sTier2.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x, trunkH + 5.95 * sc, z);
      dummy.scale.set(1.48 * sc, 2.75 * sc, 1.48 * sc);
      dummy.updateMatrix();
      sSnowCap.setMatrixAt(i, dummy.matrix);
    }
    sTrunks.instanceMatrix.needsUpdate = true;
    sTier1.instanceMatrix.needsUpdate = true;
    sTier2.instanceMatrix.needsUpdate = true;
    sSnowCap.instanceMatrix.needsUpdate = true;
    sTrunks.computeBoundingSphere();
    sTier1.computeBoundingSphere();
    sTier2.computeBoundingSphere();
    sSnowCap.computeBoundingSphere();
    group.add(sTrunks, sTier1, sTier2, sSnowCap);
  }

  // Gentle river water-foam flow animation (zero allocations per frame!)
  const riverSegCount = sampledRiver.length - 1;
  const update = (elapsed: number): void => {
    const drift = elapsed * 1.15;
    for (let i = 0; i < riverFoamMeshes.length; i++) {
      const item = riverFoamMeshes[i];
      const fIdx = (item.baseIdx + drift) % riverSegCount;
      const i0 = Math.floor(fIdx);
      const i1 = (i0 + 1) % sampledRiver.length;
      const frac = fIdx - i0;
      const p0 = sampledRiver[i0];
      const p1 = sampledRiver[i1];
      const rx = p0.x + (p1.x - p0.x) * frac;
      const rz = p0.z + (p1.z - p0.z) * frac;
      const dx = p0.dirX + (p1.dirX - p0.dirX) * frac;
      const dz = p0.dirZ + (p1.dirZ - p0.dirZ) * frac;
      item.mesh.position.x = rx - dz * item.lateral;
      item.mesh.position.z = rz + dx * item.lateral;
      item.mesh.rotation.y = Math.atan2(dx, dz);
    }
  };

  return {
    group,
    disposables,
    extraMaterials,
    extraTextures,
    update,
    stats: {
      bridges: RIVER_BRIDGES.length,
      cliffStairs: TRANSITION_CLIFF_STAIRS.length,
      crossroads: TRANSITION_CROSSROADS.length,
      culDeSacs: TRANSITION_CUL_DE_SACS.length,
      shortcuts: NATURAL_TRANSITION_PATHS.filter((p) => p.kind === 'shortcut').length,
      secondaryPaths: NATURAL_TRANSITION_PATHS.filter((p) => p.kind === 'secondary').length,
      forestTrees: forestSpots.length,
      snowTrees: snowSpots.length,
      valleyHills: VALLEY_TRANSITION_HILLS.length,
      archways: TRANSITION_ARCHWAYS.length,
      waypointHuts: TRANSITION_WAYPOINT_HUTS.length,
    },
  };
}
