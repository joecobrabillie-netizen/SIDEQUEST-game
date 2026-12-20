import * as THREE from 'three';
import { CLOCK_TOWER_SPEC, TAVERN_LANDMARK_SPEC } from '../organicWorldLayout';
import type { MaterialLibrary } from '../materials';

export interface PlaceLandmarksBuildResult {
  group: THREE.Group;
  disposables: THREE.BufferGeometry[];
  update: (elapsed: number) => void;
}

/**
 * Builds the Place Centrale architectural landmark additions in the exact SIDEQUEST
 * stylized medieval cartoon palette without altering existing houses or stalls:
 * 1. Tour de l'Horloge (Clock Tower) with 4 gilded clock faces & animated hands.
 * 2. Taverne signboard (hanging golden tankard, warm lantern, oak barrels) beside bldg-e.
 */
export function buildPlaceCentraleLandmarks(
  materials: MaterialLibrary,
): PlaceLandmarksBuildResult {
  const group = new THREE.Group();
  group.name = 'PlaceCentraleLandmarks';
  const disposables: THREE.BufferGeometry[] = [];

  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const unitCyl = new THREE.CylinderGeometry(1, 1, 1, 12);
  const dialGeo = new THREE.CircleGeometry(1.0, 24);
  const bezelGeo = new THREE.TorusGeometry(1.04, 0.1, 8, 24);
  const spireGeo = new THREE.ConeGeometry(2.85, 4.3, 4);
  const finialGeo = new THREE.OctahedronGeometry(0.32, 1);
  const contactPlane = new THREE.PlaneGeometry(1, 1);
  disposables.push(unitBox, unitCyl, dialGeo, bezelGeo, spireGeo, finialGeo, contactPlane);

  // =========================================================================
  // 1. TOUR DE L'HORLOGE (Clock Tower at (-12.8, 19.6), 4.4 x 4.4, H = 14.2)
  // =========================================================================
  const tower = new THREE.Group();
  tower.name = CLOCK_TOWER_SPEC.id;
  tower.position.set(CLOCK_TOWER_SPEC.x, 0, CLOCK_TOWER_SPEC.z);

  const w = CLOCK_TOWER_SPEC.width;
  const d = CLOCK_TOWER_SPEC.depth;

  // Grounding contact shadow
  const shadow = new THREE.Mesh(contactPlane, materials.contactShadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.018;
  shadow.scale.set(w * 1.45, d * 1.45, 1);
  tower.add(shadow);

  // Stepped stone foundation plinth
  const plinthLower = new THREE.Mesh(unitBox, materials.stoneDark);
  plinthLower.scale.set(w + 0.55, 0.65, d + 0.55);
  plinthLower.position.y = 0.325;
  plinthLower.castShadow = true;
  plinthLower.receiveShadow = true;
  tower.add(plinthLower);

  const plinthUpper = new THREE.Mesh(unitBox, materials.stoneTrim);
  plinthUpper.scale.set(w + 0.2, 0.45, d + 0.2);
  plinthUpper.position.y = 0.875;
  plinthUpper.castShadow = true;
  plinthUpper.receiveShadow = true;
  tower.add(plinthUpper);

  // Lower stone tower shaft (y = 1.1..6.6)
  const lowerShaftH = 5.5;
  const lowerShaft = new THREE.Mesh(unitBox, materials.facadeStone);
  lowerShaft.scale.set(w - 0.15, lowerShaftH, d - 0.15);
  lowerShaft.position.y = 1.1 + lowerShaftH * 0.5;
  lowerShaft.castShadow = true;
  lowerShaft.receiveShadow = true;
  tower.add(lowerShaft);

  // Corner stone quoins / pilasters
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const pilaster = new THREE.Mesh(unitBox, materials.stoneBeige);
      pilaster.scale.set(0.46, lowerShaftH + 0.2, 0.46);
      pilaster.position.set(sx * (w * 0.5 - 0.12), 1.1 + lowerShaftH * 0.5, sz * (d * 0.5 - 0.12));
      pilaster.castShadow = true;
      pilaster.receiveShadow = true;
      tower.add(pilaster);
    }
  }

  // Arched wooden entrance door facing North (-Z toward Place Centrale)
  const doorFrame = new THREE.Mesh(unitBox, materials.woodDark);
  doorFrame.scale.set(1.5, 2.3, 0.28);
  doorFrame.position.set(0, 1.9, -(d * 0.5 - 0.02));
  doorFrame.castShadow = true;
  tower.add(doorFrame);

  const doorLeaf = new THREE.Mesh(unitBox, materials.woodWarm);
  doorLeaf.scale.set(1.18, 2.05, 0.18);
  doorLeaf.position.set(0, 1.88, -(d * 0.5 + 0.06));
  tower.add(doorLeaf);

  // Warm lancet windows mid-shaft on East & North faces
  for (const [wx, wz, rotY] of [
    [0, -(d * 0.5 - 0.02), Math.PI],
    [w * 0.5 - 0.02, 0, Math.PI / 2],
    [-(w * 0.5 - 0.02), 0, -Math.PI / 2],
    [0, d * 0.5 - 0.02, 0],
  ] as const) {
    const winFrame = new THREE.Mesh(unitBox, materials.woodTimber);
    winFrame.scale.set(0.76, 1.45, 0.18);
    winFrame.position.set(wx, 4.9, wz);
    winFrame.rotation.y = rotY;
    tower.add(winFrame);

    const winPane = new THREE.Mesh(unitBox, materials.windowWarm);
    winPane.scale.set(0.54, 1.2, 0.22);
    winPane.position.set(wx, 4.9, wz);
    winPane.rotation.y = rotY;
    tower.add(winPane);
  }

  // Timber cornice belt & corbels supporting slightly cantilevered clock belfry (y = 6.6..10.2)
  const cornice = new THREE.Mesh(unitBox, materials.woodTimber);
  cornice.scale.set(w + 0.45, 0.34, d + 0.45);
  cornice.position.y = 6.72;
  cornice.castShadow = true;
  tower.add(cornice);

  const belfryW = w + 0.22;
  const belfryH = 3.35;
  const belfryY = 6.88 + belfryH * 0.5;
  const belfry = new THREE.Mesh(unitBox, materials.facadeStone);
  belfry.scale.set(belfryW, belfryH, belfryW);
  belfry.position.y = belfryY;
  belfry.castShadow = true;
  belfry.receiveShadow = true;
  tower.add(belfry);

  // Half-timber corner posts & top eave belt around belfry
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(unitBox, materials.woodTimber);
      post.scale.set(0.28, belfryH + 0.1, 0.28);
      post.position.set(sx * (belfryW * 0.5 + 0.02), belfryY, sz * (belfryW * 0.5 + 0.02));
      post.castShadow = true;
      tower.add(post);
    }
  }
  const topBelt = new THREE.Mesh(unitBox, materials.woodDark);
  topBelt.scale.set(belfryW + 0.36, 0.32, belfryW + 0.36);
  topBelt.position.y = 6.88 + belfryH;
  topBelt.castShadow = true;
  tower.add(topBelt);

  // 4 Prominent Clock Faces (Cream Dial + Golden Bezel + 12 Hour Ticks + Animated Hands)
  const minuteHandPivots: THREE.Group[] = [];
  const hourHandPivots: THREE.Group[] = [];
  const faceDist = belfryW * 0.5 + 0.08;
  const faceDirs: ReadonlyArray<{ x: number; z: number; rotY: number }> = [
    { x: 0, z: faceDist, rotY: 0 },
    { x: 0, z: -faceDist, rotY: Math.PI },
    { x: faceDist, z: 0, rotY: Math.PI / 2 },
    { x: -faceDist, z: 0, rotY: -Math.PI / 2 },
  ];

  for (const fd of faceDirs) {
    const faceGroup = new THREE.Group();
    faceGroup.position.set(fd.x, belfryY + 0.05, fd.z);
    faceGroup.rotation.y = fd.rotY;

    // Cream illuminated clock dial
    const dial = new THREE.Mesh(dialGeo, materials.windowWarm);
    dial.scale.setScalar(1.22);
    faceGroup.add(dial);

    // Gilded outer ring bezel (#D9A441)
    const bezel = new THREE.Mesh(bezelGeo, materials.lanternGold);
    bezel.scale.setScalar(1.22);
    bezel.position.z = 0.02;
    faceGroup.add(bezel);

    // 12 radial hour markers
    for (let h = 0; h < 12; h++) {
      const a = (h / 12) * Math.PI * 2;
      const isQuarter = h % 3 === 0;
      const tick = new THREE.Mesh(unitBox, materials.woodDark);
      tick.scale.set(isQuarter ? 0.1 : 0.06, isQuarter ? 0.26 : 0.16, 0.04);
      tick.position.set(Math.sin(a) * 0.96, Math.cos(a) * 0.96, 0.03);
      tick.rotation.z = -a;
      faceGroup.add(tick);
    }

    // Hour hand pivot
    const hourPivot = new THREE.Group();
    hourPivot.position.z = 0.06;
    const hourHand = new THREE.Mesh(unitBox, materials.ironDark);
    hourHand.scale.set(0.11, 0.66, 0.04);
    hourHand.position.y = 0.28;
    hourPivot.add(hourHand);
    faceGroup.add(hourPivot);
    hourHandPivots.push(hourPivot);

    // Minute hand pivot
    const minPivot = new THREE.Group();
    minPivot.position.z = 0.09;
    const minHand = new THREE.Mesh(unitBox, materials.ironDark);
    minHand.scale.set(0.08, 0.96, 0.04);
    minHand.position.y = 0.42;
    minPivot.add(minHand);
    faceGroup.add(minPivot);
    minuteHandPivots.push(minPivot);

    // Golden center boss
    const boss = new THREE.Mesh(unitCyl, materials.lanternGold);
    boss.rotation.x = Math.PI / 2;
    boss.scale.set(0.14, 0.1, 0.14);
    boss.position.z = 0.11;
    faceGroup.add(boss);

    tower.add(faceGroup);
  }

  // Steep Lavender Shingle Spire Roof + Golden Weathervane Finial (top ~14.6u)
  const spire = new THREE.Mesh(spireGeo, materials.roofByTone.lavender);
  spire.position.y = 10.22 + 2.15;
  spire.rotation.y = Math.PI / 4;
  spire.castShadow = true;
  spire.receiveShadow = true;
  tower.add(spire);

  const finialPole = new THREE.Mesh(unitCyl, materials.lanternGold);
  finialPole.scale.set(0.08, 1.25, 0.08);
  finialPole.position.y = 14.55;
  tower.add(finialPole);

  const finialOrb = new THREE.Mesh(finialGeo, materials.lanternGlow);
  finialOrb.position.y = 15.15;
  tower.add(finialOrb);

  group.add(tower);

  // =========================================================================
  // 2. TAVERNE DE LA FONTAINE SIGNBOARD & BARRELS (beside existing bldg-e)
  // =========================================================================
  const tavernAccent = new THREE.Group();
  tavernAccent.name = 'TavernLandmarkAccents';
  tavernAccent.position.set(TAVERN_LANDMARK_SPEC.signX, 0, TAVERN_LANDMARK_SPEC.signZ);
  tavernAccent.rotation.y = TAVERN_LANDMARK_SPEC.facingY;

  // Standing wooden tavern sign post projecting cleanly beside the front entrance
  const signPost = new THREE.Mesh(unitBox, materials.woodTimber);
  signPost.scale.set(0.24, 3.8, 0.24);
  signPost.position.set(2.3, 1.9, 0.45);
  signPost.castShadow = true;
  tavernAccent.add(signPost);

  const signArm = new THREE.Mesh(unitBox, materials.woodDark);
  signArm.scale.set(0.16, 0.16, 1.55);
  signArm.position.set(2.3, 3.55, 1.15);
  signArm.castShadow = true;
  tavernAccent.add(signArm);

  // Hanging carved oak tavern plaque with golden tankard emblem
  const signBoardGroup = new THREE.Group();
  signBoardGroup.position.set(2.3, 2.95, 1.48);

  const board = new THREE.Mesh(unitBox, materials.woodWarm);
  board.scale.set(0.12, 0.92, 1.08);
  board.castShadow = true;
  signBoardGroup.add(board);

  // Golden border trim on signboard
  const boardRim = new THREE.Mesh(unitBox, materials.lanternGold);
  boardRim.scale.set(0.15, 0.1, 1.14);
  boardRim.position.y = 0.46;
  signBoardGroup.add(boardRim);

  // Sculpted golden tankard mug on both faces of the tavern sign
  const tankard = new THREE.Mesh(unitCyl, materials.lanternGold);
  tankard.scale.set(0.2, 0.48, 0.2);
  signBoardGroup.add(tankard);

  const foamCap = new THREE.Mesh(unitCyl, materials.flowerCream);
  foamCap.scale.set(0.22, 0.14, 0.22);
  foamCap.position.y = 0.28;
  signBoardGroup.add(foamCap);

  tavernAccent.add(signBoardGroup);

  // Warm glowing tavern porch lantern hanging near the entrance
  const lanternBody = new THREE.Mesh(unitBox, materials.lanternGlow);
  lanternBody.scale.set(0.32, 0.42, 0.32);
  lanternBody.position.set(-2.05, 3.05, 0.6);
  tavernAccent.add(lanternBody);

  const lanternCap = new THREE.Mesh(unitBox, materials.ironDark);
  lanternCap.scale.set(0.42, 0.12, 0.42);
  lanternCap.position.set(-2.05, 3.3, 0.6);
  tavernAccent.add(lanternCap);

  // Pair of cozy oak ale barrels flanking the tavern entrance threshold
  for (const [bx, bz, bh] of [
    [-2.45, 0.35, 1.05],
    [-3.15, 0.55, 0.88],
  ] as const) {
    const barrel = new THREE.Mesh(unitCyl, materials.woodWarm);
    barrel.scale.set(0.42, bh, 0.42);
    barrel.position.set(bx, bh * 0.5, bz);
    barrel.castShadow = true;
    barrel.receiveShadow = true;
    tavernAccent.add(barrel);

    for (const bandY of [bh * 0.25, bh * 0.75]) {
      const hoop = new THREE.Mesh(unitCyl, materials.ironDark);
      hoop.scale.set(0.44, 0.06, 0.44);
      hoop.position.set(bx, bandY, bz);
      tavernAccent.add(hoop);
    }
  }

  group.add(tavernAccent);

  // Gentle real-time clock hand rotation + subtle tavern sign sway
  const update = (elapsed: number) => {
    // Base time ~10:10 aesthetic + continuous graceful movement
    const minuteAngle = -(elapsed * 0.18 + Math.PI / 3);
    const hourAngle = -(elapsed * 0.015 + (Math.PI * 5) / 3);
    for (let i = 0; i < minuteHandPivots.length; i++) {
      minuteHandPivots[i].rotation.z = minuteAngle;
      hourHandPivots[i].rotation.z = hourAngle;
    }
    signBoardGroup.rotation.z = Math.sin(elapsed * 1.4) * 0.04;
  };

  update(0);

  return { group, disposables, update };
}
