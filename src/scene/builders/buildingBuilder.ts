import * as THREE from 'three';
import { BUILDINGS, type BuildingSpec } from '../layout';
import type { MaterialLibrary } from '../materials';

export interface BuildingsBuildResult {
  group: THREE.Group;
  disposables: THREE.BufferGeometry[];
}

function createGableWallTriangle(width: number, roofHeight: number): THREE.ExtrudeGeometry {
  const halfW = width * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-halfW, 0);
  shape.lineTo(0, roofHeight - 0.15);
  shape.lineTo(halfW, 0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.24,
    bevelEnabled: false,
  });
  geo.translate(0, 0, -0.12);
  return geo;
}

function buildSingleBuilding(
  spec: BuildingSpec,
  materials: MaterialLibrary,
  sharedGeos: {
    unitBox: THREE.BoxGeometry;
    unitCyl: THREE.CylinderGeometry;
    contactPlane: THREE.PlaneGeometry;
  },
  disposables: THREE.BufferGeometry[],
): THREE.Group {
  const bGroup = new THREE.Group();
  bGroup.name = spec.id;
  bGroup.position.set(spec.x, 0, spec.z);
  bGroup.rotation.y = spec.rotationY;

  const { width, depth, wallHeight, roofHeight, roofTone, hasJetty, hasChimney, hasDormer } = spec;
  const roofMat = materials.roofByTone[roofTone];

  // Grounding contact shadow beneath building footprint
  const shadow = new THREE.Mesh(sharedGeos.contactPlane, materials.contactShadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  shadow.scale.set(width * 1.24, depth * 1.24, 1);
  bGroup.add(shadow);

  // 1. Stone foundation plinth
  const plinthH = 0.72;
  const plinth = new THREE.Mesh(sharedGeos.unitBox, materials.stoneDark);
  plinth.scale.set(width + 0.36, plinthH, depth + 0.36);
  plinth.position.y = plinthH * 0.5;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  bGroup.add(plinth);

  // 2. Main stone-plaster walls (ground floor + optional cantilevered upper jetty)
  const lowerH = hasJetty ? wallHeight * 0.48 : wallHeight;
  const upperH = hasJetty ? wallHeight * 0.52 : 0;
  const upperW = hasJetty ? width + 0.52 : width;
  const upperD = hasJetty ? depth + 0.52 : depth;

  const lowerWall = new THREE.Mesh(sharedGeos.unitBox, materials.facadeStone);
  lowerWall.scale.set(width, lowerH, depth);
  lowerWall.position.y = plinthH + lowerH * 0.5;
  lowerWall.castShadow = true;
  lowerWall.receiveShadow = true;
  bGroup.add(lowerWall);

  if (hasJetty) {
    const upperWall = new THREE.Mesh(sharedGeos.unitBox, materials.facadeStone);
    upperWall.scale.set(upperW, upperH, upperD);
    upperWall.position.y = plinthH + lowerH + upperH * 0.5;
    upperWall.castShadow = true;
    upperWall.receiveShadow = true;
    bGroup.add(upperWall);

    // Timber corbel brackets supporting the cantilevered upper story
    const corbelCount = 4;
    for (let i = 0; i < corbelCount; i++) {
      const cx = -width * 0.42 + (i / (corbelCount - 1)) * (width * 0.84);
      for (const side of [-1, 1]) {
        const corbel = new THREE.Mesh(sharedGeos.unitBox, materials.woodTimber);
        corbel.scale.set(0.24, 0.52, 0.36);
        corbel.position.set(cx, plinthH + lowerH - 0.14, side * (depth * 0.5 + 0.12));
        corbel.rotation.x = side * 0.45;
        corbel.castShadow = true;
        bGroup.add(corbel);
      }
    }
  }

  const topWallY = plinthH + wallHeight;

  // 3. Half-timbered wood framing ("colombages" in #7A5236)
  const beamThick = 0.22;
  const addBeam = (
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    rotZ = 0,
    rotX = 0,
  ) => {
    const beam = new THREE.Mesh(sharedGeos.unitBox, materials.woodTimber);
    beam.position.set(x, y, z);
    beam.scale.set(sx, sy, sz);
    beam.rotation.set(rotX, 0, rotZ);
    beam.castShadow = true;
    beam.receiveShadow = true;
    bGroup.add(beam);
  };

  // Horizontal sill, mid-story, and top eave timber belts
  const addPerimeterBelt = (y: number, w: number, d: number, h = 0.24) => {
    addBeam(0, y, d * 0.5 + 0.04, w + 0.26, h, beamThick);
    addBeam(0, y, -d * 0.5 - 0.04, w + 0.26, h, beamThick);
    addBeam(w * 0.5 + 0.04, y, 0, beamThick, h, d + 0.26);
    addBeam(-w * 0.5 - 0.04, y, 0, beamThick, h, d + 0.26);
  };

  addPerimeterBelt(plinthH + 0.1, width, depth, 0.24);
  if (hasJetty) {
    addPerimeterBelt(plinthH + lowerH + 0.08, upperW, upperD, 0.28);
  } else {
    addPerimeterBelt(plinthH + wallHeight * 0.5, width, depth, 0.24);
  }
  addPerimeterBelt(topWallY - 0.1, upperW, upperD, 0.26);

  // Corner & intermediate vertical timber posts
  const postXs = [-0.5, -0.18, 0.18, 0.5];
  const postZs = [-0.5, 0, 0.5];

  for (const fx of postXs) {
    // Lower story front & back
    addBeam(fx * width, plinthH + lowerH * 0.5, depth * 0.5 + 0.04, beamThick, lowerH, beamThick);
    addBeam(fx * width, plinthH + lowerH * 0.5, -depth * 0.5 - 0.04, beamThick, lowerH, beamThick);
    // Upper story front & back
    if (hasJetty) {
      addBeam(
        fx * upperW,
        plinthH + lowerH + upperH * 0.5,
        upperD * 0.5 + 0.04,
        beamThick,
        upperH,
        beamThick,
      );
      addBeam(
        fx * upperW,
        plinthH + lowerH + upperH * 0.5,
        -upperD * 0.5 - 0.04,
        beamThick,
        upperH,
        beamThick,
      );
    }
  }

  for (const fz of postZs) {
    addBeam(width * 0.5 + 0.04, plinthH + lowerH * 0.5, fz * depth, beamThick, lowerH, beamThick);
    addBeam(-width * 0.5 - 0.04, plinthH + lowerH * 0.5, fz * depth, beamThick, lowerH, beamThick);
    if (hasJetty) {
      addBeam(
        upperW * 0.5 + 0.04,
        plinthH + lowerH + upperH * 0.5,
        fz * upperD,
        beamThick,
        upperH,
        beamThick,
      );
      addBeam(
        -upperW * 0.5 - 0.04,
        plinthH + lowerH + upperH * 0.5,
        fz * upperD,
        beamThick,
        upperH,
        beamThick,
      );
    }
  }

  // Diagonal timber braces on upper corners (signature medieval colombages)
  const braceY = hasJetty ? plinthH + lowerH + upperH * 0.5 : plinthH + wallHeight * 0.75;
  const braceH = hasJetty ? upperH * 0.78 : wallHeight * 0.42;
  for (const sideZ of [-1, 1]) {
    addBeam(-upperW * 0.34, braceY, sideZ * (upperD * 0.5 + 0.05), 0.16, braceH, 0.16, 0.52);
    addBeam(upperW * 0.34, braceY, sideZ * (upperD * 0.5 + 0.05), 0.16, braceH, 0.16, -0.52);
  }

  // 4. Front wooden arched/framed doorway facing +Z (toward plaza)
  const doorW = 1.48;
  const doorH = 2.35;
  const doorZ = depth * 0.5 + 0.08;

  // Stone threshold step
  const step = new THREE.Mesh(sharedGeos.unitBox, materials.stoneTrim);
  step.scale.set(doorW + 0.7, 0.24, 0.76);
  step.position.set(0, 0.12, depth * 0.5 + 0.34);
  step.receiveShadow = true;
  step.castShadow = true;
  bGroup.add(step);

  // Door jambs and lintel frame
  const doorFrame = new THREE.Mesh(sharedGeos.unitBox, materials.woodDark);
  doorFrame.scale.set(doorW + 0.34, doorH + 0.2, 0.24);
  doorFrame.position.set(0, plinthH * 0.4 + doorH * 0.5, doorZ);
  doorFrame.castShadow = true;
  bGroup.add(doorFrame);

  // Oak door panel
  const doorLeaf = new THREE.Mesh(sharedGeos.unitBox, materials.woodWarm);
  doorLeaf.scale.set(doorW, doorH, 0.12);
  doorLeaf.position.set(0, plinthH * 0.4 + doorH * 0.5, doorZ + 0.08);
  bGroup.add(doorLeaf);

  // Gilded door handle ring
  const handle = new THREE.Mesh(sharedGeos.unitCyl, materials.lanternGold);
  handle.rotation.x = Math.PI / 2;
  handle.scale.set(0.11, 0.12, 0.11);
  handle.position.set(doorW * 0.3, plinthH * 0.4 + doorH * 0.46, doorZ + 0.18);
  bGroup.add(handle);

  // Small protective wooden canopy over the door
  const porchRoof = new THREE.Mesh(sharedGeos.unitBox, roofMat);
  porchRoof.scale.set(doorW + 1.0, 0.18, 1.05);
  porchRoof.position.set(0, plinthH * 0.4 + doorH + 0.28, doorZ + 0.38);
  porchRoof.rotation.x = 0.26;
  porchRoof.castShadow = true;
  bGroup.add(porchRoof);

  // 5. Multi-pane casement windows with stone sills & shutters
  const addWindow = (x: number, y: number, z: number, rotY: number, w = 1.15, h = 1.25) => {
    const winGroup = new THREE.Group();
    winGroup.position.set(x, y, z);
    winGroup.rotation.y = rotY;

    // Frame
    const frame = new THREE.Mesh(sharedGeos.unitBox, materials.woodTimber);
    frame.scale.set(w + 0.22, h + 0.22, 0.16);
    frame.castShadow = true;
    winGroup.add(frame);

    // Glowing warm glass pane
    const pane = new THREE.Mesh(sharedGeos.unitBox, materials.windowWarm);
    pane.scale.set(w, h, 0.08);
    pane.position.z = 0.06;
    winGroup.add(pane);

    // Cross mullions
    const vBar = new THREE.Mesh(sharedGeos.unitBox, materials.woodDark);
    vBar.scale.set(0.08, h, 0.12);
    vBar.position.z = 0.08;
    winGroup.add(vBar);

    const hBar = new THREE.Mesh(sharedGeos.unitBox, materials.woodDark);
    hBar.scale.set(w, 0.08, 0.12);
    hBar.position.z = 0.08;
    winGroup.add(hBar);

    // Stone sill
    const sill = new THREE.Mesh(sharedGeos.unitBox, materials.stoneTrim);
    sill.scale.set(w + 0.4, 0.16, 0.32);
    sill.position.set(0, -h * 0.5 - 0.12, 0.09);
    winGroup.add(sill);

    // Wooden shutters on both sides
    for (const s of [-1, 1]) {
      const shutter = new THREE.Mesh(sharedGeos.unitBox, materials.woodWarm);
      shutter.scale.set(w * 0.36, h + 0.08, 0.08);
      shutter.position.set(s * (w * 0.5 + w * 0.22), 0, 0.07);
      shutter.rotation.y = -s * 0.18;
      winGroup.add(shutter);
    }

    bGroup.add(winGroup);
  };

  // Front windows (ground floor flanking doorway + upper floor)
  const groundWinY = plinthH + lowerH * 0.52;
  addWindow(-width * 0.32, groundWinY, depth * 0.5 + 0.06, 0, 1.05, 1.15);
  addWindow(width * 0.32, groundWinY, depth * 0.5 + 0.06, 0, 1.05, 1.15);

  const upperWinY = hasJetty ? plinthH + lowerH + upperH * 0.5 : plinthH + wallHeight * 0.74;
  if (hasJetty || wallHeight >= 5.3) {
    addWindow(-upperW * 0.26, upperWinY, upperD * 0.5 + 0.06, 0, 1.12, 1.2);
    addWindow(upperW * 0.26, upperWinY, upperD * 0.5 + 0.06, 0, 1.12, 1.2);
    // Back windows
    addWindow(-upperW * 0.24, upperWinY, -upperD * 0.5 - 0.06, Math.PI, 1.05, 1.15);
    addWindow(upperW * 0.24, upperWinY, -upperD * 0.5 - 0.06, Math.PI, 1.05, 1.15);
  }

  // Side windows
  addWindow(upperW * 0.5 + 0.06, upperWinY, 0, Math.PI / 2, 1.1, 1.18);
  addWindow(-upperW * 0.5 - 0.06, upperWinY, 0, -Math.PI / 2, 1.1, 1.18);

  // 6. Exposed half-timbered stone gable triangles (front/back) + overhanging twin sloped shingle roof
  const gableWallGeo = createGableWallTriangle(upperW, roofHeight);
  disposables.push(gableWallGeo);
  for (const side of [-1, 1]) {
    const gable = new THREE.Mesh(gableWallGeo, materials.facadeStone);
    gable.position.set(0, topWallY - 0.04, side * (upperD * 0.5 - 0.1));
    gable.castShadow = true;
    gable.receiveShadow = true;
    bGroup.add(gable);

    // Central king post & diagonal gable timber framing (#7A5236)
    const gz = side * (upperD * 0.5 + 0.04);
    addBeam(0, topWallY + roofHeight * 0.44, gz, 0.2, roofHeight * 0.84, 0.18);
    addBeam(
      -upperW * 0.18,
      topWallY + roofHeight * 0.24,
      gz,
      0.16,
      roofHeight * 0.52,
      0.16,
      0.46,
    );
    addBeam(
      upperW * 0.18,
      topWallY + roofHeight * 0.24,
      gz,
      0.16,
      roofHeight * 0.52,
      0.16,
      -0.46,
    );

    // Cozy attic gable window facing front/back
    addWindow(0, topWallY + roofHeight * 0.36, side * (upperD * 0.5 + 0.05), side > 0 ? 0 : Math.PI, 0.82, 0.88);
  }

  // Twin overhanging pitched shingle roof planes
  const overhangX = 0.88;
  const overhangZ = 0.8;
  const halfSpan = upperW * 0.5 + overhangX;
  const roofSlopeLen = Math.hypot(halfSpan, roofHeight) + 0.2;
  const roofSlopeAngle = Math.atan2(roofHeight, halfSpan);
  const roofDepthTotal = upperD + overhangZ * 2;
  const roofSlabThick = 0.28;

  for (const sideX of [-1, 1]) {
    const slab = new THREE.Mesh(sharedGeos.unitBox, roofMat);
    slab.scale.set(roofSlopeLen, roofSlabThick, roofDepthTotal);
    slab.position.set(
      sideX * (halfSpan * 0.5),
      topWallY + roofHeight * 0.5 - 0.05,
      0,
    );
    slab.rotation.z = -sideX * roofSlopeAngle;
    slab.castShadow = true;
    slab.receiveShadow = true;
    bGroup.add(slab);
  }

  // Sculpted wooden ridge beam along roof peak
  const ridge = new THREE.Mesh(sharedGeos.unitBox, materials.woodDark);
  ridge.scale.set(0.38, 0.34, roofDepthTotal + 0.14);
  ridge.position.set(0, topWallY + roofHeight + 0.02, 0);
  ridge.castShadow = true;
  bGroup.add(ridge);

  // Wooden bargeboards framing the front & back roof gables
  for (const sideZ of [-1, 1]) {
    for (const sideX of [-1, 1]) {
      const barge = new THREE.Mesh(sharedGeos.unitBox, materials.woodDark);
      barge.scale.set(roofSlopeLen, 0.24, 0.24);
      barge.position.set(
        sideX * (halfSpan * 0.5),
        topWallY + roofHeight * 0.5 - 0.12,
        sideZ * (upperD * 0.5 + overhangZ),
      );
      barge.rotation.z = -sideX * roofSlopeAngle;
      barge.castShadow = true;
      bGroup.add(barge);
    }
  }

  // 7. Optional proud pitched dormer window projecting cleanly out of the roof slope
  if (hasDormer) {
    const dormer = new THREE.Group();
    const dormerY = topWallY + roofHeight * 0.42;
    const roofSurfaceX = halfSpan * (1 - 0.42);
    dormer.position.set(roofSurfaceX + 0.25, dormerY, 0);
    dormer.rotation.y = Math.PI / 2;

    const dBox = new THREE.Mesh(sharedGeos.unitBox, materials.facadeStone);
    dBox.scale.set(1.55, 1.32, 1.95);
    dBox.castShadow = true;
    dBox.receiveShadow = true;
    dormer.add(dBox);

    // Timber corner posts on dormer face
    for (const sx of [-0.74, 0.74]) {
      const dp = new THREE.Mesh(sharedGeos.unitBox, materials.woodTimber);
      dp.scale.set(0.14, 1.36, 0.14);
      dp.position.set(sx, 0, 0.96);
      dormer.add(dp);
    }

    // Twin mini roof slopes on dormer
    const dHalfW = 1.05;
    const dRise = 0.78;
    const dSlopeLen = Math.hypot(dHalfW, dRise) + 0.1;
    const dAngle = Math.atan2(dRise, dHalfW);
    for (const sx of [-1, 1]) {
      const dRoof = new THREE.Mesh(sharedGeos.unitBox, roofMat);
      dRoof.scale.set(dSlopeLen, 0.18, 2.35);
      dRoof.position.set(sx * (dHalfW * 0.5), 0.66 + dRise * 0.5, 0.08);
      dRoof.rotation.z = -sx * dAngle;
      dRoof.castShadow = true;
      dormer.add(dRoof);
    }

    const dRidge = new THREE.Mesh(sharedGeos.unitBox, materials.woodDark);
    dRidge.scale.set(0.2, 0.18, 2.42);
    dRidge.position.set(0, 0.66 + dRise + 0.04, 0.08);
    dormer.add(dRidge);

    // Dormer window frame + warm glass + sill
    const dFrame = new THREE.Mesh(sharedGeos.unitBox, materials.woodTimber);
    dFrame.scale.set(0.96, 0.92, 0.14);
    dFrame.position.set(0, 0.02, 0.97);
    dormer.add(dFrame);

    const dPane = new THREE.Mesh(sharedGeos.unitBox, materials.windowWarm);
    dPane.scale.set(0.76, 0.72, 0.08);
    dPane.position.set(0, 0.02, 1.02);
    dormer.add(dPane);

    bGroup.add(dormer);
  }

  // 8. Optional stepped stone chimney stack with molded cap & dark flue
  if (hasChimney) {
    const chimX = -upperW * 0.28;
    const chimZ = -upperD * 0.22;
    const chimBaseY = topWallY + roofHeight * 0.34;
    const chimH = roofHeight * 0.84;

    const baseCollar = new THREE.Mesh(sharedGeos.unitBox, materials.stoneDark);
    baseCollar.scale.set(1.24, 0.55, 1.24);
    baseCollar.position.set(chimX, chimBaseY + 0.25, chimZ);
    baseCollar.castShadow = true;
    bGroup.add(baseCollar);

    const shaft = new THREE.Mesh(sharedGeos.unitBox, materials.stoneBeige);
    shaft.scale.set(0.96, chimH, 0.96);
    shaft.position.set(chimX, chimBaseY + chimH * 0.5, chimZ);
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    bGroup.add(shaft);

    const neck = new THREE.Mesh(sharedGeos.unitBox, materials.stoneDark);
    neck.scale.set(1.12, 0.2, 1.12);
    neck.position.set(chimX, chimBaseY + chimH - 0.14, chimZ);
    bGroup.add(neck);

    const cap = new THREE.Mesh(sharedGeos.unitBox, materials.stoneTrim);
    cap.scale.set(1.28, 0.22, 1.28);
    cap.position.set(chimX, chimBaseY + chimH + 0.08, chimZ);
    cap.castShadow = true;
    bGroup.add(cap);

    const flue = new THREE.Mesh(sharedGeos.unitBox, materials.ironDark);
    flue.scale.set(0.62, 0.14, 0.62);
    flue.position.set(chimX, chimBaseY + chimH + 0.18, chimZ);
    bGroup.add(flue);
  }

  return bGroup;
}

export function buildMedievalBuildings(materials: MaterialLibrary): BuildingsBuildResult {
  const group = new THREE.Group();
  group.name = 'MedievalBuildings';
  const disposables: THREE.BufferGeometry[] = [];

  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const unitCyl = new THREE.CylinderGeometry(1, 1, 1, 10);
  const contactPlane = new THREE.PlaneGeometry(1, 1);
  disposables.push(unitBox, unitCyl, contactPlane);

  const sharedGeos = { unitBox, unitCyl, contactPlane };

  for (const spec of BUILDINGS) {
    const bMesh = buildSingleBuilding(spec, materials, sharedGeos, disposables);
    group.add(bMesh);
  }

  return { group, disposables };
}
