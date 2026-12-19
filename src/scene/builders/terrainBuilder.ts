import * as THREE from 'three';
import { WORLD_CONFIG } from '../layout';
import { PALETTE } from '../palette';
import type { MaterialLibrary } from '../materials';

export interface TerrainBuildResult {
  group: THREE.Group;
  disposables: THREE.BufferGeometry[];
}

export function buildTerrainAndPlaza(materials: MaterialLibrary): TerrainBuildResult {
  const group = new THREE.Group();
  group.name = 'TerrainAndPlaza';
  const disposables: THREE.BufferGeometry[] = [];

  const { terrainSize, terrainHalf, plazaSize, plazaHalf, pathWidth, pathHalfWidth } = WORLD_CONFIG;

  // 1. Soft horizon meadow skirt below y = -0.06 so the 80x80 plateau never floats over a void
  const skirtGeo = new THREE.CircleGeometry(185, 48);
  skirtGeo.rotateX(-Math.PI / 2);
  disposables.push(skirtGeo);
  const skirtMesh = new THREE.Mesh(skirtGeo, materials.meadowSkirt);
  skirtMesh.position.y = -0.14;
  skirtMesh.receiveShadow = true;
  group.add(skirtMesh);

  // 2. Compact 80 x 80 main lush terrain plate
  const terrainGeo = new THREE.BoxGeometry(terrainSize, 0.24, terrainSize, 1, 1, 1);
  disposables.push(terrainGeo);
  const terrainMesh = new THREE.Mesh(terrainGeo, materials.meadow);
  terrainMesh.position.y = -0.12;
  terrainMesh.receiveShadow = true;
  terrainMesh.name = 'MainTerrain80x80';
  group.add(terrainMesh);

  // Subtle earthen rim along the 80x80 meadow perimeter
  const rimStripH = 0.09;
  const rimThickness = 0.7;
  const rimNSGeo = new THREE.BoxGeometry(terrainSize + rimThickness, rimStripH, rimThickness);
  const rimEWGeo = new THREE.BoxGeometry(rimThickness, rimStripH, terrainSize + rimThickness);
  disposables.push(rimNSGeo, rimEWGeo);

  for (const sign of [-1, 1]) {
    const ns = new THREE.Mesh(rimNSGeo, materials.foliageDeep);
    ns.position.set(0, -0.03, sign * terrainHalf);
    ns.receiveShadow = true;
    group.add(ns);

    const ew = new THREE.Mesh(rimEWGeo, materials.foliageDeep);
    ew.position.set(sign * terrainHalf, -0.03, 0);
    ew.receiveShadow = true;
    group.add(ew);
  }

  // 3. Central 30 x 30 paved stone plaza (raised slightly at y = 0.04 to prevent Z-fighting)
  const plazaThickness = 0.1;
  const plazaGeo = new THREE.BoxGeometry(plazaSize, plazaThickness, plazaSize);
  disposables.push(plazaGeo);
  const plazaMesh = new THREE.Mesh(plazaGeo, materials.plazaCobble);
  plazaMesh.position.y = 0.02;
  plazaMesh.receiveShadow = true;
  plazaMesh.name = 'CentralPlaza30x30';
  group.add(plazaMesh);

  // 4. Beveled stone curb border around the 30x30 plaza with 4-unit openings for the 4 paths
  const curbSegmentLen = plazaHalf - pathHalfWidth; // 13 units on each side of the path
  const curbHeight = 0.13;
  const curbWidth = 0.42;
  const curbGeoX = new THREE.BoxGeometry(curbSegmentLen, curbHeight, curbWidth);
  const curbGeoZ = new THREE.BoxGeometry(curbWidth, curbHeight, curbSegmentLen);
  disposables.push(curbGeoX, curbGeoZ);

  const curbOffset = pathHalfWidth + curbSegmentLen * 0.5;
  for (const side of [-1, 1]) {
    for (const seg of [-1, 1]) {
      const northSouthCurb = new THREE.Mesh(curbGeoX, materials.stoneTrim);
      northSouthCurb.position.set(seg * curbOffset, curbHeight * 0.5 + 0.01, side * plazaHalf);
      northSouthCurb.castShadow = true;
      northSouthCurb.receiveShadow = true;
      group.add(northSouthCurb);

      const eastWestCurb = new THREE.Mesh(curbGeoZ, materials.stoneTrim);
      eastWestCurb.position.set(side * plazaHalf, curbHeight * 0.5 + 0.01, seg * curbOffset);
      eastWestCurb.castShadow = true;
      eastWestCurb.receiveShadow = true;
      group.add(eastWestCurb);
    }
  }

  // Corner stone bollards on the 4 plaza corners
  const cornerPostGeo = new THREE.CylinderGeometry(0.32, 0.38, 0.45, 8);
  disposables.push(cornerPostGeo);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(cornerPostGeo, materials.stoneBeige);
      post.position.set(sx * plazaHalf, 0.24, sz * plazaHalf);
      post.castShadow = true;
      post.receiveShadow = true;
      group.add(post);
    }
  }

  // 5. Instanced irregular accent flagstones on the plaza & fountain promenade ring
  const stoneUnitGeo = new THREE.CylinderGeometry(0.55, 0.62, 0.04, 6);
  disposables.push(stoneUnitGeo);

  const flagstoneTransforms: Array<{
    x: number;
    z: number;
    sx: number;
    sz: number;
    rot: number;
    color: number;
  }> = [];

  // Decorative concentric stone collar rings framing the 6-unit circular fountain
  const ringRadii = [3.55, 4.45];
  for (let rIdx = 0; rIdx < ringRadii.length; rIdx++) {
    const radius = ringRadii[rIdx];
    const count = rIdx === 0 ? 22 : 28;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + rIdx * 0.14;
      flagstoneTransforms.push({
        x: Math.cos(angle) * radius,
        z: Math.sin(angle) * radius,
        sx: 0.68 + (i % 3) * 0.06,
        sz: 0.52 + ((i + 1) % 2) * 0.08,
        rot: -angle + Math.PI / 2,
        color: i % 2 === 0 ? PALETTE.stoneLight : PALETTE.stoneBeige,
      });
    }
  }

  const flagstoneMat = materials.stoneTrim.clone();
  flagstoneMat.color.setHex(0xffffff);
  const flagstoneInst = new THREE.InstancedMesh(
    stoneUnitGeo,
    flagstoneMat,
    flagstoneTransforms.length,
  );
  flagstoneInst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const colorObj = new THREE.Color();
  flagstoneTransforms.forEach((f, idx) => {
    dummy.position.set(f.x, 0.072, f.z);
    dummy.rotation.set(0, f.rot, 0);
    dummy.scale.set(f.sx, 1, f.sz);
    dummy.updateMatrix();
    flagstoneInst.setMatrixAt(idx, dummy.matrix);
    colorObj.setHex(f.color);
    flagstoneInst.setColorAt(idx, colorObj);
  });
  flagstoneInst.instanceMatrix.needsUpdate = true;
  if (flagstoneInst.instanceColor) flagstoneInst.instanceColor.needsUpdate = true;
  flagstoneInst.computeBoundingSphere();
  group.add(flagstoneInst);

  // 6. Stone paths of width 4 linking the 30x30 plaza to the 80x80 terrain edges
  const pathLength = terrainHalf - plazaHalf; // 25 units each arm
  const pathGeoZ = new THREE.BoxGeometry(pathWidth, 0.08, pathLength);
  const pathGeoX = new THREE.BoxGeometry(pathLength, 0.08, pathWidth);
  const pathCurbZ = new THREE.BoxGeometry(0.28, 0.11, pathLength);
  const pathCurbX = new THREE.BoxGeometry(pathLength, 0.11, 0.28);
  disposables.push(pathGeoZ, pathGeoX, pathCurbZ, pathCurbX);

  const pathCenterDist = plazaHalf + pathLength * 0.5;
  for (const sign of [-1, 1]) {
    // North & South arms
    const armNS = new THREE.Mesh(pathGeoZ, materials.pathCobbleNS);
    armNS.position.set(0, 0.02, sign * pathCenterDist);
    armNS.receiveShadow = true;
    group.add(armNS);

    for (const edge of [-1, 1]) {
      const curb = new THREE.Mesh(pathCurbZ, materials.stoneBeige);
      curb.position.set(edge * (pathHalfWidth + 0.12), 0.045, sign * pathCenterDist);
      curb.receiveShadow = true;
      curb.castShadow = true;
      group.add(curb);
    }

    // East & West arms
    const armEW = new THREE.Mesh(pathGeoX, materials.pathCobbleEW);
    armEW.position.set(sign * pathCenterDist, 0.02, 0);
    armEW.receiveShadow = true;
    group.add(armEW);

    for (const edge of [-1, 1]) {
      const curb = new THREE.Mesh(pathCurbX, materials.stoneBeige);
      curb.position.set(sign * pathCenterDist, 0.045, edge * (pathHalfWidth + 0.12));
      curb.receiveShadow = true;
      curb.castShadow = true;
      group.add(curb);
    }
  }

  // 7. Gentle stylized perimeter meadow boulders near the outer corners of the 80x80 plot
  const rockGeo = new THREE.DodecahedronGeometry(0.85, 1);
  disposables.push(rockGeo);
  const rockSpots: Array<[number, number, number, number]> = [
    [-36.5, -35.5, 1.35, 0.72],
    [-35.0, -36.8, 0.85, 0.58],
    [36.0, -35.0, 1.25, 0.68],
    [37.2, -33.6, 0.8, 0.52],
    [36.2, 35.4, 1.3, 0.7],
    [-36.4, 35.2, 1.15, 0.64],
    [-37.4, 33.5, 0.75, 0.5],
    [35.2, 36.8, 0.78, 0.54],
  ];
  for (let i = 0; i < rockSpots.length; i++) {
    const [rx, rz, sx, sy] = rockSpots[i];
    const rock = new THREE.Mesh(rockGeo, i % 2 === 0 ? materials.stoneDark : materials.stoneBeige);
    rock.position.set(rx, sy * 0.42, rz);
    rock.scale.set(sx, sy, sx * 0.88);
    rock.rotation.set(0.15 * i, i * 1.1, 0.08 * i);
    rock.castShadow = true;
    rock.receiveShadow = true;
    group.add(rock);
  }

  return { group, disposables };
}
