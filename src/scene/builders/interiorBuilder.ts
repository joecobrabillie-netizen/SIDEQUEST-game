import * as THREE from 'three';
import type { MaterialLibrary } from '../materials';
import type { InteriorDefinition } from '../interiors/interiorRegistry';
import { PALETTE } from '../palette';

export interface BuiltInterior {
  group: THREE.Group;
  update: (elapsed: number) => void;
  dispose: () => void;
}

/**
 * Lazily builds a stylized cutaway 3D medieval interior diorama matching SIDEQUEST's
 * palette and material library. Open on the +Z and +X sides so OrbitControls provides
 * unobstructed inspection on PC, tablet, and mobile.
 */
export function buildModularInterior(
  def: InteriorDefinition,
  materials: MaterialLibrary,
  isSoftwareGl: boolean,
): BuiltInterior {
  const group = new THREE.Group();
  group.name = `Interior_${def.elementId}`;

  const disposables: THREE.BufferGeometry[] = [];
  const extraMaterials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(geo: T): T => {
    disposables.push(geo);
    return geo;
  };
  const trackMat = <T extends THREE.Material>(mat: T): T => {
    extraMaterials.push(mat);
    return mat;
  };

  const w = def.roomWidth;
  const d = def.roomDepth;
  const h = def.roomHeight;
  const halfW = w * 0.5;
  const halfD = d * 0.5;
  const wallT = 0.45;

  const isGrotto = def.theme === 'grotto';

  // Cozy dedicated interior lighting rig (warm key + soft ambient bounce)
  const interiorAmbient = new THREE.HemisphereLight(
    isGrotto ? 0xbfe3f2 : 0xf7e8ce,
    isGrotto ? 0x3b4d3c : 0x5c3c26,
    isGrotto ? 0.85 : 1.05,
  );
  group.add(interiorAmbient);

  const interiorMainLight = new THREE.PointLight(
    isGrotto ? PALETTE.lanternGold : 0xffd28a,
    isGrotto ? 2.4 : 2.8,
    24,
    1.5,
  );
  interiorMainLight.position.set(0, h - 1.1, 0.5);
  group.add(interiorMainLight);

  let accentGlowLight: THREE.PointLight | null = null;
  let floatingRelic: THREE.Object3D | null = null;
  const swayingLanterns: THREE.Object3D[] = [];

  // 1. Floor slab & stone skirt foundation
  const floorMat = isGrotto
    ? materials.stoneDark
    : def.theme === 'forge'
      ? materials.stoneBeige
      : materials.woodWarm;
  const floorGeo = trackGeo(new THREE.BoxGeometry(w + 0.8, 0.5, d + 0.8));
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.set(0, -0.25, 0);
  floorMesh.receiveShadow = !isSoftwareGl;
  group.add(floorMesh);

  // Subtle exterior stone plinth under floor
  const plinthGeo = trackGeo(new THREE.BoxGeometry(w + 1.4, 0.35, d + 1.4));
  const plinth = new THREE.Mesh(plinthGeo, materials.stoneDark);
  plinth.position.set(0, -0.65, 0);
  group.add(plinth);

  if (!isGrotto) {
    // 2. Cutaway Back Wall (-Z) & Left Wall (-X) with half-timber framing
    const backWallGeo = trackGeo(new THREE.BoxGeometry(w + wallT, h, wallT));
    const backWall = new THREE.Mesh(backWallGeo, materials.facadeStone);
    backWall.position.set(-wallT * 0.25, h * 0.5, -halfD - wallT * 0.5);
    backWall.receiveShadow = !isSoftwareGl;
    group.add(backWall);

    const leftWallGeo = trackGeo(new THREE.BoxGeometry(wallT, h, d));
    const leftWall = new THREE.Mesh(leftWallGeo, materials.facadeStone);
    leftWall.position.set(-halfW - wallT * 0.5, h * 0.5, 0);
    leftWall.receiveShadow = !isSoftwareGl;
    group.add(leftWall);

    // Timber beams & vertical posts along interior walls
    const beamHGeo = trackGeo(new THREE.BoxGeometry(w + 0.5, 0.34, 0.36));
    const topBeamBack = new THREE.Mesh(beamHGeo, materials.woodTimber);
    topBeamBack.position.set(0, h - 0.18, -halfD - 0.12);
    group.add(topBeamBack);

    const midBeamBack = new THREE.Mesh(beamHGeo, materials.woodTimber);
    midBeamBack.position.set(0, 1.35, -halfD - 0.1);
    group.add(midBeamBack);

    const beamLeftGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.34, d + 0.4));
    const topBeamLeft = new THREE.Mesh(beamLeftGeo, materials.woodTimber);
    topBeamLeft.position.set(-halfW - 0.12, h - 0.18, 0);
    group.add(topBeamLeft);

    const postGeo = trackGeo(new THREE.BoxGeometry(0.34, h, 0.34));
    const postPositions: Array<[number, number]> = [
      [-halfW - 0.1, -halfD - 0.1],
      [0, -halfD - 0.1],
      [halfW - 0.1, -halfD - 0.1],
      [-halfW - 0.1, 0],
      [-halfW - 0.1, halfD - 0.1],
    ];
    for (const [px, pz] of postPositions) {
      const post = new THREE.Mesh(postGeo, materials.woodDark);
      post.position.set(px, h * 0.5, pz);
      group.add(post);
    }

    // Overhead exposed ceiling rafters (cutaway style so top remains readable)
    const rafterGeo = trackGeo(new THREE.BoxGeometry(w, 0.24, 0.26));
    for (let i = 0; i < 3; i++) {
      const rz = -halfD + 1.5 + i * ((d - 3.0) / 2);
      const rafter = new THREE.Mesh(rafterGeo, materials.woodTimber);
      rafter.position.set(0, h - 0.2, rz);
      group.add(rafter);
    }

    // Glowing arched window on the left wall
    const winFrameGeo = trackGeo(new THREE.BoxGeometry(0.18, 2.2, 2.0));
    const winFrame = new THREE.Mesh(winFrameGeo, materials.woodDark);
    winFrame.position.set(-halfW + 0.02, 2.8, 0.4);
    group.add(winFrame);

    const winPaneGeo = trackGeo(new THREE.BoxGeometry(0.12, 1.85, 1.65));
    const winPane = new THREE.Mesh(winPaneGeo, materials.windowWarm);
    winPane.position.set(-halfW + 0.08, 2.8, 0.4);
    group.add(winPane);
  }

  // Helper: stone fireplace hearth
  const addHearth = (hx: number, hz: number, emberColor = 0xe87b35) => {
    const hearthGroup = new THREE.Group();
    hearthGroup.position.set(hx, 0, hz);

    const baseGeo = trackGeo(new THREE.BoxGeometry(3.2, 2.4, 1.5));
    const base = new THREE.Mesh(baseGeo, materials.stoneBeige);
    base.position.set(0, 1.2, 0);
    hearthGroup.add(base);

    const flueGeo = trackGeo(new THREE.BoxGeometry(2.0, h - 2.2, 1.2));
    const flue = new THREE.Mesh(flueGeo, materials.stoneTrim);
    flue.position.set(0, 2.2 + (h - 2.2) * 0.5, -0.1);
    hearthGroup.add(flue);

    const mantleGeo = trackGeo(new THREE.BoxGeometry(3.5, 0.28, 1.75));
    const mantle = new THREE.Mesh(mantleGeo, materials.woodDark);
    mantle.position.set(0, 2.42, 0.08);
    hearthGroup.add(mantle);

    const emberMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: emberColor,
        emissive: new THREE.Color(emberColor),
        emissiveIntensity: 1.85,
        roughness: 0.35,
      }),
    );
    const emberGeo = trackGeo(new THREE.BoxGeometry(1.7, 0.85, 0.65));
    const ember = new THREE.Mesh(emberGeo, emberMat);
    ember.position.set(0, 0.62, 0.48);
    hearthGroup.add(ember);

    accentGlowLight = new THREE.PointLight(emberColor, 2.4, 14, 1.5);
    accentGlowLight.position.set(hx, 1.3, hz + 1.2);
    group.add(accentGlowLight);
    group.add(hearthGroup);
  };

  // Helper: hanging stylized lantern
  const addHangingLantern = (lx: number, ly: number, lz: number) => {
    const holder = new THREE.Group();
    holder.position.set(lx, h - 0.25, lz);
    const drop = Math.max(0.6, h - 0.25 - ly);

    const cordGeo = trackGeo(new THREE.CylinderGeometry(0.03, 0.03, drop, 6));
    const cord = new THREE.Mesh(cordGeo, materials.ironDark);
    cord.position.set(0, -drop * 0.5, 0);
    holder.add(cord);

    const bodyGeo = trackGeo(new THREE.CylinderGeometry(0.26, 0.22, 0.55, 8));
    const body = new THREE.Mesh(bodyGeo, materials.lanternGlow);
    body.position.set(0, -drop - 0.26, 0);
    holder.add(body);

    const capGeo = trackGeo(new THREE.ConeGeometry(0.34, 0.22, 8));
    const cap = new THREE.Mesh(capGeo, materials.lanternGold);
    cap.position.set(0, -drop + 0.06, 0);
    holder.add(cap);

    group.add(holder);
    swayingLanterns.push(holder);
  };

  // Helper: sturdy oak table
  const addTable = (tx: number, tz: number, tw: number, td: number, th = 1.05) => {
    const topGeo = trackGeo(new THREE.BoxGeometry(tw, 0.16, td));
    const top = new THREE.Mesh(topGeo, materials.woodTimber);
    top.position.set(tx, th, tz);
    group.add(top);

    const legGeo = trackGeo(new THREE.BoxGeometry(0.18, th, 0.18));
    const dx = tw * 0.5 - 0.22;
    const dz = td * 0.5 - 0.22;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const leg = new THREE.Mesh(legGeo, materials.woodDark);
        leg.position.set(tx + sx * dx, th * 0.5, tz + sz * dz);
        group.add(leg);
      }
    }
  };

  // 3. Theme-Specific Interior Furnishings
  switch (def.theme) {
    case 'forge': {
      addHearth(-1.5, -halfD + 0.78, 0xf27a24);

      // Central Oak Stump + Forged Iron Anvil
      const stumpGeo = trackGeo(new THREE.CylinderGeometry(0.68, 0.78, 0.9, 10));
      const stump = new THREE.Mesh(stumpGeo, materials.woodTimber);
      stump.position.set(0.4, 0.45, 0.2);
      group.add(stump);

      const anvilBaseGeo = trackGeo(new THREE.BoxGeometry(1.1, 0.45, 0.65));
      const anvilBase = new THREE.Mesh(anvilBaseGeo, materials.ironDark);
      anvilBase.position.set(0.4, 1.1, 0.2);
      group.add(anvilBase);

      const anvilTopGeo = trackGeo(new THREE.BoxGeometry(1.55, 0.36, 0.78));
      const anvilTop = new THREE.Mesh(anvilTopGeo, materials.ironDark);
      anvilTop.position.set(0.4, 1.48, 0.2);
      group.add(anvilTop);

      const hornGeo = trackGeo(new THREE.ConeGeometry(0.24, 0.75, 8));
      hornGeo.rotateZ(-Math.PI / 2);
      const horn = new THREE.Mesh(hornGeo, materials.ironDark);
      horn.position.set(1.42, 1.48, 0.2);
      group.add(horn);

      // Quenching Water Barrel
      const barrelGeo = trackGeo(new THREE.CylinderGeometry(0.56, 0.5, 1.15, 12));
      const barrel = new THREE.Mesh(barrelGeo, materials.woodDark);
      barrel.position.set(-2.4, 0.575, 0.9);
      group.add(barrel);

      const waterTopGeo = trackGeo(new THREE.CylinderGeometry(0.48, 0.48, 0.08, 12));
      const waterTop = new THREE.Mesh(waterTopGeo, materials.water);
      waterTop.position.set(-2.4, 1.12, 0.9);
      group.add(waterTop);

      // Blacksmith Workbench + Glowing Ingots along Back-Right Wall
      addTable(3.0, -halfD + 1.4, 3.2, 1.4, 1.0);
      const ingotGeo = trackGeo(new THREE.BoxGeometry(0.6, 0.16, 0.24));
      for (let i = 0; i < 3; i++) {
        const ingot = new THREE.Mesh(ingotGeo, i === 0 ? materials.lanternGlow : materials.ironDark);
        ingot.position.set(2.2 + i * 0.72, 1.16, -halfD + 1.4);
        group.add(ingot);
      }

      // Tool & Weapon Rack on Back Wall
      const rackGeo = trackGeo(new THREE.BoxGeometry(2.6, 0.2, 0.16));
      const rack = new THREE.Mesh(rackGeo, materials.woodDark);
      rack.position.set(3.0, 2.7, -halfD + 0.15);
      group.add(rack);

      const bladeGeo = trackGeo(new THREE.BoxGeometry(0.14, 1.35, 0.06));
      for (let i = 0; i < 4; i++) {
        const blade = new THREE.Mesh(bladeGeo, materials.ironDark);
        blade.position.set(2.1 + i * 0.6, 2.55, -halfD + 0.22);
        group.add(blade);
      }

      addHangingLantern(0.2, 3.9, -0.5);
      addHangingLantern(3.2, 4.0, 1.5);
      break;
    }

    case 'guildhall': {
      addHearth(-3.0, -halfD + 0.78, 0xeb8d38);

      // Woven Lavender Rug
      const rugGeo = trackGeo(new THREE.BoxGeometry(6.8, 0.05, 4.6));
      const rug = new THREE.Mesh(rugGeo, materials.awningLavender);
      rug.position.set(0.4, 0.03, 0.4);
      group.add(rug);

      // Grand Cartography Table with Rolled Scrolls & Glowing Lantern
      addTable(0.4, 0.4, 4.2, 2.2, 1.05);
      const mapGeo = trackGeo(new THREE.BoxGeometry(2.6, 0.04, 1.4));
      const map = new THREE.Mesh(mapGeo, materials.creamCloth);
      map.position.set(0.4, 1.16, 0.4);
      group.add(map);

      const tableLanternGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.2, 0.42, 8));
      const tableLantern = new THREE.Mesh(tableLanternGeo, materials.lanternGlow);
      tableLantern.position.set(1.9, 1.36, 0.0);
      group.add(tableLantern);

      // Quest Board mounted on Back-Right Wall
      const boardGeo = trackGeo(new THREE.BoxGeometry(3.4, 2.1, 0.18));
      const board = new THREE.Mesh(boardGeo, materials.woodTimber);
      board.position.set(2.8, 2.8, -halfD + 0.12);
      group.add(board);

      const noteGeo = trackGeo(new THREE.BoxGeometry(0.55, 0.68, 0.04));
      for (let i = 0; i < 4; i++) {
        const note = new THREE.Mesh(noteGeo, materials.creamCloth);
        note.position.set(1.75 + i * 0.72, 2.95 + (i % 2 === 0 ? 0.18 : -0.22), -halfD + 0.24);
        group.add(note);
      }

      // Heraldic Banners on Left Wall
      const bannerGeo = trackGeo(new THREE.BoxGeometry(0.08, 2.5, 1.1));
      const banner1 = new THREE.Mesh(bannerGeo, materials.awningRose);
      banner1.position.set(-halfW + 0.1, 3.2, -2.8);
      group.add(banner1);
      const banner2 = new THREE.Mesh(bannerGeo, materials.awningLavender);
      banner2.position.set(-halfW + 0.1, 3.2, 3.0);
      group.add(banner2);

      // Oak Benches beside Map Table
      const benchGeo = trackGeo(new THREE.BoxGeometry(3.2, 0.52, 0.6));
      const benchN = new THREE.Mesh(benchGeo, materials.woodTimber);
      benchN.position.set(0.4, 0.26, -1.35);
      group.add(benchN);
      const benchS = new THREE.Mesh(benchGeo, materials.woodTimber);
      benchS.position.set(0.4, 0.26, 2.15);
      group.add(benchS);

      addHangingLantern(-0.8, 4.3, 0.4);
      addHangingLantern(2.6, 4.3, 0.4);
      break;
    }

    case 'inn': {
      addHearth(-2.6, -halfD + 0.78, 0xf08c38);

      // Cozy Dusty-Rose Rug
      const rugGeo = trackGeo(new THREE.BoxGeometry(5.6, 0.05, 4.2));
      const rug = new THREE.Mesh(rugGeo, materials.awningRose);
      rug.position.set(-0.6, 0.03, 0.8);
      group.add(rug);

      // Oak Tavern Counter along Back-Right
      const counterGeo = trackGeo(new THREE.BoxGeometry(4.4, 1.2, 1.15));
      const counter = new THREE.Mesh(counterGeo, materials.woodTimber);
      counter.position.set(2.8, 0.6, -halfD + 2.4);
      group.add(counter);

      // Bread Loaves & Pitcher on Counter
      const loafGeo = trackGeo(new THREE.SphereGeometry(0.28, 10, 8));
      loafGeo.scale(1.3, 0.7, 0.9);
      const loaf = new THREE.Mesh(loafGeo, materials.breadCrust);
      loaf.position.set(2.0, 1.36, -halfD + 2.4);
      group.add(loaf);

      const mugGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.16, 0.34, 8));
      for (let i = 0; i < 3; i++) {
        const mug = new THREE.Mesh(mugGeo, materials.terracotta);
        mug.position.set(3.2 + i * 0.46, 1.38, -halfD + 2.35);
        group.add(mug);
      }

      // Oak Barrels behind Counter
      const barrelGeo = trackGeo(new THREE.CylinderGeometry(0.48, 0.46, 1.1, 10));
      for (let i = 0; i < 3; i++) {
        const barrel = new THREE.Mesh(barrelGeo, materials.woodDark);
        barrel.position.set(1.6 + i * 1.2, 0.55, -halfD + 0.85);
        group.add(barrel);
      }

      // Two Cozy Round Tavern Tables with Stools & Candles
      const roundTopGeo = trackGeo(new THREE.CylinderGeometry(1.05, 1.05, 0.14, 14));
      const postLegGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.28, 0.96, 10));
      const stoolGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.32, 0.58, 10));
      const candleGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.09, 0.34, 8));

      const tableSpots: Array<[number, number]> = [
        [-1.8, 1.2],
        [2.2, 1.6],
      ];
      for (const [tx, tz] of tableSpots) {
        const top = new THREE.Mesh(roundTopGeo, materials.woodTimber);
        top.position.set(tx, 1.0, tz);
        group.add(top);

        const leg = new THREE.Mesh(postLegGeo, materials.woodDark);
        leg.position.set(tx, 0.48, tz);
        group.add(leg);

        const candle = new THREE.Mesh(candleGeo, materials.lanternGlow);
        candle.position.set(tx, 1.24, tz);
        group.add(candle);

        for (const [sx, sz] of [
          [-1.35, 0],
          [1.35, 0],
          [0, 1.35],
        ]) {
          const stool = new THREE.Mesh(stoolGeo, materials.woodDark);
          stool.position.set(tx + sx, 0.29, tz + sz);
          group.add(stool);
        }
      }

      addHangingLantern(-1.6, 4.1, 1.0);
      addHangingLantern(2.4, 4.1, -0.4);
      break;
    }

    case 'lantern-inn': {
      // Lavender Lounge Rug
      const rugGeo = trackGeo(new THREE.BoxGeometry(7.2, 0.05, 5.2));
      const rug = new THREE.Mesh(rugGeo, materials.awningLavender);
      rug.position.set(0, 0.03, 0.4);
      group.add(rug);

      // Illuminated Candle & Lantern Shelves along Back Wall
      const shelfBackGeo = trackGeo(new THREE.BoxGeometry(5.6, 3.6, 0.7));
      const shelfBack = new THREE.Mesh(shelfBackGeo, materials.woodDark);
      shelfBack.position.set(0.2, 1.8, -halfD + 0.45);
      group.add(shelfBack);

      const jarGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.16, 0.44, 8));
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 5; col++) {
          const jar = new THREE.Mesh(
            jarGeo,
            (row + col) % 2 === 0 ? materials.lanternGlow : materials.lanternGold,
          );
          jar.position.set(-1.9 + col * 1.05, 1.5 + row * 1.15, -halfD + 0.85);
          group.add(jar);
        }
      }

      // Cozy Reading Tables & Cushioned Benches
      addTable(-2.0, 1.0, 2.4, 1.5, 0.96);
      addTable(2.2, 1.0, 2.4, 1.5, 0.96);

      const potGeo = trackGeo(new THREE.CylinderGeometry(0.42, 0.3, 0.65, 10));
      const pot = new THREE.Mesh(potGeo, materials.terracotta);
      pot.position.set(-4.6, 0.33, -3.2);
      group.add(pot);

      const bloomGeo = trackGeo(new THREE.DodecahedronGeometry(0.45, 0));
      const bloom = new THREE.Mesh(bloomGeo, materials.flowerRose);
      bloom.position.set(-4.6, 0.9, -3.2);
      group.add(bloom);

      // 4 Warm Suspended Paper Lanterns
      addHangingLantern(-2.6, 4.0, -0.8);
      addHangingLantern(0.0, 4.4, 0.8);
      addHangingLantern(2.6, 4.0, -0.8);
      addHangingLantern(0.0, 3.8, -2.0);

      accentGlowLight = new THREE.PointLight(PALETTE.lanternGold, 2.2, 16, 1.4);
      accentGlowLight.position.set(0, 3.6, 0);
      group.add(accentGlowLight);
      break;
    }

    case 'grotto': {
      // Sculpted Mossy Cavern Back & Left Rock Arc
      const rockGeo = trackGeo(new THREE.DodecahedronGeometry(2.3, 1));
      const rockSpots: Array<[number, number, number, number]> = [
        [-5.2, 2.0, -4.2, 1.2],
        [-2.2, 2.6, -4.9, 1.35],
        [1.2, 2.4, -4.8, 1.3],
        [4.5, 2.1, -4.1, 1.2],
        [-5.6, 2.1, -0.8, 1.25],
        [-5.4, 1.9, 2.6, 1.1],
      ];
      for (const [rx, ry, rz, rs] of rockSpots) {
        const rock = new THREE.Mesh(rockGeo, materials.stoneBeige);
        rock.position.set(rx, ry, rz);
        rock.scale.set(rs, rs * 1.15, rs);
        rock.rotation.set(rx * 0.3, rz * 0.4, 0.15);
        group.add(rock);

        const moss = new THREE.Mesh(rockGeo, materials.foliagePrimary);
        moss.position.set(rx, ry + rs * 1.15, rz);
        moss.scale.set(rs * 0.72, rs * 0.32, rs * 0.72);
        group.add(moss);
      }

      // Shallow Tranquil Spring Pool
      const poolGeo = trackGeo(new THREE.CylinderGeometry(2.4, 2.4, 0.16, 18));
      const pool = new THREE.Mesh(poolGeo, materials.water);
      pool.position.set(2.4, 0.08, 1.4);
      group.add(pool);

      const poolRimGeo = trackGeo(new THREE.TorusGeometry(2.45, 0.24, 8, 22));
      poolRimGeo.rotateX(Math.PI / 2);
      const poolRim = new THREE.Mesh(poolRimGeo, materials.stoneTrim);
      poolRim.position.set(2.4, 0.14, 1.4);
      group.add(poolRim);

      // Ancient Carved Stone Altar + Floating Golden Relic Crystal
      const altarBaseGeo = trackGeo(new THREE.CylinderGeometry(1.4, 1.75, 0.9, 8));
      const altarBase = new THREE.Mesh(altarBaseGeo, materials.stoneBeige);
      altarBase.position.set(-0.6, 0.45, -1.2);
      group.add(altarBase);

      const altarTopGeo = trackGeo(new THREE.CylinderGeometry(1.1, 1.2, 0.3, 8));
      const altarTop = new THREE.Mesh(altarTopGeo, materials.stoneTrim);
      altarTop.position.set(-0.6, 1.05, -1.2);
      group.add(altarTop);

      const relicGeo = trackGeo(new THREE.OctahedronGeometry(0.62, 0));
      const relic = new THREE.Mesh(relicGeo, materials.lanternGlow);
      relic.position.set(-0.6, 2.25, -1.2);
      group.add(relic);
      floatingRelic = relic;

      // Soft Wildflower & Fern Tufts around Sanctuary
      const fernGeo = trackGeo(new THREE.ConeGeometry(0.55, 0.9, 6));
      for (const [fx, fz] of [
        [-3.2, -2.5],
        [-3.4, 1.8],
        [1.2, -2.8],
        [4.2, -1.2],
      ]) {
        const fern = new THREE.Mesh(fernGeo, materials.foliageLight);
        fern.position.set(fx, 0.42, fz);
        group.add(fern);
      }

      accentGlowLight = new THREE.PointLight(PALETTE.lanternGold, 2.8, 16, 1.3);
      accentGlowLight.position.set(-0.6, 2.5, -1.2);
      group.add(accentGlowLight);
      break;
    }
  }

  return {
    group,
    update: (elapsed: number) => {
      if (accentGlowLight) {
        accentGlowLight.intensity = 2.3 + Math.sin(elapsed * 2.4) * 0.25;
      }
      if (floatingRelic) {
        floatingRelic.position.y = 2.25 + Math.sin(elapsed * 1.8) * 0.14;
        floatingRelic.rotation.y = elapsed * 0.65;
      }
      for (let i = 0; i < swayingLanterns.length; i++) {
        swayingLanterns[i].rotation.z = Math.sin(elapsed * 1.4 + i * 1.3) * 0.035;
      }
    },
    dispose: () => {
      for (const geo of disposables) geo.dispose();
      for (const mat of extraMaterials) mat.dispose();
    },
  };
}
