import * as THREE from 'three';
import type {
  DistrictExpansionPlan,
  ExpandedCanalBridgeSpec,
  ExpandedTerraceStairSpec,
  SecondaryBuildingSpec,
} from '../districtExpansionLayout';
import type { MaterialLibrary } from '../materials';
import { PALETTE } from '../palette';

export interface DistrictExpansionStats {
  secondaryBuildings: number;
  pathsAndPlazas: number;
  terracesAndStairs: number;
  bridges: number;
  fountains: number;
  stalls: number;
  benches: number;
  lanterns: number;
  barrelClusters: number;
  gardens: number;
  trees: number;
}

export interface DistrictExpansionBuildResult {
  group: THREE.Group;
  disposables: THREE.BufferGeometry[];
  extraMaterials: THREE.Material[];
  stats: DistrictExpansionStats;
}

/**
 * Creates a clean triangular gable-end prism spanning X in [-0.5..0.5], Y in [0..1], Z in [-0.5..0.5],
 * with the ridge running along the X axis (sloping toward +Z and -Z).
 */
function createGableEndPrismGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.5, 0);
  shape.lineTo(0.5, 0);
  shape.lineTo(0, 1);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1,
    bevelEnabled: false,
  });
  // Extrude runs along +Z; rotate so triangle spans Z in [-0.5..0.5] and extrudes along X in [-0.5..0.5]
  geo.translate(0, 0, -0.5);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds one secondary medieval building (half-timbered cottage, hall, workshop annex,
 * lantern house, adventure outpost, or open timber pavilion) matching SIDEQUEST's exact palette.
 */
function buildSecondaryBuilding(
  spec: SecondaryBuildingSpec,
  materials: MaterialLibrary,
  unitBox: THREE.BufferGeometry,
  unitCyl: THREE.BufferGeometry,
  gablePrism: THREE.BufferGeometry,
  contactPlane: THREE.BufferGeometry,
  castShadows: boolean,
): THREE.Group {
  const g = new THREE.Group();
  g.name = spec.id;
  g.position.set(spec.x, 0, spec.z);
  g.rotation.y = spec.rotationY;

  const w = spec.width;
  const d = spec.depth;
  const h = spec.wallHeight;
  const rh = spec.roofHeight;
  const roofMat = materials.roofByTone[spec.roofTone];

  // Soft grounding contact shadow
  const shadow = new THREE.Mesh(contactPlane, materials.contactShadow);
  shadow.scale.set(w + 2.4, d + 2.4, 1);
  shadow.position.y = 0.014;
  g.add(shadow);

  // Stone foundation plinth
  const plinthH = 0.52;
  const plinth = new THREE.Mesh(unitBox, materials.stoneDark);
  plinth.scale.set(w + 0.36, plinthH, d + 0.36);
  plinth.position.y = plinthH * 0.5;
  plinth.castShadow = castShadows;
  plinth.receiveShadow = true;
  g.add(plinth);

  if (spec.style === 'pavilion') {
    // Open-air gathering pavilion with paved stone floor, timber columns, knee braces & pitched roof
    const floor = new THREE.Mesh(unitBox, materials.plazaCobble);
    floor.scale.set(w + 0.08, 0.14, d + 0.08);
    floor.position.y = plinthH + 0.07;
    floor.receiveShadow = true;
    g.add(floor);

    const postH = h - plinthH;
    const postCols = [
      [-w * 0.44, -d * 0.44],
      [0, -d * 0.44],
      [w * 0.44, -d * 0.44],
      [-w * 0.44, d * 0.44],
      [0, d * 0.44],
      [w * 0.44, d * 0.44],
    ];
    for (const [px, pz] of postCols) {
      const post = new THREE.Mesh(unitCyl, materials.woodTimber);
      post.scale.set(0.24, postH, 0.24);
      post.position.set(px, plinthH + postH * 0.5, pz);
      post.castShadow = castShadows;
      post.receiveShadow = true;
      g.add(post);

      const baseCollar = new THREE.Mesh(unitBox, materials.stoneBeige);
      baseCollar.scale.set(0.62, 0.34, 0.62);
      baseCollar.position.set(px, plinthH + 0.18, pz);
      g.add(baseCollar);
    }

    // Perimeter timber eave beams
    for (const sz of [-1, 1]) {
      const beamX = new THREE.Mesh(unitBox, materials.woodTimber);
      beamX.scale.set(w + 0.2, 0.3, 0.3);
      beamX.position.set(0, h - 0.1, sz * (d * 0.44));
      g.add(beamX);
    }
    for (const sx of [-1, 1]) {
      const beamZ = new THREE.Mesh(unitBox, materials.woodTimber);
      beamZ.scale.set(0.3, 0.3, d + 0.2);
      beamZ.position.set(sx * (w * 0.44), h - 0.1, 0);
      g.add(beamZ);
    }

    // Central warm hanging lantern inside the pavilion
    const chain = new THREE.Mesh(unitCyl, materials.ironDark);
    chain.scale.set(0.05, 1.0, 0.05);
    chain.position.set(0, h + rh * 0.35, 0);
    g.add(chain);

    const glow = new THREE.Mesh(unitBox, materials.lanternGlow);
    glow.scale.set(0.54, 0.68, 0.54);
    glow.position.set(0, h - 0.45, 0);
    g.add(glow);

    const cap = new THREE.Mesh(unitBox, materials.ironDark);
    cap.scale.set(0.68, 0.14, 0.68);
    cap.position.set(0, h - 0.06, 0);
    g.add(cap);
  } else {
    // Enclosed medieval half-timbered building
    const lowerH = spec.hasJetty ? (h - plinthH) * 0.48 : h - plinthH;
    const upperH = spec.hasJetty ? (h - plinthH) * 0.52 : 0;
    const upperW = spec.hasJetty ? w + 0.72 : w;
    const upperD = spec.hasJetty ? d + 0.72 : d;

    const lowerBody = new THREE.Mesh(unitBox, materials.facadeStone);
    lowerBody.scale.set(w, lowerH, d);
    lowerBody.position.y = plinthH + lowerH * 0.5;
    lowerBody.castShadow = castShadows;
    lowerBody.receiveShadow = true;
    g.add(lowerBody);

    // Ground floor corner & mid-wall timber colombage posts
    const lowerPostXs = w >= 8.0 ? [-w * 0.5 - 0.02, -w * 0.18, w * 0.18, w * 0.5 + 0.02] : [-w * 0.5 - 0.02, w * 0.5 + 0.02];
    for (const px of lowerPostXs) {
      for (const sz of [-1, 1]) {
        const post = new THREE.Mesh(unitBox, materials.woodTimber);
        post.scale.set(0.24, lowerH + 0.06, 0.24);
        post.position.set(px, plinthH + lowerH * 0.5, sz * (d * 0.5 + 0.02));
        g.add(post);
      }
    }
    // Horizontal lower timber sill beam on front & back
    for (const sz of [-1, 1]) {
      const sill = new THREE.Mesh(unitBox, materials.woodTimber);
      sill.scale.set(w + 0.16, 0.2, 0.22);
      sill.position.set(0, plinthH + 0.14, sz * (d * 0.5 + 0.03));
      g.add(sill);
    }

    // Belt timber beam at top of ground floor
    const beltY = plinthH + lowerH;
    const beltX = new THREE.Mesh(unitBox, materials.woodTimber);
    beltX.scale.set(upperW + 0.16, 0.24, upperD + 0.16);
    beltX.position.y = beltY;
    g.add(beltX);

    if (spec.hasJetty && upperH > 0.4) {
      const upperBody = new THREE.Mesh(unitBox, materials.facadeStone);
      upperBody.scale.set(upperW, upperH, upperD);
      upperBody.position.y = beltY + upperH * 0.5;
      upperBody.castShadow = castShadows;
      upperBody.receiveShadow = true;
      g.add(upperBody);

      // Upper floor vertical colombage beams
      for (const sx of [-1, -0.38, 0.38, 1]) {
        for (const sz of [-1, 1]) {
          const post = new THREE.Mesh(unitBox, materials.woodTimber);
          post.scale.set(0.22, upperH + 0.04, 0.22);
          post.position.set(sx * (upperW * 0.49), beltY + upperH * 0.5, sz * (upperD * 0.5 + 0.02));
          g.add(post);
        }
      }
      // Subtle timber corbels supporting the cantilevered jetty front/back
      for (const sx of [-0.36, 0, 0.36]) {
        for (const sz of [-1, 1]) {
          const corbel = new THREE.Mesh(unitBox, materials.woodDark);
          corbel.scale.set(0.24, 0.42, 0.42);
          corbel.position.set(sx * w, beltY - 0.24, sz * (d * 0.5 + 0.16));
          g.add(corbel);
        }
      }
    }

    // Arched oak front doorway + protective wooden porch hood on +Z face
    const doorW = Math.min(1.55, w * 0.26);
    const doorH = Math.min(2.35, lowerH * 0.85);
    const doorFrame = new THREE.Mesh(unitBox, materials.woodTimber);
    doorFrame.scale.set(doorW + 0.32, doorH + 0.2, 0.24);
    doorFrame.position.set(0, plinthH + doorH * 0.5, d * 0.5 + 0.06);
    g.add(doorFrame);

    const doorPanel = new THREE.Mesh(unitBox, materials.woodDark);
    doorPanel.scale.set(doorW, doorH, 0.14);
    doorPanel.position.set(0, plinthH + doorH * 0.5, d * 0.5 + 0.12);
    g.add(doorPanel);

    const porchHood = new THREE.Mesh(unitBox, roofMat);
    porchHood.scale.set(doorW + 0.9, 0.18, 0.85);
    porchHood.position.set(0, plinthH + doorH + 0.26, d * 0.5 + 0.42);
    porchHood.rotation.x = 0.28;
    g.add(porchHood);

    // Warm wall lantern sconce beside the door
    const sconce = new THREE.Mesh(unitBox, materials.lanternGlow);
    sconce.scale.set(0.28, 0.38, 0.28);
    sconce.position.set(doorW * 0.5 + 0.42, plinthH + doorH * 0.78, d * 0.5 + 0.22);
    g.add(sconce);

    // Warm glowing windows on front, back, and sides
    const winW = 1.05;
    const winH = 1.18;
    const winMat = spec.style === 'lantern-house' ? materials.lanternGlow : materials.windowWarm;
    const frontWinXs = w >= 8.5 ? [-w * 0.31, w * 0.31] : [-w * 0.28];
    for (const wx of frontWinXs) {
      const wFrame = new THREE.Mesh(unitBox, materials.woodTimber);
      wFrame.scale.set(winW + 0.22, winH + 0.22, 0.18);
      wFrame.position.set(wx, plinthH + lowerH * 0.56, d * 0.5 + 0.05);
      g.add(wFrame);

      const pane = new THREE.Mesh(unitBox, winMat);
      pane.scale.set(winW, winH, 0.14);
      pane.position.set(wx, plinthH + lowerH * 0.56, d * 0.5 + 0.09);
      g.add(pane);

      // Little flower window box beneath each front window
      const box = new THREE.Mesh(unitBox, materials.terracotta);
      box.scale.set(winW + 0.18, 0.22, 0.34);
      box.position.set(wx, plinthH + lowerH * 0.56 - winH * 0.5 - 0.12, d * 0.5 + 0.18);
      g.add(box);

      const blooms = new THREE.Mesh(
        unitBox,
        spec.roofTone === 'rose' ? materials.flowerCream : materials.flowerRose,
      );
      blooms.scale.set(winW, 0.16, 0.24);
      blooms.position.set(wx, plinthH + lowerH * 0.56 - winH * 0.5 + 0.02, d * 0.5 + 0.2);
      g.add(blooms);
    }

    // Upper floor front & back windows when jettied
    if (spec.hasJetty && upperH > 1.5) {
      const upperWinXs = upperW >= 8.5 ? [-upperW * 0.28, 0, upperW * 0.28] : [-upperW * 0.24, upperW * 0.24];
      for (const wx of upperWinXs) {
        for (const sz of [-1, 1]) {
          const pane = new THREE.Mesh(unitBox, winMat);
          pane.scale.set(winW * 0.92, winH * 0.92, 0.16);
          pane.position.set(wx, beltY + upperH * 0.52, sz * (upperD * 0.5 + 0.06));
          g.add(pane);
        }
      }
    }

    // Side windows on -X and +X faces
    const sideY = spec.hasJetty ? beltY + upperH * 0.5 : plinthH + lowerH * 0.55;
    const sideHalfW = spec.hasJetty ? upperW * 0.5 : w * 0.5;
    for (const sx of [-1, 1]) {
      const pane = new THREE.Mesh(unitBox, winMat);
      pane.scale.set(0.16, winH * 0.9, winW * 0.92);
      pane.position.set(sx * (sideHalfW + 0.06), sideY, 0);
      g.add(pane);
    }
  }

  // Pitched gabled roof (ridge along X, slopes toward ±Z)
  const roofW = (spec.hasJetty && spec.style !== 'pavilion' ? w + 0.72 : w) + 1.25;
  const roofSpanD = (spec.hasJetty && spec.style !== 'pavilion' ? d + 0.72 : d) + 1.3;
  const halfSpan = roofSpanD * 0.5;
  const slopeLen = Math.hypot(halfSpan, rh);
  const slopeAngle = Math.atan2(rh, halfSpan);

  // Gable infill prism
  const gableFill = new THREE.Mesh(
    gablePrism,
    spec.style === 'pavilion' ? materials.woodWarm : materials.facadeStone,
  );
  gableFill.scale.set(roofW - 0.9, rh - 0.08, roofSpanD - 1.15);
  gableFill.position.y = h - 0.04;
  g.add(gableFill);

  // Front & back overhanging roof slopes
  for (const sz of [-1, 1]) {
    const slope = new THREE.Mesh(unitBox, roofMat);
    slope.scale.set(roofW, 0.24, slopeLen + 0.28);
    slope.position.set(0, h + rh * 0.5, sz * (halfSpan * 0.5));
    slope.rotation.x = sz * slopeAngle;
    slope.castShadow = castShadows;
    slope.receiveShadow = true;
    g.add(slope);
  }

  // Ridge beam + crisp timber gable-end bargeboards & collar beam
  const ridge = new THREE.Mesh(unitBox, materials.woodDark);
  ridge.scale.set(roofW + 0.24, 0.26, 0.28);
  ridge.position.set(0, h + rh + 0.06, 0);
  g.add(ridge);

  for (const sx of [-1, 1]) {
    const gableX = sx * (roofW * 0.5 - 0.08);
    for (const sz of [-1, 1]) {
      const barge = new THREE.Mesh(unitBox, materials.woodTimber);
      barge.scale.set(0.22, 0.28, slopeLen + 0.22);
      barge.position.set(gableX, h + rh * 0.5, sz * (halfSpan * 0.5));
      barge.rotation.x = sz * slopeAngle;
      g.add(barge);
    }
    if (spec.style !== 'pavilion') {
      const collar = new THREE.Mesh(unitBox, materials.woodTimber);
      collar.scale.set(0.2, 0.2, (roofSpanD - 1.2) * 0.52);
      collar.position.set(sx * ((roofW - 0.9) * 0.5 + 0.04), h + rh * 0.48, 0);
      g.add(collar);
    }
  }

  // Optional masonry chimney
  if (spec.hasChimney && spec.style !== 'pavilion') {
    const chimH = rh + 1.45;
    const chim = new THREE.Mesh(unitBox, materials.stoneBeige);
    chim.scale.set(0.95, chimH, 0.95);
    chim.position.set(w * 0.26, h + chimH * 0.42, -d * 0.18);
    chim.castShadow = castShadows;
    g.add(chim);

    const chimCap = new THREE.Mesh(unitBox, materials.stoneDark);
    chimCap.scale.set(1.18, 0.22, 1.18);
    chimCap.position.set(w * 0.26, h + chimH * 0.92, -d * 0.18);
    g.add(chimCap);
  }

  return g;
}

/**
 * Builds a raised stone gathering terrace with low stone/wood parapet railings and
 * a broad 5-step stone staircase descending smoothly to street level.
 */
function buildTerraceWithStairs(
  spec: ExpandedTerraceStairSpec,
  materials: MaterialLibrary,
  unitBox: THREE.BufferGeometry,
  castShadows: boolean,
): THREE.Group {
  const g = new THREE.Group();
  g.name = spec.id;
  g.position.set(spec.x, 0, spec.z);

  const w = spec.width;
  const d = spec.depth;
  const h = spec.height;

  // Main dressed stone platform body
  const base = new THREE.Mesh(unitBox, materials.stoneBeige);
  base.scale.set(w, h, d);
  base.position.y = h * 0.5;
  base.castShadow = castShadows;
  base.receiveShadow = true;
  g.add(base);

  // Paved cobble top deck
  const deck = new THREE.Mesh(unitBox, materials.plazaCobble);
  deck.scale.set(w - 0.5, 0.14, d - 0.5);
  deck.position.y = h + 0.04;
  deck.receiveShadow = true;
  g.add(deck);

  // Low stone parapet walls on the 3 non-stair edges + stone corner bollards
  const railH = 0.72;
  const railT = 0.34;
  const sides: Array<'north' | 'south' | 'east' | 'west'> = ['north', 'south', 'east', 'west'];
  for (const side of sides) {
    if (side === spec.stairFacing) continue;
    const wall = new THREE.Mesh(unitBox, materials.stoneTrim);
    const cap = new THREE.Mesh(unitBox, materials.woodWarm);
    if (side === 'north' || side === 'south') {
      const zPos = side === 'north' ? -d * 0.5 + railT * 0.5 : d * 0.5 - railT * 0.5;
      wall.scale.set(w - 0.2, railH, railT);
      wall.position.set(0, h + railH * 0.5, zPos);
      cap.scale.set(w - 0.1, 0.12, railT + 0.12);
      cap.position.set(0, h + railH + 0.05, zPos);
    } else {
      const xPos = side === 'west' ? -w * 0.5 + railT * 0.5 : w * 0.5 - railT * 0.5;
      wall.scale.set(railT, railH, d - 0.2);
      wall.position.set(xPos, h + railH * 0.5, 0);
      cap.scale.set(railT + 0.12, 0.12, d - 0.1);
      cap.position.set(xPos, h + railH + 0.05, 0);
    }
    wall.castShadow = castShadows;
    wall.receiveShadow = true;
    g.add(wall, cap);
  }

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const bollard = new THREE.Mesh(unitBox, materials.stoneDark);
      bollard.scale.set(0.56, railH + 0.36, 0.56);
      bollard.position.set(sx * (w * 0.5 - 0.28), h + (railH + 0.36) * 0.5, sz * (d * 0.5 - 0.28));
      bollard.castShadow = castShadows;
      g.add(bollard);

      const finial = new THREE.Mesh(unitBox, materials.lanternGold);
      finial.scale.set(0.28, 0.22, 0.28);
      finial.position.set(sx * (w * 0.5 - 0.28), h + railH + 0.45, sz * (d * 0.5 - 0.28));
      g.add(finial);
    }
  }

  // Broad 5-step sculpted stone staircase facing `spec.stairFacing`
  const stairGroup = new THREE.Group();
  const rotByFacing: Record<ExpandedTerraceStairSpec['stairFacing'], number> = {
    south: 0,
    north: Math.PI,
    east: Math.PI / 2,
    west: -Math.PI / 2,
  };
  stairGroup.rotation.y = rotByFacing[spec.stairFacing];

  const isNS = spec.stairFacing === 'north' || spec.stairFacing === 'south';
  const startEdge = (isNS ? d : w) * 0.5;
  const stairSpanW = Math.min(5.2, (isNS ? w : d) * 0.58);
  const stepCount = 5;
  const totalRun = 3.2;
  const stepRun = totalRun / stepCount;

  for (let i = 0; i < stepCount; i++) {
    const stepH = h * ((stepCount - i) / stepCount);
    const step = new THREE.Mesh(unitBox, i % 2 === 0 ? materials.stoneTrim : materials.stoneBeige);
    step.scale.set(stairSpanW, stepH, stepRun + 0.08);
    step.position.set(0, stepH * 0.5, startEdge + stepRun * (i + 0.5));
    step.castShadow = castShadows;
    step.receiveShadow = true;
    stairGroup.add(step);
  }

  // Flanking stone cheek walls along both sides of the staircase
  for (const sx of [-1, 1]) {
    const cheek = new THREE.Mesh(unitBox, materials.stoneDark);
    cheek.scale.set(0.42, h * 0.65, totalRun + 0.35);
    cheek.position.set(sx * (stairSpanW * 0.5 + 0.21), h * 0.325, startEdge + totalRun * 0.5);
    cheek.castShadow = castShadows;
    cheek.receiveShadow = true;
    stairGroup.add(cheek);
  }

  g.add(stairGroup);

  // Cozy gathering furniture atop the raised terrace overlook (bench + warm lantern + flower planter)
  const deckY = h + 0.11;
  const deckFurniture = new THREE.Group();
  deckFurniture.position.y = deckY;
  deckFurniture.rotation.y = rotByFacing[spec.stairFacing];

  // Wooden gathering bench positioned along the back parapet facing the staircase view
  const benchBackZ = -(isNS ? d : w) * 0.5 + 1.45;
  const benchLen = Math.min(3.4, (isNS ? w : d) * 0.44);
  const benchSeat = new THREE.Mesh(unitBox, materials.woodWarm);
  benchSeat.scale.set(benchLen, 0.14, 0.72);
  benchSeat.position.set(0, 0.58, benchBackZ);
  benchSeat.castShadow = castShadows;
  deckFurniture.add(benchSeat);

  const benchBack = new THREE.Mesh(unitBox, materials.woodTimber);
  benchBack.scale.set(benchLen, 0.48, 0.12);
  benchBack.position.set(0, 0.94, benchBackZ - 0.3);
  benchBack.rotation.x = -0.14;
  deckFurniture.add(benchBack);

  for (const sx of [-1, 1]) {
    const leg = new THREE.Mesh(unitBox, materials.woodDark);
    leg.scale.set(0.16, 0.58, 0.62);
    leg.position.set(sx * (benchLen * 0.42), 0.29, benchBackZ);
    deckFurniture.add(leg);
  }

  // Warm wooden overlook lantern post beside the terrace bench
  const lanternX = benchLen * 0.5 + 0.95;
  const lPole = new THREE.Mesh(unitBox, materials.woodTimber);
  lPole.scale.set(0.2, 3.4, 0.2);
  lPole.position.set(lanternX, 1.7, benchBackZ);
  lPole.castShadow = castShadows;
  deckFurniture.add(lPole);

  const lGlow = new THREE.Mesh(unitBox, materials.lanternGlow);
  lGlow.scale.set(0.42, 0.52, 0.42);
  lGlow.position.set(lanternX, 3.55, benchBackZ);
  deckFurniture.add(lGlow);

  const lCap = new THREE.Mesh(unitBox, materials.ironDark);
  lCap.scale.set(0.54, 0.14, 0.54);
  lCap.position.set(lanternX, 3.86, benchBackZ);
  deckFurniture.add(lCap);

  // Terracotta flower pot on the opposite side of the bench
  const potX = -benchLen * 0.5 - 0.9;
  const pot = new THREE.Mesh(unitBox, materials.terracotta);
  pot.scale.set(0.74, 0.62, 0.74);
  pot.position.set(potX, 0.31, benchBackZ);
  deckFurniture.add(pot);

  const potFoliage = new THREE.Mesh(unitBox, materials.foliagePrimary);
  potFoliage.scale.set(0.82, 0.44, 0.82);
  potFoliage.position.set(potX, 0.78, benchBackZ);
  deckFurniture.add(potFoliage);

  const potFlowers = new THREE.Mesh(unitBox, materials.flowerRose);
  potFlowers.scale.set(0.68, 0.24, 0.68);
  potFlowers.position.set(potX, 1.06, benchBackZ);
  deckFurniture.add(potFlowers);

  g.add(deckFurniture);
  return g;
}

/**
 * Builds a decorative canal/brook lined with dressed stone banks and spanned by
 * an arched wooden footbridge with timber railings.
 */
function buildCanalAndArchedBridge(
  spec: ExpandedCanalBridgeSpec,
  materials: MaterialLibrary,
  unitBox: THREE.BufferGeometry,
  unitCyl: THREE.BufferGeometry,
  castShadows: boolean,
): THREE.Group {
  const g = new THREE.Group();
  g.name = spec.id;

  const r = spec.canalRect;
  const cw = r.maxX - r.minX;
  const cd = r.maxZ - r.minZ;
  const cx = (r.minX + r.maxX) * 0.5;
  const cz = (r.minZ + r.maxZ) * 0.5;

  // Sunken dark stone canal bed
  const bed = new THREE.Mesh(unitBox, materials.stoneDark);
  bed.scale.set(cw + 0.6, 0.08, cd + 0.6);
  bed.position.set(cx, 0.0, cz);
  bed.receiveShadow = true;
  g.add(bed);

  // Shimmering turquoise water surface
  const water = new THREE.Mesh(unitBox, materials.water);
  water.scale.set(cw - 0.5, 0.06, cd - 0.5);
  water.position.set(cx, 0.055, cz);
  water.receiveShadow = true;
  g.add(water);

  // Subtle water foam highlights running along the center of the brook
  const foamCount = 3;
  for (let i = 0; i < foamCount; i++) {
    const t = (i + 1) / (foamCount + 1) - 0.5;
    const foam = new THREE.Mesh(unitBox, materials.waterFoam);
    if (spec.canalHorizontal) {
      foam.scale.set(cw * 0.22, 0.02, 0.24);
      foam.position.set(cx + t * cw * 0.85, 0.095, cz + (i % 2 === 0 ? 0.35 : -0.35));
    } else {
      foam.scale.set(0.24, 0.02, cd * 0.22);
      foam.position.set(cx + (i % 2 === 0 ? 0.35 : -0.35), 0.095, cz + t * cd * 0.85);
    }
    g.add(foam);
  }

  // Dressed stone bank curbs framing the canal walls
  const curbT = 0.52;
  const curbH = 0.26;
  if (spec.canalHorizontal) {
    for (const sz of [-1, 1]) {
      const curb = new THREE.Mesh(unitBox, materials.stoneBeige);
      curb.scale.set(cw + 0.7, curbH, curbT);
      curb.position.set(cx, curbH * 0.5, cz + sz * (cd * 0.5));
      curb.receiveShadow = true;
      g.add(curb);
    }
    for (const sx of [-1, 1]) {
      const endCap = new THREE.Mesh(unitBox, materials.stoneBeige);
      endCap.scale.set(curbT, curbH, cd + 0.5);
      endCap.position.set(cx + sx * (cw * 0.5), curbH * 0.5, cz);
      endCap.receiveShadow = true;
      g.add(endCap);
    }
  } else {
    for (const sx of [-1, 1]) {
      const curb = new THREE.Mesh(unitBox, materials.stoneBeige);
      curb.scale.set(curbT, curbH, cd + 0.7);
      curb.position.set(cx + sx * (cw * 0.5), curbH * 0.5, cz);
      curb.receiveShadow = true;
      g.add(curb);
    }
    for (const sz of [-1, 1]) {
      const endCap = new THREE.Mesh(unitBox, materials.stoneBeige);
      endCap.scale.set(cw + 0.5, curbH, curbT);
      endCap.position.set(cx, curbH * 0.5, cz + sz * (cd * 0.5));
      endCap.receiveShadow = true;
      g.add(endCap);
    }
  }

  // Arched wooden footbridge crossing the canal
  const bridge = new THREE.Group();
  bridge.position.set(spec.bridgeX, 0, spec.bridgeZ);
  // Local bridge spans along Z; rotate 90° when canal runs N-S (so bridge spans E-W)
  bridge.rotation.y = spec.canalHorizontal ? 0 : Math.PI / 2;

  const span = spec.bridgeLength;
  const bw = spec.bridgeWidth;
  const archPeak = 0.85;
  const segments = 7;
  const segLen = span / segments;

  for (let i = 0; i < segments; i++) {
    const u0 = i / segments;
    const u1 = (i + 1) / segments;
    const uMid = (u0 + u1) * 0.5;
    const y0 = 0.14 + Math.sin(u0 * Math.PI) * archPeak;
    const y1 = 0.14 + Math.sin(u1 * Math.PI) * archPeak;
    const yMid = (y0 + y1) * 0.5;
    const zMid = (uMid - 0.5) * span;
    const tilt = Math.atan2(y1 - y0, segLen);
    const plankLen = Math.hypot(segLen, y1 - y0) + 0.08;

    const plank = new THREE.Mesh(unitBox, i % 2 === 0 ? materials.woodWarm : materials.woodTimber);
    plank.scale.set(bw, 0.18, plankLen);
    plank.position.set(0, yMid, zMid);
    plank.rotation.x = -tilt;
    plank.castShadow = castShadows;
    plank.receiveShadow = true;
    bridge.add(plank);

    // Side structural arch stringers + handrail beams
    for (const sx of [-1, 1]) {
      const stringer = new THREE.Mesh(unitBox, materials.woodDark);
      stringer.scale.set(0.22, 0.28, plankLen + 0.04);
      stringer.position.set(sx * (bw * 0.5 - 0.08), yMid - 0.06, zMid);
      stringer.rotation.x = -tilt;
      bridge.add(stringer);

      const topRail = new THREE.Mesh(unitBox, materials.woodTimber);
      topRail.scale.set(0.16, 0.14, plankLen + 0.06);
      topRail.position.set(sx * (bw * 0.5 - 0.08), yMid + 1.05, zMid);
      topRail.rotation.x = -tilt;
      bridge.add(topRail);
    }
  }

  // Vertical railing posts along both sides of the bridge
  const postSteps = 5;
  for (let i = 0; i <= postSteps; i++) {
    const u = i / postSteps;
    const yBase = 0.14 + Math.sin(u * Math.PI) * archPeak;
    const zPos = (u - 0.5) * (span - 0.4);
    for (const sx of [-1, 1]) {
      const post = new THREE.Mesh(unitCyl, materials.woodTimber);
      post.scale.set(0.11, 1.18, 0.11);
      post.position.set(sx * (bw * 0.5 - 0.08), yBase + 0.58, zPos);
      post.castShadow = castShadows;
      bridge.add(post);

      // End approach lantern finials on the 4 corner bridge posts
      if (i === 0 || i === postSteps) {
        const finial = new THREE.Mesh(unitBox, materials.lanternGlow);
        finial.scale.set(0.26, 0.34, 0.26);
        finial.position.set(sx * (bw * 0.5 - 0.08), yBase + 1.32, zPos);
        bridge.add(finial);
      }
    }
  }

  g.add(bridge);
  return g;
}

/**
 * Builds the full 2.5x architectural & decorative expansion around one preserved SIDEQUEST district.
 * Reuses existing MaterialLibrary materials & lightweight shared geometries for smooth 60 FPS rendering.
 */
export function buildDistrictExpansion(
  plan: DistrictExpansionPlan,
  materials: MaterialLibrary,
  isSoftwareGl = false,
): DistrictExpansionBuildResult {
  const group = new THREE.Group();
  group.name = `DistrictExpansion_${plan.footprint.id}`;

  const disposables: THREE.BufferGeometry[] = [];
  const extraMaterials: THREE.Material[] = [];
  const castShadows = !isSoftwareGl;

  // Shared lightweight geometries reused across the entire expanded district
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const unitCyl = new THREE.CylinderGeometry(1, 1, 1, 10);
  const basinCyl = new THREE.CylinderGeometry(1, 0.92, 1, 16);
  const canopyGeo = new THREE.IcosahedronGeometry(1, 1);
  const bloomGeo = new THREE.DodecahedronGeometry(0.42, 0);
  const gablePrism = createGableEndPrismGeometry();
  const contactPlane = new THREE.PlaneGeometry(1, 1);
  contactPlane.rotateX(-Math.PI / 2);

  disposables.push(unitBox, unitCyl, basinCyl, canopyGeo, bloomGeo, gablePrism, contactPlane);

  const flowerLavenderMat = new THREE.MeshStandardMaterial({
    color: PALETTE.roofLavender,
    roughness: 0.68,
    metalness: 0.0,
  });
  extraMaterials.push(flowerLavenderMat);

  // -------------------------------------------------------------------------
  // 1. Expanded Lush Meadow Border Ring (4 flush strips outside preserved core -> 0 Z-fighting)
  // -------------------------------------------------------------------------
  const eb = plan.footprint.expandedBounds;
  const cb = plan.footprint.baseBounds;
  const borderStrips: Array<{ minX: number; maxX: number; minZ: number; maxZ: number }> = [
    { minX: eb.minX, maxX: eb.maxX, minZ: eb.minZ, maxZ: cb.minZ }, // North band
    { minX: eb.minX, maxX: eb.maxX, minZ: cb.maxZ, maxZ: eb.maxZ }, // South band
    { minX: eb.minX, maxX: cb.minX, minZ: cb.minZ, maxZ: cb.maxZ }, // West band
    { minX: cb.maxX, maxX: eb.maxX, minZ: cb.minZ, maxZ: cb.maxZ }, // East band
  ];

  for (const s of borderStrips) {
    const sw = s.maxX - s.minX;
    const sd = s.maxZ - s.minZ;
    if (sw <= 0.1 || sd <= 0.1) continue;
    const strip = new THREE.Mesh(unitBox, materials.meadowSkirt);
    strip.scale.set(sw, 0.06, sd);
    strip.position.set((s.minX + s.maxX) * 0.5, -0.042, (s.minZ + s.maxZ) * 0.5);
    strip.receiveShadow = true;
    group.add(strip);
  }

  // -------------------------------------------------------------------------
  // 2. Streets, Alleys, Gathering Plazas, Garden Walks & Cozy Nooks
  // -------------------------------------------------------------------------
  for (let i = 0; i < plan.paths.length; i++) {
    const p = plan.paths[i];
    const pw = p.maxX - p.minX;
    const pd = p.maxZ - p.minZ;
    const px = (p.minX + p.maxX) * 0.5;
    const pz = (p.minZ + p.maxZ) * 0.5;
    const isHoriz = pw >= pd;

    let mat: THREE.Material = isHoriz ? materials.pathCobbleEW : materials.pathCobbleNS;
    let yTop = 0.036;
    if (p.kind === 'plaza') {
      mat = materials.plazaCobble;
      yTop = 0.048;
    } else if (p.kind === 'nook') {
      mat = materials.plazaCobble;
      yTop = 0.044;
    } else if (p.kind === 'garden-walk') {
      mat = materials.stoneTrim;
      yTop = 0.038;
    } else if (p.kind === 'street') {
      yTop = 0.042;
    }

    const slab = new THREE.Mesh(unitBox, mat);
    slab.name = p.id;
    slab.scale.set(pw, 0.06, pd);
    slab.position.set(px, yTop - 0.03, pz);
    slab.receiveShadow = true;
    group.add(slab);

    // Subtle stone trim frame around gathering plazas and cozy nooks
    if (p.kind === 'plaza' || p.kind === 'nook') {
      const curbT = 0.36;
      const curbH = 0.09;
      for (const sz of [-1, 1]) {
        const edge = new THREE.Mesh(unitBox, materials.stoneBeige);
        edge.scale.set(pw + curbT, curbH, curbT);
        edge.position.set(px, curbH * 0.5, pz + sz * (pd * 0.5));
        edge.receiveShadow = true;
        group.add(edge);
      }
      for (const sx of [-1, 1]) {
        const edge = new THREE.Mesh(unitBox, materials.stoneBeige);
        edge.scale.set(curbT, curbH, pd + curbT);
        edge.position.set(px + sx * (pw * 0.5), curbH * 0.5, pz);
        edge.receiveShadow = true;
        group.add(edge);
      }
    }
  }

  // -------------------------------------------------------------------------
  // 3. Secondary Buildings
  // -------------------------------------------------------------------------
  for (const b of plan.buildings) {
    group.add(
      buildSecondaryBuilding(b, materials, unitBox, unitCyl, gablePrism, contactPlane, castShadows),
    );
  }

  // -------------------------------------------------------------------------
  // 4. Raised Terraces & Stone Staircases
  // -------------------------------------------------------------------------
  for (const t of plan.terraces) {
    group.add(buildTerraceWithStairs(t, materials, unitBox, castShadows));
  }

  // -------------------------------------------------------------------------
  // 5. Canals / Brooks & Arched Wooden Bridges
  // -------------------------------------------------------------------------
  for (const br of plan.bridges) {
    group.add(buildCanalAndArchedBridge(br, materials, unitBox, unitCyl, castShadows));
  }

  // -------------------------------------------------------------------------
  // 6. Decorative Gathering Fountains
  // -------------------------------------------------------------------------
  for (const f of plan.fountains) {
    const fg = new THREE.Group();
    fg.name = f.id;
    fg.position.set(f.x, 0, f.z);

    const outerBasin = new THREE.Mesh(basinCyl, materials.stoneBeige);
    outerBasin.scale.set(f.radius, 0.85, f.radius);
    outerBasin.position.y = 0.425;
    outerBasin.castShadow = castShadows;
    outerBasin.receiveShadow = true;
    fg.add(outerBasin);

    const rim = new THREE.Mesh(basinCyl, materials.stoneTrim);
    rim.scale.set(f.radius + 0.18, 0.18, f.radius + 0.18);
    rim.position.y = 0.86;
    fg.add(rim);

    const waterDisc = new THREE.Mesh(unitCyl, materials.water);
    waterDisc.scale.set(f.radius * 0.84, 0.14, f.radius * 0.84);
    waterDisc.position.y = 0.82;
    fg.add(waterDisc);

    const pillar = new THREE.Mesh(unitCyl, materials.stoneTrim);
    pillar.scale.set(f.radius * 0.22, 1.9, f.radius * 0.22);
    pillar.position.y = 1.45;
    pillar.castShadow = castShadows;
    fg.add(pillar);

    const upperBowl = new THREE.Mesh(basinCyl, materials.stoneBeige);
    upperBowl.scale.set(f.radius * 0.46, 0.32, f.radius * 0.46);
    upperBowl.position.y = 2.15;
    fg.add(upperBowl);

    const spire = new THREE.Mesh(unitCyl, materials.waterFoam);
    spire.scale.set(0.22, 1.15, 0.22);
    spire.position.y = 2.75;
    fg.add(spire);

    group.add(fg);
  }

  // -------------------------------------------------------------------------
  // 7. Market & Artisan Stalls
  // -------------------------------------------------------------------------
  for (let i = 0; i < plan.stalls.length; i++) {
    const s = plan.stalls[i];
    const sg = new THREE.Group();
    sg.name = s.id;
    sg.position.set(s.x, 0, s.z);
    sg.rotation.y = s.rotationY;

    const sw = s.width;
    const sd = s.depth;

    const counter = new THREE.Mesh(unitBox, materials.woodWarm);
    counter.scale.set(sw, 1.05, sd * 0.78);
    counter.position.set(0, 0.525, 0);
    counter.castShadow = castShadows;
    counter.receiveShadow = true;
    sg.add(counter);

    const cloth = new THREE.Mesh(unitBox, materials.creamCloth);
    cloth.scale.set(sw + 0.1, 0.14, sd * 0.84);
    cloth.position.set(0, 1.06, 0);
    sg.add(cloth);

    // 4 Timber canopy poles
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const pole = new THREE.Mesh(unitCyl, materials.woodTimber);
        const poleH = sz < 0 ? 3.1 : 2.65;
        pole.scale.set(0.09, poleH, 0.09);
        pole.position.set(sx * (sw * 0.46), poleH * 0.5, sz * (sd * 0.36));
        pole.castShadow = castShadows;
        sg.add(pole);
      }
    }

    // Sloped striped fabric awning
    const awning = new THREE.Mesh(
      unitBox,
      s.awningTone === 'lavender' ? materials.awningLavender : materials.awningRose,
    );
    awning.scale.set(sw + 0.55, 0.12, sd + 0.75);
    awning.position.set(0, 2.88, 0.08);
    awning.rotation.x = 0.22;
    awning.castShadow = castShadows;
    sg.add(awning);

    // Goods displayed on the counter (breads, flasks, crates)
    const goodMats = [materials.breadCrust, materials.potionBlue, materials.potionLavender];
    for (let gIdx = -1; gIdx <= 1; gIdx++) {
      const item = new THREE.Mesh(unitBox, goodMats[(i + gIdx + 3) % goodMats.length]);
      item.scale.set(0.68, 0.34, 0.52);
      item.position.set(gIdx * (sw * 0.26), 1.3, 0.04);
      sg.add(item);
    }

    group.add(sg);
  }

  // -------------------------------------------------------------------------
  // 8. Gathering Benches
  // -------------------------------------------------------------------------
  for (const b of plan.benches) {
    const bg = new THREE.Group();
    bg.name = b.id;
    bg.position.set(b.x, 0, b.z);
    bg.rotation.y = b.rotationY;

    const len = b.length;
    const seat = new THREE.Mesh(unitBox, materials.woodWarm);
    seat.scale.set(len, 0.14, 0.72);
    seat.position.set(0, 0.62, 0);
    seat.castShadow = castShadows;
    seat.receiveShadow = true;
    bg.add(seat);

    const backrest = new THREE.Mesh(unitBox, materials.woodTimber);
    backrest.scale.set(len, 0.52, 0.12);
    backrest.position.set(0, 1.02, -0.32);
    backrest.rotation.x = -0.14;
    backrest.castShadow = castShadows;
    bg.add(backrest);

    for (const sx of [-1, 1]) {
      const leg = new THREE.Mesh(unitBox, materials.woodDark);
      leg.scale.set(0.18, 0.62, 0.64);
      leg.position.set(sx * (len * 0.42), 0.31, 0);
      bg.add(leg);
    }

    group.add(bg);
  }

  // -------------------------------------------------------------------------
  // 9. Wooden Street & Plaza Lanterns (automatically light up in Day/Night cycle)
  // -------------------------------------------------------------------------
  for (const l of plan.lanterns) {
    const lg = new THREE.Group();
    lg.name = l.id;
    lg.position.set(l.x, 0, l.z);

    const base = new THREE.Mesh(unitCyl, materials.stoneDark);
    base.scale.set(0.32, 0.48, 0.32);
    base.position.y = 0.24;
    lg.add(base);

    const pole = new THREE.Mesh(unitCyl, materials.woodTimber);
    pole.scale.set(0.15, l.height, 0.15);
    pole.position.y = l.height * 0.5;
    pole.castShadow = castShadows;
    lg.add(pole);

    const arm = new THREE.Mesh(unitBox, materials.woodDark);
    arm.scale.set(0.95, 0.14, 0.14);
    arm.position.set(0.38, l.height - 0.14, 0);
    lg.add(arm);

    const glow = new THREE.Mesh(unitBox, materials.lanternGlow);
    glow.scale.set(0.46, 0.62, 0.46);
    glow.position.set(0.72, l.height - 0.58, 0);
    lg.add(glow);

    const cap = new THREE.Mesh(unitBox, materials.ironDark);
    cap.scale.set(0.58, 0.16, 0.58);
    cap.position.set(0.72, l.height - 0.22, 0);
    lg.add(cap);

    group.add(lg);
  }

  // -------------------------------------------------------------------------
  // 10. Oak Barrel Clusters
  // -------------------------------------------------------------------------
  for (const bc of plan.barrels) {
    const bg = new THREE.Group();
    bg.name = bc.id;
    bg.position.set(bc.x, 0, bc.z);
    bg.rotation.y = bc.rotationY;

    const offsets: Array<[number, number, boolean]> =
      bc.count === 3
        ? [
            [-0.52, -0.35, false],
            [0.52, -0.3, false],
            [0.02, 0.56, true],
          ]
        : [
            [-0.45, 0, false],
            [0.48, 0.16, false],
          ];

    for (const [ox, oz, tilted] of offsets) {
      const barrel = new THREE.Group();
      barrel.position.set(ox, tilted ? 0.46 : 0.62, oz);
      if (tilted) {
        barrel.rotation.z = Math.PI / 2;
        barrel.rotation.y = 0.4;
      }

      const body = new THREE.Mesh(unitCyl, materials.woodWarm);
      body.scale.set(0.44, 1.24, 0.44);
      body.castShadow = castShadows;
      body.receiveShadow = true;
      barrel.add(body);

      for (const hy of [-0.36, 0.36]) {
        const hoop = new THREE.Mesh(unitCyl, materials.ironDark);
        hoop.scale.set(0.46, 0.09, 0.46);
        hoop.position.y = hy;
        barrel.add(hoop);
      }

      bg.add(barrel);
    }

    group.add(bg);
  }

  // -------------------------------------------------------------------------
  // 11. Pocket Flower Gardens
  // -------------------------------------------------------------------------
  for (let i = 0; i < plan.gardens.length; i++) {
    const gd = plan.gardens[i];
    const gg = new THREE.Group();
    gg.name = gd.id;
    gg.position.set(gd.x, 0, gd.z);

    // Stone planter rim + green foliage turf mound
    const border = new THREE.Mesh(unitBox, materials.stoneBeige);
    border.scale.set(gd.width, 0.34, gd.depth);
    border.position.y = 0.17;
    border.receiveShadow = true;
    gg.add(border);

    const turf = new THREE.Mesh(unitBox, materials.foliagePrimary);
    turf.scale.set(gd.width - 0.42, 0.24, gd.depth - 0.42);
    turf.position.y = 0.36;
    turf.receiveShadow = true;
    gg.add(turf);

    // Stylized rounded foliage bushes + colorful bloom tufts inside the bed
    const cols = Math.max(2, Math.round(gd.width / 2.2));
    const rows = Math.max(2, Math.round(gd.depth / 2.2));
    const flowerMats =
      gd.flowerTone === 'rose'
        ? [materials.flowerRose]
        : gd.flowerTone === 'cream'
          ? [materials.flowerCream]
          : gd.flowerTone === 'lavender'
            ? [flowerLavenderMat]
            : [materials.flowerRose, materials.flowerCream, flowerLavenderMat];

    for (let cx = 0; cx < cols; cx++) {
      for (let cz = 0; cz < rows; cz++) {
        const fx = ((cx + 0.5) / cols - 0.5) * (gd.width - 1.1);
        const fz = ((cz + 0.5) / rows - 0.5) * (gd.depth - 1.1);
        const bush = new THREE.Mesh(
          canopyGeo,
          (cx + cz) % 2 === 0 ? materials.foliageLight : materials.foliagePrimary,
        );
        bush.scale.set(0.66, 0.48, 0.66);
        bush.position.set(fx, 0.68, fz);
        gg.add(bush);

        const bloom = new THREE.Mesh(
          bloomGeo,
          flowerMats[(cx + cz + i) % flowerMats.length],
        );
        bloom.scale.set(0.75, 0.65, 0.75);
        bloom.position.set(fx, 1.04, fz);
        gg.add(bloom);
      }
    }

    group.add(gg);
  }

  // -------------------------------------------------------------------------
  // 12. Stylized Rounded Trees
  // -------------------------------------------------------------------------
  for (let i = 0; i < plan.trees.length; i++) {
    const tr = plan.trees[i];
    const tg = new THREE.Group();
    tg.name = tr.id;
    tg.position.set(tr.x, 0, tr.z);

    const sc = tr.scale;
    const shadow = new THREE.Mesh(contactPlane, materials.contactShadow);
    shadow.scale.set(tr.radius * 2.1, tr.radius * 2.1, 1);
    shadow.position.y = 0.015;
    tg.add(shadow);

    const trunkH = 3.2 * sc;
    const trunk = new THREE.Mesh(unitCyl, materials.woodTimber);
    trunk.scale.set(0.38 * sc, trunkH, 0.38 * sc);
    trunk.position.y = trunkH * 0.5;
    trunk.castShadow = castShadows;
    trunk.receiveShadow = true;
    tg.add(trunk);

    const mainMat = i % 3 === 0 ? materials.foliageLight : materials.foliagePrimary;
    const crownMain = new THREE.Mesh(canopyGeo, mainMat);
    crownMain.scale.set(2.35 * sc, 2.05 * sc, 2.35 * sc);
    crownMain.position.set(0, trunkH + 1.45 * sc, 0);
    crownMain.castShadow = castShadows;
    crownMain.receiveShadow = true;
    tg.add(crownMain);

    const sideSign = tr.seed % 2 === 0 ? 1 : -1;
    const crownSide = new THREE.Mesh(canopyGeo, materials.foliageDeep);
    crownSide.scale.set(1.65 * sc, 1.45 * sc, 1.65 * sc);
    crownSide.position.set(1.1 * sc * sideSign, trunkH + 0.85 * sc, 0.65 * sc);
    crownSide.castShadow = castShadows;
    tg.add(crownSide);

    const crownTop = new THREE.Mesh(canopyGeo, materials.foliageLight);
    crownTop.scale.set(1.45 * sc, 1.3 * sc, 1.45 * sc);
    crownTop.position.set(-0.75 * sc * sideSign, trunkH + 1.85 * sc, -0.55 * sc);
    tg.add(crownTop);

    group.add(tg);
  }

  return {
    group,
    disposables,
    extraMaterials,
    stats: {
      secondaryBuildings: plan.buildings.length,
      pathsAndPlazas: plan.paths.length,
      terracesAndStairs: plan.terraces.length,
      bridges: plan.bridges.length,
      fountains: plan.fountains.length,
      stalls: plan.stalls.length,
      benches: plan.benches.length,
      lanterns: plan.lanterns.length,
      barrelClusters: plan.barrels.length,
      gardens: plan.gardens.length,
      trees: plan.trees.length,
    },
  };
}
