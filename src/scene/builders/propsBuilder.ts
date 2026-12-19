import * as THREE from 'three';
import {
  MARKET_STALLS,
  LANTERNS,
  BENCHES,
  FLOWER_POTS,
  WORLD_CONFIG,
  type StallSpec,
  type FlowerPotSpec,
} from '../layout';
import { PALETTE } from '../palette';
import type { MaterialLibrary } from '../materials';

export interface PropsBuildResult {
  group: THREE.Group;
  disposables: THREE.BufferGeometry[];
  update: (elapsed: number) => void;
}

const PLAZA_Y = 0.07;

function surfaceYAt(x: number, z: number): number {
  const half = WORLD_CONFIG.plazaHalf;
  return Math.abs(x) <= half && Math.abs(z) <= half ? PLAZA_Y : 0.0;
}

export function buildPlazaProps(materials: MaterialLibrary): PropsBuildResult {
  const group = new THREE.Group();
  group.name = 'PlazaProps';
  const disposables: THREE.BufferGeometry[] = [];

  // Shared reusable primitives
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const unitCyl = new THREE.CylinderGeometry(1, 1, 1, 10);
  const unitSphere = new THREE.SphereGeometry(1, 10, 8);
  const contactPlane = new THREE.PlaneGeometry(1, 1);
  const hexCyl = new THREE.CylinderGeometry(0.24, 0.18, 0.52, 6);
  const hexCap = new THREE.ConeGeometry(0.32, 0.28, 6);

  // Curved bracket tube for lanterns
  const bracketCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 3.3, 0),
    new THREE.Vector3(0.45, 3.72, 0),
    new THREE.Vector3(0.95, 3.65, 0),
    new THREE.Vector3(1.05, 3.42, 0),
  ]);
  const bracketGeo = new THREE.TubeGeometry(bracketCurve, 12, 0.055, 6, false);

  // Sculpted flower planter LatheGeometry
  const potProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.3, 0.0),
    new THREE.Vector2(0.38, 0.46),
    new THREE.Vector2(0.45, 0.56),
    new THREE.Vector2(0.45, 0.66),
    new THREE.Vector2(0.36, 0.66),
    new THREE.Vector2(0.32, 0.54),
    new THREE.Vector2(0.0, 0.54),
  ];
  const potGeo = new THREE.LatheGeometry(potProfile, 16);

  // Scalloped awning front valance cylinder
  const scallopGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.08, 8);
  scallopGeo.rotateX(Math.PI / 2);

  disposables.push(
    unitBox,
    unitCyl,
    unitSphere,
    contactPlane,
    hexCyl,
    hexCap,
    bracketGeo,
    potGeo,
    scallopGeo,
  );

  // ---------------------------------------------------------------------------
  // 1. Two Boutiques with Wooden Market Stalls
  // ---------------------------------------------------------------------------
  const buildStall = (spec: StallSpec): THREE.Group => {
    const sGroup = new THREE.Group();
    sGroup.name = spec.id;
    sGroup.position.set(spec.x, surfaceYAt(spec.x, spec.z), spec.z);
    sGroup.rotation.y = spec.rotationY;

    const { width, depth, awningTone, goodsType } = spec;
    const awningMat =
      awningTone === 'lavender' ? materials.awningLavender : materials.awningRose;

    // Contact shadow
    const shadow = new THREE.Mesh(contactPlane, materials.contactShadow);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    shadow.scale.set(width * 1.25, depth * 1.35, 1);
    sGroup.add(shadow);

    // Wooden counter box & front paneled apron
    const counterH = 1.05;
    const counter = new THREE.Mesh(unitBox, materials.woodTimber);
    counter.scale.set(width - 0.18, counterH, depth * 0.56);
    counter.position.set(0, counterH * 0.5, depth * 0.16);
    counter.castShadow = true;
    counter.receiveShadow = true;
    sGroup.add(counter);

    // Overhanging wooden counter tabletop
    const tabletop = new THREE.Mesh(unitBox, materials.woodWarm);
    tabletop.scale.set(width + 0.16, 0.14, depth * 0.7);
    tabletop.position.set(0, counterH + 0.07, depth * 0.18);
    tabletop.castShadow = true;
    tabletop.receiveShadow = true;
    sGroup.add(tabletop);

    // Cream woven cloth draped down front counter
    const cloth = new THREE.Mesh(unitBox, materials.creamCloth);
    cloth.scale.set(width * 0.72, 0.42, 0.05);
    cloth.position.set(0, counterH - 0.12, depth * 0.52);
    sGroup.add(cloth);

    // Four timber corner posts (taller in back for pitched canopy)
    const frontH = 2.65;
    const backH = 3.12;
    const postPositions: Array<[number, number, number]> = [
      [-width * 0.46, frontH, depth * 0.44],
      [width * 0.46, frontH, depth * 0.44],
      [-width * 0.46, backH, -depth * 0.44],
      [width * 0.46, backH, -depth * 0.44],
    ];
    for (const [px, ph, pz] of postPositions) {
      const post = new THREE.Mesh(unitBox, materials.woodDark);
      post.scale.set(0.16, ph, 0.16);
      post.position.set(px, ph * 0.5, pz);
      post.castShadow = true;
      sGroup.add(post);
    }

    // Back wooden plank backdrop & shelf
    const backRail = new THREE.Mesh(unitBox, materials.woodTimber);
    backRail.scale.set(width - 0.1, 0.9, 0.12);
    backRail.position.set(0, 1.45, -depth * 0.42);
    backRail.castShadow = true;
    sGroup.add(backRail);

    // Striped pitched fabric awning
    const awningSlope = Math.atan2(backH - frontH, depth);
    const awningDepth = Math.hypot(depth + 0.7, backH - frontH);
    const awning = new THREE.Mesh(unitBox, awningMat);
    awning.scale.set(width + 0.55, 0.1, awningDepth);
    awning.position.set(0, (frontH + backH) * 0.5 + 0.08, 0.06);
    awning.rotation.x = awningSlope;
    awning.castShadow = true;
    awning.receiveShadow = true;
    sGroup.add(awning);

    // Scalloped front valance along awning front edge
    const scallopCount = 10;
    for (let i = 0; i < scallopCount; i++) {
      const sx = -width * 0.48 + (i / (scallopCount - 1)) * (width * 0.96);
      const sc = new THREE.Mesh(
        scallopGeo,
        i % 2 === 0
          ? awningTone === 'lavender'
            ? materials.roofByTone.lavender
            : materials.roofByTone.rose
          : materials.creamCloth,
      );
      sc.position.set(sx, frontH - 0.04, depth * 0.5 + 0.34);
      sGroup.add(sc);
    }

    // Hanging wooden shop signboard on side post
    const signArm = new THREE.Mesh(unitBox, materials.ironDark);
    signArm.scale.set(0.65, 0.06, 0.06);
    signArm.position.set(width * 0.46 + 0.3, frontH - 0.35, depth * 0.44);
    sGroup.add(signArm);

    const signBoard = new THREE.Mesh(unitBox, materials.woodWarm);
    signBoard.scale.set(0.55, 0.42, 0.07);
    signBoard.position.set(width * 0.46 + 0.35, frontH - 0.65, depth * 0.44);
    signBoard.castShadow = true;
    sGroup.add(signBoard);

    // Goods displayed on the stall counter (wooden crates + themed wares)
    const topY = counterH + 0.14;
    for (let c = -1; c <= 1; c++) {
      const crate = new THREE.Mesh(unitBox, materials.woodWarm);
      crate.scale.set(1.12, 0.22, 0.72);
      crate.position.set(c * 1.32, topY + 0.11, depth * 0.18);
      crate.castShadow = true;
      sGroup.add(crate);

      if (goodsType === 'potions') {
        for (let f = -1; f <= 1; f++) {
          const flaskMat =
            (c + f) % 2 === 0 ? materials.potionBlue : materials.potionLavender;
          const flask = new THREE.Mesh(unitSphere, flaskMat);
          flask.scale.set(0.14, 0.18, 0.14);
          flask.position.set(c * 1.32 + f * 0.3, topY + 0.34, depth * 0.18 + (f % 2) * 0.1);
          sGroup.add(flask);

          const cork = new THREE.Mesh(unitCyl, materials.lanternGold);
          cork.scale.set(0.055, 0.12, 0.055);
          cork.position.set(c * 1.32 + f * 0.3, topY + 0.5, depth * 0.18 + (f % 2) * 0.1);
          sGroup.add(cork);
        }
      } else {
        // Golden rustic bread loaves & pastry rolls
        for (let b = 0; b < 3; b++) {
          const loaf = new THREE.Mesh(unitSphere, materials.breadCrust);
          loaf.scale.set(0.26, 0.16, 0.2);
          loaf.position.set(
            c * 1.32 + (b - 1) * 0.3,
            topY + 0.28 + (b === 1 ? 0.05 : 0),
            depth * 0.18 + (b % 2 === 0 ? 0.1 : -0.08),
          );
          loaf.castShadow = true;
          sGroup.add(loaf);
        }
      }
    }

    // Small wooden barrel beside the stall
    const barrel = new THREE.Mesh(unitCyl, materials.woodTimber);
    barrel.scale.set(0.36, 0.86, 0.36);
    barrel.position.set(-width * 0.58, 0.43, depth * 0.15);
    barrel.castShadow = true;
    barrel.receiveShadow = true;
    sGroup.add(barrel);

    return sGroup;
  };

  for (const stall of MARKET_STALLS) {
    group.add(buildStall(stall));
  }

  // ---------------------------------------------------------------------------
  // 2. Four Golden Lanterns (#D9A441)
  // ---------------------------------------------------------------------------
  const lanternLights: THREE.PointLight[] = [];
  const lanternCores: THREE.Mesh[] = [];

  for (const spec of LANTERNS) {
    const lGroup = new THREE.Group();
    lGroup.name = spec.id;
    lGroup.position.set(spec.x, surfaceYAt(spec.x, spec.z), spec.z);
    lGroup.rotation.y = spec.rotationY;

    // Contact shadow
    const shadow = new THREE.Mesh(contactPlane, materials.contactShadow);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    shadow.scale.set(1.5, 1.5, 1);
    lGroup.add(shadow);

    // Carved stone pedestal base
    const stoneBase = new THREE.Mesh(unitCyl, materials.stoneTrim);
    stoneBase.scale.set(0.38, 0.58, 0.38);
    stoneBase.position.y = 0.29;
    stoneBase.castShadow = true;
    stoneBase.receiveShadow = true;
    lGroup.add(stoneBase);

    // Tapered dark wrought-iron pole
    const pole = new THREE.Mesh(unitCyl, materials.ironDark);
    pole.scale.set(0.085, 3.15, 0.085);
    pole.position.y = 2.05;
    pole.castShadow = true;
    lGroup.add(pole);

    // Gilded brass decorative collar rings
    for (const ry of [0.62, 1.85, 3.25]) {
      const ring = new THREE.Mesh(unitCyl, materials.lanternGold);
      ring.scale.set(0.13, 0.1, 0.13);
      ring.position.y = ry;
      lGroup.add(ring);
    }

    // Ornate curved hanging arm
    const arm = new THREE.Mesh(bracketGeo, materials.lanternGold);
    arm.castShadow = true;
    lGroup.add(arm);

    // Hanging gilded hexagonal lantern cage (#D9A441)
    const housingX = 1.05;
    const housingY = 3.05;

    const topCap = new THREE.Mesh(hexCap, materials.lanternGold);
    topCap.position.set(housingX, housingY + 0.35, 0);
    topCap.castShadow = true;
    lGroup.add(topCap);

    const core = new THREE.Mesh(hexCyl, materials.lanternGlow);
    core.position.set(housingX, housingY, 0);
    lGroup.add(core);
    lanternCores.push(core);

    const bottomBase = new THREE.Mesh(unitCyl, materials.lanternGold);
    bottomBase.scale.set(0.22, 0.1, 0.22);
    bottomBase.position.set(housingX, housingY - 0.28, 0);
    lGroup.add(bottomBase);

    // Warm local golden glow (unshadowed, compact distance)
    const pLight = new THREE.PointLight(PALETTE.lanternGold, 2.2, 12, 2);
    pLight.position.set(housingX, housingY - 0.1, 0);
    lGroup.add(pLight);
    lanternLights.push(pLight);

    group.add(lGroup);
  }

  // ---------------------------------------------------------------------------
  // 3. Four Carved Medieval Benches
  // ---------------------------------------------------------------------------
  for (const spec of BENCHES) {
    const bGroup = new THREE.Group();
    bGroup.name = spec.id;
    bGroup.position.set(spec.x, surfaceYAt(spec.x, spec.z), spec.z);
    bGroup.rotation.y = spec.rotationY;

    const shadow = new THREE.Mesh(contactPlane, materials.contactShadow);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    shadow.scale.set(2.4, 1.25, 1);
    bGroup.add(shadow);

    // Carved stone side supports
    for (const sx of [-0.82, 0.82]) {
      const leg = new THREE.Mesh(unitBox, materials.stoneTrim);
      leg.scale.set(0.2, 0.5, 0.62);
      leg.position.set(sx, 0.25, 0);
      leg.castShadow = true;
      leg.receiveShadow = true;
      bGroup.add(leg);

      // Curved backrest iron upright
      const upright = new THREE.Mesh(unitBox, materials.ironDark);
      upright.scale.set(0.08, 0.62, 0.08);
      upright.position.set(sx, 0.78, -0.26);
      upright.rotation.x = -0.14;
      bGroup.add(upright);
    }

    // Wooden seat slats (#7A5236)
    for (const sz of [-0.18, 0.0, 0.18]) {
      const slat = new THREE.Mesh(unitBox, materials.woodTimber);
      slat.scale.set(2.05, 0.08, 0.15);
      slat.position.set(0, 0.54, sz);
      slat.castShadow = true;
      slat.receiveShadow = true;
      bGroup.add(slat);
    }

    // Wooden backrest slats
    for (const sy of [0.8, 1.02]) {
      const back = new THREE.Mesh(unitBox, materials.woodWarm);
      back.scale.set(2.05, 0.14, 0.07);
      back.position.set(0, sy, -0.28 - (sy - 0.8) * 0.15);
      back.rotation.x = -0.14;
      back.castShadow = true;
      bGroup.add(back);
    }

    group.add(bGroup);
  }

  // ---------------------------------------------------------------------------
  // 4. Flower Pots in Rose (#E8A0B4) and Cream (#F2E4C9)
  // ---------------------------------------------------------------------------
  const buildFlowerPot = (spec: FlowerPotSpec): THREE.Group => {
    const fGroup = new THREE.Group();
    fGroup.name = spec.id;
    fGroup.position.set(spec.x, surfaceYAt(spec.x, spec.z), spec.z);
    fGroup.rotation.y = spec.rotationY;
    fGroup.scale.setScalar(spec.scale);

    const shadow = new THREE.Mesh(contactPlane, materials.contactShadow);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    shadow.scale.set(1.15, 1.15, 1);
    fGroup.add(shadow);

    // Sculpted terracotta / stone pot
    const pot = new THREE.Mesh(
      potGeo,
      spec.flowerTone === 'cream' ? materials.stoneBeige : materials.terracotta,
    );
    pot.castShadow = true;
    pot.receiveShadow = true;
    fGroup.add(pot);

    // Rounded foliage cushion (#6FA85B)
    const leafCenter = new THREE.Mesh(unitSphere, materials.foliagePrimary);
    leafCenter.scale.set(0.42, 0.28, 0.42);
    leafCenter.position.y = 0.72;
    leafCenter.castShadow = true;
    fGroup.add(leafCenter);

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.35;
      const sideLeaf = new THREE.Mesh(unitSphere, materials.foliageLight);
      sideLeaf.scale.set(0.24, 0.18, 0.24);
      sideLeaf.position.set(Math.cos(a) * 0.24, 0.68, Math.sin(a) * 0.24);
      fGroup.add(sideLeaf);
    }

    // Clustered blossoms in dusty rose (#E8A0B4) and warm cream (#F2E4C9)
    const bloomCount = 6;
    for (let i = 0; i < bloomCount; i++) {
      const a = (i / bloomCount) * Math.PI * 2;
      const rad = i === 0 ? 0.04 : 0.22;
      const by = i === 0 ? 0.98 : 0.85 + (i % 2) * 0.06;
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

  for (const pot of FLOWER_POTS) {
    group.add(buildFlowerPot(pot));
  }

  // Subtle golden flicker animation for the 4 lanterns
  const update = (elapsed: number) => {
    for (let i = 0; i < lanternLights.length; i++) {
      const wave = 1 + Math.sin(elapsed * 2.4 + i * 1.7) * 0.08;
      lanternLights[i].intensity = 2.2 * wave;
      lanternCores[i].scale.setScalar(0.98 + wave * 0.02);
    }
  };

  return { group, disposables, update };
}
