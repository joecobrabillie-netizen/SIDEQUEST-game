import * as THREE from 'three';
import {
  LANTERN_CONFIG,
  LANTERN_PLAZA,
  LANTERN_ALLEYS,
  LANTERN_BUILDINGS,
  LANTERN_POSTS,
  LANTERN_FOUNTAINS,
  LANTERN_BENCHES,
  LANTERN_SIGNS,
  LANTERN_POTS,
  LANTERN_TREES,
  type LanternBuildingSpec,
  type LanternFountainSpec,
  type LanternPostSpec,
  type LanternPotSpec,
  type LanternTreeSpec,
} from '../lanternLayout';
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

export interface LanternDistrictBuildResult {
  group: THREE.Group;
  disposables: THREE.BufferGeometry[];
  extraMaterials: THREE.Material[];
  extraTextures: THREE.Texture[];
  update: (elapsed: number) => void;
}

/**
 * Generates a soft warm radial golden light-pool CanvasTexture (#D9A441 -> transparent)
 * for lightweight zero-cost lantern pools on cobblestones & facades.
 */
function createWarmGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0.0, 'rgba(246, 214, 128, 0.58)');
  grad.addColorStop(0.32, 'rgba(217, 164, 65, 0.34)');
  grad.addColorStop(0.68, 'rgba(217, 164, 65, 0.11)');
  grad.addColorStop(1.0, 'rgba(217, 164, 65, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGrassTuftGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const angles = [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5];

  for (let i = 0; i < angles.length; i++) {
    const a = angles[i] + (i % 2) * 0.25;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const halfW = 0.2;
    const h = 0.65 + (i % 2) * 0.14;
    const lean = 0.3;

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
 * Builds the grand-scale Cité des Lanternes directly west of Place Centrale (x in [-156, -40]):
 * - 5 cobblestone alleys (8u wide) forming a 36x36 illuminated plaza
 * - 12 imposing 6u wooden lantern posts (#7A5236) with warm golden glow (#D9A441)
 * - 6 grand half-timbered buildings (#D9C8A8 stone + #7A5236 timber, lavender/rose/brown roofs)
 *   showcasing 6 prominent warm luminous windows (>= 16u spacing between buildings)
 * - 2 decorative fountains (8u diameter), 8u benches, carved wooden signs, and 3u flower pots
 */
export function buildLanternDistrict(
  materials: MaterialLibrary,
  isSoftwareGl: boolean,
): LanternDistrictBuildResult {
  const group = new THREE.Group();
  group.name = 'LanternDistrict';
  const disposables: THREE.BufferGeometry[] = [];
  const extraMaterials: THREE.Material[] = [];
  const extraTextures: THREE.Texture[] = [];

  const glowTex = createWarmGlowTexture();
  extraTextures.push(glowTex);

  // Soft warm golden light-pool decal material (zero dynamic shadow cost)
  const warmPoolMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.86,
  });
  // Emissive warm candlelit golden core for the 12 lanterns (#D9A441)
  const lanternCoreMat = new THREE.MeshStandardMaterial({
    color: 0xfff2c6,
    emissive: new THREE.Color(PALETTE.lanternGold),
    emissiveIntensity: 1.75,
    roughness: 0.22,
    metalness: 0.0,
  });
  // Emissive warm glowing window glass for the 6 luminous facade windows
  const glowingWindowMat = new THREE.MeshStandardMaterial({
    color: 0xffe9b0,
    emissive: new THREE.Color(PALETTE.lanternGold),
    emissiveIntensity: 1.45,
    roughness: 0.28,
    metalness: 0.05,
  });
  // Lavender flower accent (#B8A6D9)
  const flowerLavender = new THREE.MeshStandardMaterial({
    color: PALETTE.roofLavender,
    roughness: 0.68,
    metalness: 0.0,
  });
  extraMaterials.push(warmPoolMat, lanternCoreMat, glowingWindowMat, flowerLavender);

  // Shared reusable geometries
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const unitCyl = new THREE.CylinderGeometry(1, 1, 1, 12);
  const unitSphere = new THREE.SphereGeometry(1, 10, 8);
  const contactPlane = new THREE.PlaneGeometry(1, 1);
  const canopyGeo = new THREE.IcosahedronGeometry(1.0, 2);
  const trunkGeo = new THREE.CylinderGeometry(0.42, 0.72, 1, 9);
  const rippleGeo = new THREE.RingGeometry(1.2, 1.48, 28);
  rippleGeo.rotateX(-Math.PI / 2);
  const grassGeo = createGrassTuftGeometry();

  // Sculpted flower planter LatheGeometry: strictly 3.0 units outer rim diameter (radius = 1.5)
  const potGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.95, 0.0),
      new THREE.Vector2(1.22, 1.25),
      new THREE.Vector2(1.5, 1.58),
      new THREE.Vector2(1.5, 1.9),
      new THREE.Vector2(1.22, 1.9),
      new THREE.Vector2(1.08, 1.52),
      new THREE.Vector2(0.0, 1.52),
    ],
    18,
  );

  disposables.push(
    unitBox,
    unitCyl,
    unitSphere,
    contactPlane,
    canopyGeo,
    trunkGeo,
    rippleGeo,
    grassGeo,
    potGeo,
  );

  const getFlowerMat = (tone: 'rose' | 'cream' | 'lavender') => {
    if (tone === 'rose') return materials.flowerRose;
    if (tone === 'cream') return materials.flowerCream;
    return flowerLavender;
  };

  // Single lightweight non-shadow-casting warm PointLight above the illuminated plaza on GPU devices
  if (!isSoftwareGl) {
    const plazaLight = new THREE.PointLight(PALETTE.lanternGold, 42, 72, 1.4);
    plazaLight.position.set(LANTERN_CONFIG.plazaCenterX, 12.5, LANTERN_CONFIG.plazaCenterZ);
    plazaLight.castShadow = false;
    group.add(plazaLight);
  }

  // ---------------------------------------------------------------------------
  // 1. Grand Western Terrain (116 x 104), 36 x 36 Illuminated Plaza & 5 Alleys (8u wide)
  // ---------------------------------------------------------------------------
  const { width, depth, minX, maxX, centerX, minZ, maxZ, plazaSize, plazaCenterX, plazaCenterZ } =
    LANTERN_CONFIG;

  const terrainGeo = new THREE.BoxGeometry(width, 0.24, depth);
  disposables.push(terrainGeo);
  const terrain = new THREE.Mesh(terrainGeo, materials.meadow);
  terrain.position.set(centerX, -0.12, 0);
  terrain.receiveShadow = true;
  terrain.name = 'LanternTerrain116x104';
  group.add(terrain);

  // 36 x 36 illuminated cobblestone plaza centered at (-98, 0)
  const plazaGeo = new THREE.BoxGeometry(plazaSize, 0.1, plazaSize);
  disposables.push(plazaGeo);
  const plazaMesh = new THREE.Mesh(plazaGeo, materials.plazaCobble);
  plazaMesh.position.set(plazaCenterX, 0.032, plazaCenterZ);
  plazaMesh.receiveShadow = true;
  plazaMesh.name = 'LanternPlaza36x36';
  group.add(plazaMesh);

  // Carved stone plaza curb border (with open 8-unit gaps for the 4 cardinal alleys)
  const plazaHalf = plazaSize * 0.5; // 18
  const alleyHalf = LANTERN_CONFIG.alleyWidth * 0.5; // 4
  const curbSegLen = plazaHalf - alleyHalf; // 14
  const curbNSGeo = new THREE.BoxGeometry(curbSegLen, 0.16, 0.55);
  const curbEWGeo = new THREE.BoxGeometry(0.55, 0.16, curbSegLen);
  disposables.push(curbNSGeo, curbEWGeo);

  for (const sz of [-1, 1]) {
    for (const sx of [-1, 1]) {
      const cNS = new THREE.Mesh(curbNSGeo, materials.stoneTrim);
      cNS.position.set(plazaCenterX + sx * (alleyHalf + curbSegLen * 0.5), 0.08, sz * plazaHalf);
      cNS.receiveShadow = true;
      group.add(cNS);

      const cEW = new THREE.Mesh(curbEWGeo, materials.stoneTrim);
      cEW.position.set(plazaCenterX + sx * plazaHalf, 0.08, sz * (alleyHalf + curbSegLen * 0.5));
      cEW.receiveShadow = true;
      group.add(cEW);
    }
  }

  // Central ornamental golden-stone compass inlay at (-98, 0) between the two 8-unit fountains
  const centerMedallionGeo = new THREE.CylinderGeometry(4.2, 4.4, 0.12, 28);
  const centerRingGeo = new THREE.RingGeometry(2.8, 3.35, 28);
  centerRingGeo.rotateX(-Math.PI / 2);
  disposables.push(centerMedallionGeo, centerRingGeo);

  const centerMedallion = new THREE.Mesh(centerMedallionGeo, materials.stoneTrim);
  centerMedallion.position.set(plazaCenterX, 0.042, 0);
  centerMedallion.receiveShadow = true;
  group.add(centerMedallion);

  const centerGoldRing = new THREE.Mesh(centerRingGeo, materials.lanternGold);
  centerGoldRing.position.set(plazaCenterX, 0.106, 0);
  group.add(centerGoldRing);

  // Warm central glow wash across the illuminated plaza
  const plazaGlow = new THREE.Mesh(contactPlane, warmPoolMat);
  plazaGlow.rotation.x = -Math.PI / 2;
  plazaGlow.position.set(plazaCenterX, 0.095, 0);
  plazaGlow.scale.set(34, 34, 1);
  group.add(plazaGlow);

  // Build all 5 cobblestone alleys (strictly 8 units wide), split into clean non-stretched segments
  for (const alley of LANTERN_ALLEYS) {
    const aw = alley.maxX - alley.minX;
    const ad = alley.maxZ - alley.minZ;
    const isEW = aw > ad;
    const len = isEW ? aw : ad;
    const segCount = Math.max(1, Math.round(len / 24));
    const segLen = len / segCount;

    const segGeo = isEW
      ? new THREE.BoxGeometry(segLen, 0.08, ad)
      : new THREE.BoxGeometry(aw, 0.08, segLen);
    const curbGeo = isEW
      ? new THREE.BoxGeometry(aw, 0.12, 0.36)
      : new THREE.BoxGeometry(0.36, 0.12, ad);
    disposables.push(segGeo, curbGeo);

    for (let s = 0; s < segCount; s++) {
      const m = new THREE.Mesh(segGeo, isEW ? materials.pathCobbleEW : materials.pathCobbleNS);
      if (isEW) {
        m.position.set(alley.minX + segLen * (s + 0.5), 0.026, (alley.minZ + alley.maxZ) * 0.5);
      } else {
        m.position.set((alley.minX + alley.maxX) * 0.5, 0.022, alley.minZ + segLen * (s + 0.5));
      }
      m.receiveShadow = true;
      group.add(m);
    }

    for (const sign of [-1, 1]) {
      const curb = new THREE.Mesh(curbGeo, materials.stoneBeige);
      if (isEW) {
        curb.position.set(
          (alley.minX + alley.maxX) * 0.5,
          0.055,
          (alley.minZ + alley.maxZ) * 0.5 + sign * (ad * 0.5 + 0.16),
        );
      } else {
        curb.position.set(
          (alley.minX + alley.maxX) * 0.5 + sign * (aw * 0.5 + 0.16),
          0.05,
          (alley.minZ + alley.maxZ) * 0.5,
        );
      }
      curb.receiveShadow = true;
      group.add(curb);
    }
  }

  // Carved stone threshold sill smoothing the Place Centrale 4u west path -> 8u East Alley at x = -40
  const sillGeo = new THREE.BoxGeometry(1.4, 0.11, 8.6);
  disposables.push(sillGeo);
  const entrySill = new THREE.Mesh(sillGeo, materials.stoneTrim);
  entrySill.position.set(maxX - 0.7, 0.04, 0);
  entrySill.receiveShadow = true;
  group.add(entrySill);

  // Welcoming Wooden Lantern Gateway Arch spanning the 8-unit East Connector Alley at x = -42.5
  const gateArch = new THREE.Group();
  gateArch.name = 'LanternGatewayArch';
  gateArch.position.set(maxX - 2.5, 0, 0);
  for (const sz of [-4.6, 4.6]) {
    const base = new THREE.Mesh(unitBox, materials.stoneTrim);
    base.scale.set(1.1, 1.0, 1.1);
    base.position.set(0, 0.5, sz);
    base.castShadow = true;
    gateArch.add(base);

    const col = new THREE.Mesh(unitBox, materials.woodTimber);
    col.scale.set(0.58, 7.2, 0.58);
    col.position.set(0, 4.1, sz);
    col.castShadow = true;
    gateArch.add(col);
  }
  const topBeam = new THREE.Mesh(unitBox, materials.woodDark);
  topBeam.scale.set(0.68, 0.65, 10.6);
  topBeam.position.set(0, 7.6, 0);
  topBeam.castShadow = true;
  gateArch.add(topBeam);

  // 3 festive hanging mini-lanterns under the gateway timber beam
  for (const lz of [-2.6, 0, 2.6]) {
    const chain = new THREE.Mesh(unitCyl, materials.ironDark);
    chain.scale.set(0.06, 0.85, 0.06);
    chain.position.set(0, 6.85, lz);
    gateArch.add(chain);

    const orb = new THREE.Mesh(unitSphere, lanternCoreMat);
    orb.scale.set(0.38, 0.48, 0.38);
    orb.position.set(0, 6.12, lz);
    gateArch.add(orb);

    const cap = new THREE.Mesh(unitCyl, materials.lanternGold);
    cap.scale.set(0.45, 0.16, 0.45);
    cap.position.set(0, 6.55, lz);
    gateArch.add(cap);
  }
  group.add(gateArch);

  // ---------------------------------------------------------------------------
  // 2. Twelve Imposing Wooden Lantern Posts (#7A5236, 6u tall, warm #D9A441 glow)
  // ---------------------------------------------------------------------------
  const lanternCores: THREE.Mesh[] = [];
  const lanternPools: THREE.Mesh[] = [];

  const buildLanternPost = (spec: LanternPostSpec, idx: number): THREE.Group => {
    const lGroup = new THREE.Group();
    lGroup.name = spec.id;
    lGroup.position.set(spec.x, 0, spec.z);

    // Orient bracket arm inward toward the plaza or alley center
    const toCenterAngle = Math.atan2(plazaCenterZ - spec.z, plazaCenterX - spec.x);
    lGroup.rotation.y = -toCenterAngle;

    const H = spec.height; // strictly 6.0 units tall

    // Carved octagonal stone pedestal base
    const baseGeo = new THREE.CylinderGeometry(0.46, 0.62, 0.85, 8);
    disposables.push(baseGeo);
    const base = new THREE.Mesh(baseGeo, materials.stoneTrim);
    base.position.y = 0.425;
    base.castShadow = true;
    base.receiveShadow = true;
    lGroup.add(base);

    // Sturdy 6-unit-tall wooden post (#7A5236)
    const post = new THREE.Mesh(unitCyl, materials.woodTimber);
    post.scale.set(0.22, H - 0.55, 0.22);
    post.position.y = 0.55 + (H - 0.55) * 0.5;
    post.castShadow = true;
    lGroup.add(post);

    // Iron collar rings & decorative finial at y = 6.0
    for (const cy of [1.6, 4.4, H - 0.12]) {
      const collar = new THREE.Mesh(unitCyl, materials.ironDark);
      collar.scale.set(0.27, 0.16, 0.27);
      collar.position.y = cy;
      lGroup.add(collar);
    }

    const topFinial = new THREE.Mesh(unitSphere, materials.lanternGold);
    topFinial.scale.set(0.24, 0.34, 0.24);
    topFinial.position.y = H + 0.12;
    lGroup.add(topFinial);

    // Timber arm bracket extending horizontally toward the walkway
    const arm = new THREE.Mesh(unitBox, materials.woodDark);
    arm.scale.set(1.35, 0.2, 0.2);
    arm.position.set(0.62, H - 0.42, 0);
    arm.castShadow = true;
    lGroup.add(arm);

    const brace = new THREE.Mesh(unitBox, materials.woodWarm);
    brace.scale.set(0.98, 0.15, 0.15);
    brace.position.set(0.42, H - 0.82, 0);
    brace.rotation.z = 0.72;
    lGroup.add(brace);

    // Imposing gilded hanging lantern cage (#D9A441) + glowing warm core
    const lx = 1.18;
    const ly = H - 1.38;

    const roofCap = new THREE.Mesh(unitCyl, materials.lanternGold);
    roofCap.scale.set(0.56, 0.26, 0.56);
    roofCap.position.set(lx, ly + 0.62, 0);
    lGroup.add(roofCap);

    const bottomBase = new THREE.Mesh(unitCyl, materials.lanternGold);
    bottomBase.scale.set(0.42, 0.18, 0.42);
    bottomBase.position.set(lx, ly - 0.55, 0);
    lGroup.add(bottomBase);

    // 4 slim gilded corner ribs framing the warm glass lantern
    for (let r = 0; r < 4; r++) {
      const ra = r * (Math.PI / 2) + Math.PI / 4;
      const rib = new THREE.Mesh(unitBox, materials.lanternGold);
      rib.scale.set(0.08, 1.05, 0.08);
      rib.position.set(lx + Math.cos(ra) * 0.44, ly + 0.04, Math.sin(ra) * 0.44);
      lGroup.add(rib);
    }

    const core = new THREE.Mesh(unitCyl, lanternCoreMat);
    core.scale.set(0.4, 0.94, 0.4);
    core.position.set(lx, ly + 0.04, 0);
    lGroup.add(core);
    lanternCores.push(core);

    // Warm golden light pool cast onto the cobblestones beneath each tall lantern
    const pool = new THREE.Mesh(contactPlane, warmPoolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(lx * 0.65, 0.098 + (idx % 3) * 0.002, 0);
    pool.scale.set(9.2, 9.2, 1);
    lGroup.add(pool);
    lanternPools.push(pool);

    return lGroup;
  };

  LANTERN_POSTS.forEach((post, idx) => {
    group.add(buildLanternPost(post, idx));
  });

  // ---------------------------------------------------------------------------
  // 3. Six Grand Half-Timbered Buildings (#D9C8A8 + #7A5236) with 6 Luminous Windows
  // ---------------------------------------------------------------------------
  const buildLanternHouse = (spec: LanternBuildingSpec): THREE.Group => {
    const bGroup = new THREE.Group();
    bGroup.name = spec.id;
    bGroup.position.set(spec.x, 0, spec.z);

    // Orient local +Z front facade toward the illuminated plaza/alley
    const rotY =
      spec.facing === 'south'
        ? 0
        : spec.facing === 'north'
          ? Math.PI
          : spec.facing === 'east'
            ? Math.PI / 2
            : -Math.PI / 2;
    bGroup.rotation.y = rotY;

    const { width: w, depth: d, height: h, roofTone } = spec;
    const roofMat = materials.roofByTone[roofTone];

    // Ground contact shadow
    const shadow = new THREE.Mesh(contactPlane, materials.contactShadow);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.018;
    shadow.scale.set(w * 1.24, d * 1.28, 1);
    bGroup.add(shadow);

    // Carved stone foundation plinth
    const plinthH = 0.9;
    const plinth = new THREE.Mesh(unitBox, materials.stoneBeige);
    plinth.scale.set(w + 0.45, plinthH, d + 0.45);
    plinth.position.y = plinthH * 0.5;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    bGroup.add(plinth);

    // Main stone plaster body (#D9C8A8)
    const wallH = h - plinthH;
    const body = new THREE.Mesh(unitBox, materials.facadeStone);
    body.scale.set(w, wallH, d);
    body.position.y = plinthH + wallH * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    bGroup.add(body);

    // Half-timbered wooden framing (#7A5236): corner posts, mid-beams, eave beams & diagonal braces
    const beamT = 0.34;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const post = new THREE.Mesh(unitBox, materials.woodTimber);
        post.scale.set(beamT, wallH + 0.1, beamT);
        post.position.set(sx * (w * 0.5), plinthH + wallH * 0.5, sz * (d * 0.5));
        post.castShadow = true;
        bGroup.add(post);
      }
    }

    // Horizontal mid-story and eave timber girts on front/back & sides
    for (const by of [plinthH + wallH * 0.52, h - 0.14]) {
      for (const sz of [-1, 1]) {
        const girt = new THREE.Mesh(unitBox, materials.woodTimber);
        girt.scale.set(w + 0.36, beamT, beamT);
        girt.position.set(0, by, sz * (d * 0.5));
        bGroup.add(girt);
      }
      for (const sx of [-1, 1]) {
        const girt = new THREE.Mesh(unitBox, materials.woodTimber);
        girt.scale.set(beamT, beamT, d + 0.36);
        girt.position.set(sx * (w * 0.5), by, 0);
        bGroup.add(girt);
      }
    }

    // Center vertical timber studs & diagonal knee braces on front facade
    for (const sx of [-w * 0.25, w * 0.25]) {
      const stud = new THREE.Mesh(unitBox, materials.woodTimber);
      stud.scale.set(0.24, wallH, 0.24);
      stud.position.set(sx, plinthH + wallH * 0.5, d * 0.5 + 0.04);
      bGroup.add(stud);
    }

    // Exposed half-timbered triangular gable walls on East/West ends
    const ridgeH = 4.4;
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-d * 0.5, 0);
    gableShape.lineTo(d * 0.5, 0);
    gableShape.lineTo(0, ridgeH);
    gableShape.closePath();
    const gableGeo = new THREE.ShapeGeometry(gableShape);
    disposables.push(gableGeo);

    for (const sx of [-1, 1]) {
      const gable = new THREE.Mesh(gableGeo, materials.facadeStone);
      gable.position.set(sx * (w * 0.5 + 0.02), h, 0);
      gable.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
      gable.castShadow = true;
      bGroup.add(gable);
    }

    // Twin overhanging sloped shingle roof slabs (lavender #B8A6D9, rose #E8A0B4, or brown #7A5236)
    const slopeLen = Math.hypot(d * 0.5 + 0.9, ridgeH + 0.35);
    const slopeAngle = Math.atan2(ridgeH, d * 0.5);
    const roofSlabGeo = new THREE.BoxGeometry(w + 1.4, 0.38, slopeLen);
    disposables.push(roofSlabGeo);

    for (const sz of [-1, 1]) {
      const slab = new THREE.Mesh(roofSlabGeo, roofMat);
      slab.position.set(
        0,
        h + ridgeH * 0.5 - 0.04,
        sz * (d * 0.25 + 0.22),
      );
      slab.rotation.x = sz * slopeAngle;
      slab.castShadow = true;
      slab.receiveShadow = true;
      bGroup.add(slab);
    }

    // Ridge beam & stone chimney
    const ridge = new THREE.Mesh(unitBox, materials.woodDark);
    ridge.scale.set(w + 1.5, 0.42, 0.45);
    ridge.position.set(0, h + ridgeH + 0.06, 0);
    bGroup.add(ridge);

    const chimney = new THREE.Mesh(unitBox, materials.stoneTrim);
    chimney.scale.set(1.35, 3.2, 1.35);
    chimney.position.set(w * 0.28, h + ridgeH * 0.72, -d * 0.22);
    chimney.castShadow = true;
    bGroup.add(chimney);

    // Carved medieval timber doorway & awning on the left half of front facade (+Z)
    const doorX = -w * 0.22;
    const door = new THREE.Mesh(unitBox, materials.woodDark);
    door.scale.set(1.9, 3.1, 0.26);
    door.position.set(doorX, plinthH + 1.55, d * 0.5 + 0.08);
    bGroup.add(door);

    const awning = new THREE.Mesh(unitBox, roofMat);
    awning.scale.set(2.5, 0.16, 1.25);
    awning.position.set(doorX, plinthH + 3.28, d * 0.5 + 0.58);
    awning.rotation.x = 0.28;
    awning.castShadow = true;
    bGroup.add(awning);

    // PROMINENT LUMINOUS GLOWING WINDOW (1 per building = strictly 6 glowing windows total!)
    const winX = w * 0.18;
    const winY = plinthH + wallH * 0.56;
    const winZ = d * 0.5 + 0.1;

    // Outer timber window surround
    const winFrame = new THREE.Mesh(unitBox, materials.woodDark);
    winFrame.scale.set(3.2, 3.0, 0.28);
    winFrame.position.set(winX, winY, winZ);
    bGroup.add(winFrame);

    // Warm golden luminous glass pane (#D9A441 emissive)
    const winGlass = new THREE.Mesh(unitBox, glowingWindowMat);
    winGlass.scale.set(2.75, 2.55, 0.32);
    winGlass.position.set(winX, winY, winZ + 0.03);
    winGlass.name = `${spec.id}-glowing-window`;
    bGroup.add(winGlass);

    // Crisp timber window mullions crossing the glowing panes
    const mullionV = new THREE.Mesh(unitBox, materials.woodDark);
    mullionV.scale.set(0.16, 2.65, 0.38);
    mullionV.position.set(winX, winY, winZ + 0.04);
    bGroup.add(mullionV);

    const mullionH = new THREE.Mesh(unitBox, materials.woodDark);
    mullionH.scale.set(2.85, 0.16, 0.38);
    mullionH.position.set(winX, winY, winZ + 0.04);
    bGroup.add(mullionH);

    // Carved stone windowsill & soft warm light pool spilling out onto the walkway
    const sill = new THREE.Mesh(unitBox, materials.stoneTrim);
    sill.scale.set(3.55, 0.28, 0.65);
    sill.position.set(winX, winY - 1.52, winZ + 0.16);
    bGroup.add(sill);

    const winPool = new THREE.Mesh(contactPlane, warmPoolMat);
    winPool.rotation.x = -Math.PI / 2;
    winPool.position.set(winX, 0.088, d * 0.5 + 2.4);
    winPool.scale.set(6.5, 5.2, 1);
    bGroup.add(winPool);

    return bGroup;
  };

  for (const bldg of LANTERN_BUILDINGS) {
    group.add(buildLanternHouse(bldg));
  }

  // ---------------------------------------------------------------------------
  // 4. Two Decorative Fountains (Strictly 8 Units Diameter) in the Illuminated Plaza
  // ---------------------------------------------------------------------------
  const fountainRipples: THREE.Mesh[] = [];
  const fountainWaterMeshes: THREE.Mesh[] = [];

  const buildLanternFountain = (spec: LanternFountainSpec): THREE.Group => {
    const fGroup = new THREE.Group();
    fGroup.name = spec.id;
    fGroup.position.set(spec.x, 0, spec.z);

    const r = spec.radius; // 4.0 (strictly 8 units diameter)

    // Wide stepped stone base plinth (8 units diameter)
    const stepGeo = new THREE.CylinderGeometry(r * 0.98, r, 0.36, 16);
    const rimOuterGeo = new THREE.CylinderGeometry(r * 0.92, r * 0.95, 0.96, 16, 1, true);
    const rimCapGeo = new THREE.TorusGeometry(r * 0.88, 0.28, 10, 20);
    rimCapGeo.rotateX(Math.PI / 2);
    const waterGeo = new THREE.CircleGeometry(r * 0.86, 20);
    waterGeo.rotateX(-Math.PI / 2);
    disposables.push(stepGeo, rimOuterGeo, rimCapGeo, waterGeo);

    const step = new THREE.Mesh(stepGeo, materials.stoneBeige);
    step.position.y = 0.18;
    step.castShadow = true;
    step.receiveShadow = true;
    fGroup.add(step);

    const wall = new THREE.Mesh(rimOuterGeo, materials.stoneTrim);
    wall.position.y = 0.68;
    wall.castShadow = true;
    wall.receiveShadow = true;
    fGroup.add(wall);

    const rimCap = new THREE.Mesh(rimCapGeo, materials.stoneTrim);
    rimCap.position.y = 1.15;
    rimCap.castShadow = true;
    fGroup.add(rimCap);

    // Sparkling turquoise fountain water (#6FB7C9)
    const water = new THREE.Mesh(waterGeo, materials.water);
    water.position.y = 0.96;
    water.receiveShadow = true;
    fGroup.add(water);
    fountainWaterMeshes.push(water);

    const ripple = new THREE.Mesh(rippleGeo, materials.waterFoam);
    ripple.position.y = 0.99;
    fGroup.add(ripple);
    fountainRipples.push(ripple);

    // Central carved stone tier column, upper basin & golden lantern crown (#D9A441)
    const stem = new THREE.Mesh(unitCyl, materials.stoneTrim);
    stem.scale.set(0.72, 2.4, 0.72);
    stem.position.y = 1.6;
    stem.castShadow = true;
    fGroup.add(stem);

    const bowlGeo = new THREE.CylinderGeometry(1.75, 0.95, 0.56, 14);
    disposables.push(bowlGeo);
    const bowl = new THREE.Mesh(bowlGeo, materials.stoneBeige);
    bowl.position.y = 2.65;
    bowl.castShadow = true;
    fGroup.add(bowl);

    const topWaterGeo = new THREE.CircleGeometry(1.48, 14);
    topWaterGeo.rotateX(-Math.PI / 2);
    disposables.push(topWaterGeo);
    const topWater = new THREE.Mesh(topWaterGeo, materials.water);
    topWater.position.y = 2.94;
    fGroup.add(topWater);

    // 4 gilded water spouts & warm golden finial lantern atop the decorative fountain
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const spout = new THREE.Mesh(unitBox, materials.lanternGold);
      spout.scale.set(0.2, 0.16, 0.65);
      spout.position.set(Math.sin(a) * 1.72, 2.74, Math.cos(a) * 1.72);
      spout.rotation.y = a;
      fGroup.add(spout);
    }

    const crownOrb = new THREE.Mesh(unitSphere, lanternCoreMat);
    crownOrb.scale.set(0.42, 0.55, 0.42);
    crownOrb.position.y = 3.72;
    fGroup.add(crownOrb);

    const crownCap = new THREE.Mesh(unitCyl, materials.lanternGold);
    crownCap.scale.set(0.5, 0.18, 0.5);
    crownCap.position.y = 4.25;
    fGroup.add(crownCap);

    return fGroup;
  };

  for (const fountain of LANTERN_FOUNTAINS) {
    group.add(buildLanternFountain(fountain));
  }

  // ---------------------------------------------------------------------------
  // 5. Four Grand Plaza Benches (Strictly 8 Units Long x 2 Units Deep)
  // ---------------------------------------------------------------------------
  for (const spec of LANTERN_BENCHES) {
    const bGroup = new THREE.Group();
    bGroup.name = spec.id;
    bGroup.position.set(spec.x, 0, spec.z);
    bGroup.rotation.y = spec.rotationY;

    const len = spec.length; // 8.0 units
    const dep = spec.depth; // 2.0 units

    const shadow = new THREE.Mesh(contactPlane, materials.contactShadow);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.085;
    shadow.scale.set(len + 0.8, dep + 0.7, 1);
    bGroup.add(shadow);

    // 4 carved stone support pedestals across the 8-unit span
    for (const sx of [-3.2, -1.1, 1.1, 3.2]) {
      const leg = new THREE.Mesh(unitBox, materials.stoneTrim);
      leg.scale.set(0.44, 0.82, dep - 0.2);
      leg.position.set(sx, 0.45, 0);
      leg.castShadow = true;
      leg.receiveShadow = true;
      bGroup.add(leg);

      const upright = new THREE.Mesh(unitBox, materials.ironDark);
      upright.scale.set(0.14, 1.08, 0.14);
      upright.position.set(sx, 1.32, -0.76);
      upright.rotation.x = -0.15;
      bGroup.add(upright);
    }

    // 4 broad timber seat planks (full 8.0 length)
    for (const sz of [-0.64, -0.21, 0.21, 0.64]) {
      const slat = new THREE.Mesh(unitBox, materials.woodTimber);
      slat.scale.set(len, 0.15, 0.35);
      slat.position.set(0, 0.92, sz);
      slat.castShadow = true;
      bGroup.add(slat);
    }

    // Side armrests with gilded finials
    for (const sideX of [-len * 0.5 + 0.18, len * 0.5 - 0.18]) {
      const armPost = new THREE.Mesh(unitBox, materials.woodDark);
      armPost.scale.set(0.18, 0.48, 0.18);
      armPost.position.set(sideX, 1.16, 0.72);
      bGroup.add(armPost);

      const arm = new THREE.Mesh(unitBox, materials.woodWarm);
      arm.scale.set(0.28, 0.15, dep - 0.3);
      arm.position.set(sideX, 1.44, 0);
      bGroup.add(arm);

      const knob = new THREE.Mesh(unitSphere, materials.lanternGold);
      knob.scale.set(0.12, 0.12, 0.12);
      knob.position.set(sideX, 1.56, 0.76);
      bGroup.add(knob);
    }

    // 2 long timber backrest slats (full 8.0 length)
    for (const sy of [1.34, 1.76]) {
      const back = new THREE.Mesh(unitBox, materials.woodWarm);
      back.scale.set(len, 0.28, 0.14);
      back.position.set(0, sy, -0.82 - (sy - 1.34) * 0.15);
      back.rotation.x = -0.15;
      back.castShadow = true;
      bGroup.add(back);
    }

    group.add(bGroup);
  }

  // ---------------------------------------------------------------------------
  // 6. Four Carved Wooden Wayfinding Signs & Eight Flower Pots (3u Diameter)
  // ---------------------------------------------------------------------------
  for (const sign of LANTERN_SIGNS) {
    const sGroup = new THREE.Group();
    sGroup.name = sign.id;
    sGroup.position.set(sign.x, 0, sign.z);
    sGroup.rotation.y = sign.rotationY;

    const pole = new THREE.Mesh(unitCyl, materials.woodTimber);
    pole.scale.set(0.2, 3.8, 0.2);
    pole.position.y = 1.9;
    pole.castShadow = true;
    sGroup.add(pole);

    const crossbar = new THREE.Mesh(unitBox, materials.woodDark);
    crossbar.scale.set(2.1, 0.18, 0.18);
    crossbar.position.set(0.85, 3.45, 0);
    sGroup.add(crossbar);

    const board = new THREE.Mesh(unitBox, materials.woodWarm);
    board.scale.set(1.75, 1.05, 0.14);
    board.position.set(0.95, 2.75, 0);
    board.castShadow = true;
    sGroup.add(board);

    const parchment = new THREE.Mesh(unitBox, materials.stoneTrim);
    parchment.scale.set(1.42, 0.72, 0.17);
    parchment.position.set(0.95, 2.75, 0);
    sGroup.add(parchment);

    const cap = new THREE.Mesh(unitSphere, materials.lanternGold);
    cap.scale.set(0.22, 0.22, 0.22);
    cap.position.y = 3.92;
    sGroup.add(cap);

    group.add(sGroup);
  }

  const buildLanternPot = (spec: LanternPotSpec): THREE.Group => {
    const pGroup = new THREE.Group();
    pGroup.name = spec.id;
    pGroup.position.set(spec.x, 0, spec.z);

    const shadow = new THREE.Mesh(contactPlane, materials.contactShadow);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.088;
    shadow.scale.set(spec.diameter * 1.32, spec.diameter * 1.32, 1);
    pGroup.add(shadow);

    const pot = new THREE.Mesh(
      potGeo,
      spec.flowerTone === 'cream' ? materials.stoneBeige : materials.terracotta,
    );
    pot.castShadow = true;
    pot.receiveShadow = true;
    pGroup.add(pot);

    const foliage = new THREE.Mesh(unitSphere, materials.foliagePrimary);
    foliage.scale.set(1.32, 0.85, 1.32);
    foliage.position.y = 2.05;
    foliage.castShadow = true;
    pGroup.add(foliage);

    const fMat = getFlowerMat(spec.flowerTone);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const rad = i === 0 ? 0.12 : 0.76;
      const by = i === 0 ? 2.85 : 2.52 + (i % 2) * 0.16;
      const bloom = new THREE.Mesh(unitSphere, fMat);
      bloom.scale.set(0.38, 0.32, 0.38);
      bloom.position.set(Math.cos(a) * rad, by, Math.sin(a) * rad);
      pGroup.add(bloom);
    }

    return pGroup;
  };

  for (const pot of LANTERN_POTS) {
    group.add(buildLanternPot(pot));
  }

  // ---------------------------------------------------------------------------
  // 7. Six Soft Rounded Perimeter Trees (#6FA85B) & Instanced Meadow Grass
  // ---------------------------------------------------------------------------
  const buildPerimeterTree = (spec: LanternTreeSpec): THREE.Group => {
    const rand = seededRand(spec.seed * 89);
    const tGroup = new THREE.Group();
    tGroup.name = spec.id;
    tGroup.position.set(spec.x, 0, spec.z);

    const H = spec.height;
    const trunkH = H * 0.43;
    const crownR = H * 0.31;

    const shadow = new THREE.Mesh(contactPlane, materials.contactShadow);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.018;
    shadow.scale.set(crownR * 2.15, crownR * 2.15, 1);
    tGroup.add(shadow);

    const trunk = new THREE.Mesh(trunkGeo, materials.woodTimber);
    trunk.scale.set(0.95, trunkH, 0.95);
    trunk.position.y = trunkH * 0.5;
    trunk.castShadow = true;
    tGroup.add(trunk);

    const topY = H - crownR;
    const mainCanopy = new THREE.Mesh(canopyGeo, materials.foliagePrimary);
    mainCanopy.position.set(0, topY, 0);
    mainCanopy.scale.set(crownR * 1.06, crownR, crownR * 1.06);
    mainCanopy.castShadow = true;
    tGroup.add(mainCanopy);

    const lobeMats = [materials.foliageLight, materials.foliagePrimary, materials.foliageDeep];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + rand() * 0.5;
      const dist = crownR * 0.56;
      const lobeR = crownR * 0.68;
      const lobe = new THREE.Mesh(canopyGeo, lobeMats[i % lobeMats.length]);
      lobe.position.set(Math.cos(a) * dist, topY - crownR * 0.28, Math.sin(a) * dist);
      lobe.scale.set(lobeR, lobeR * 0.86, lobeR);
      lobe.castShadow = true;
      tGroup.add(lobe);
    }

    return tGroup;
  };

  for (const tree of LANTERN_TREES) {
    group.add(buildPerimeterTree(tree));
  }

  // Instanced grass tufts across open lawn areas outside plaza, alleys, and buildings
  const blockedRects = [
    LANTERN_PLAZA,
    ...LANTERN_ALLEYS,
    ...LANTERN_BUILDINGS.map((b) => getFootprintRect(b.id, b.x, b.z, b.width, b.depth, 0, 1.8)),
  ];

  const gRand = seededRand(4409);
  const tufts: Array<{ x: number; z: number; rot: number; sx: number; sy: number; col: number }> = [];
  const tuftColors = [0x74ae60, 0x82bc6c, 0x69a355, 0x8bc275];

  let tries = 0;
  while (tufts.length < 150 && tries < 1400) {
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
      sx: 0.85 + gRand() * 0.4,
      sy: 0.65 + gRand() * 0.4,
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

  // Subtle warm candlelit lantern pulse & fountain water ripple animation
  const update = (elapsed: number) => {
    for (let i = 0; i < lanternCores.length; i++) {
      const pulse = 1 + Math.sin(elapsed * 2.6 + i * 0.85) * 0.045;
      lanternCores[i].scale.set(0.4 * pulse, 0.94 * pulse, 0.4 * pulse);
      const pScale = 9.2 * (1 + Math.sin(elapsed * 2.6 + i * 0.85) * 0.03);
      lanternPools[i].scale.set(pScale, pScale, 1);
    }
    for (let i = 0; i < fountainWaterMeshes.length; i++) {
      fountainWaterMeshes[i].position.y = 0.96 + Math.sin(elapsed * 1.8 + i * 1.4) * 0.014;
    }
    for (let i = 0; i < fountainRipples.length; i++) {
      const phase = (elapsed * 0.36 + i * 0.45) % 1;
      const scale = 0.55 + phase * 1.45;
      fountainRipples[i].scale.set(scale, 1, scale);
    }
  };

  update(0.4);

  return { group, disposables, extraMaterials, extraTextures, update };
}
