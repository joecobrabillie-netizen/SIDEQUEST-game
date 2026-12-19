import * as THREE from 'three';
import { WORLD_CONFIG } from '../layout';
import type { MaterialLibrary } from '../materials';

export interface FountainBuildResult {
  group: THREE.Group;
  disposables: THREE.BufferGeometry[];
  update: (elapsed: number) => void;
}

/**
 * Builds the hero circular fountain of exactly 6 units diameter (radius 3.0)
 * in light stone (#D9C8A8) and shimmering turquoise water (#6FB7C9).
 */
export function buildFountain(materials: MaterialLibrary): FountainBuildResult {
  const group = new THREE.Group();
  group.name = 'CentralFountain';
  group.position.set(0, 0.07, 0);
  const disposables: THREE.BufferGeometry[] = [];

  const R = WORLD_CONFIG.fountainRadius; // 3.0 -> 6 units diameter

  // 1. Sculpted stepped outer basin via LatheGeometry (bottom-center pivot at y = 0)
  const basinProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(R, 0.0), // 3.0 outer plinth base -> 6.0 diameter
    new THREE.Vector2(R, 0.2),
    new THREE.Vector2(R - 0.22, 0.24),
    new THREE.Vector2(R - 0.26, 0.84),
    new THREE.Vector2(R - 0.14, 0.94), // Molded overhanging lip
    new THREE.Vector2(R - 0.14, 1.04),
    new THREE.Vector2(R - 0.5, 1.04),
    new THREE.Vector2(R - 0.54, 0.92),
    new THREE.Vector2(R - 0.56, 0.34), // Inner basin floor
    new THREE.Vector2(0.0, 0.34),
  ];
  const basinGeo = new THREE.LatheGeometry(basinProfile, 32);
  disposables.push(basinGeo);
  const basinMesh = new THREE.Mesh(basinGeo, materials.stoneTrim);
  basinMesh.castShadow = true;
  basinMesh.receiveShadow = true;
  group.add(basinMesh);

  // 2. 8 carved stone pilasters / buttresses around the outer basin wall
  const pilasterGeo = new THREE.BoxGeometry(0.32, 0.72, 0.28);
  disposables.push(pilasterGeo);
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const pilaster = new THREE.Mesh(pilasterGeo, materials.stoneBeige);
    pilaster.position.set(Math.cos(angle) * (R - 0.2), 0.58, Math.sin(angle) * (R - 0.2));
    pilaster.rotation.y = -angle;
    pilaster.castShadow = true;
    pilaster.receiveShadow = true;
    group.add(pilaster);
  }

  // 3. Central carved pedestal + upper scalloped bowl + spire finial via LatheGeometry
  const spireProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.34),
    new THREE.Vector2(0.95, 0.34),
    new THREE.Vector2(0.88, 0.58),
    new THREE.Vector2(0.62, 0.74),
    new THREE.Vector2(0.46, 1.38),
    new THREE.Vector2(0.62, 1.64),
    new THREE.Vector2(1.22, 1.88), // Upper bowl outer curve
    new THREE.Vector2(1.28, 2.02),
    new THREE.Vector2(1.12, 2.04),
    new THREE.Vector2(0.96, 1.84),
    new THREE.Vector2(0.38, 1.84),
    new THREE.Vector2(0.32, 2.48),
    new THREE.Vector2(0.42, 2.66),
    new THREE.Vector2(0.22, 2.94),
    new THREE.Vector2(0.14, 3.16),
    new THREE.Vector2(0.0, 3.3),
  ];
  const spireGeo = new THREE.LatheGeometry(spireProfile, 24);
  disposables.push(spireGeo);
  const spireMesh = new THREE.Mesh(spireGeo, materials.stoneTrim);
  spireMesh.castShadow = true;
  spireMesh.receiveShadow = true;
  group.add(spireMesh);

  // Gilded bronze decorative collar around central finial
  const collarGeo = new THREE.TorusGeometry(0.34, 0.05, 10, 20);
  collarGeo.rotateX(Math.PI / 2);
  disposables.push(collarGeo);
  const collar = new THREE.Mesh(collarGeo, materials.lanternGold);
  collar.position.y = 2.58;
  group.add(collar);

  // 4. Main lower water pool (#6FB7C9)
  const mainWaterGeo = new THREE.CircleGeometry(R - 0.53, 32);
  mainWaterGeo.rotateX(-Math.PI / 2);
  disposables.push(mainWaterGeo);
  const mainWater = new THREE.Mesh(mainWaterGeo, materials.water);
  mainWater.position.y = 0.84;
  mainWater.receiveShadow = true;
  group.add(mainWater);

  // Upper bowl water surface
  const upperWaterGeo = new THREE.CircleGeometry(1.06, 24);
  upperWaterGeo.rotateX(-Math.PI / 2);
  disposables.push(upperWaterGeo);
  const upperWater = new THREE.Mesh(upperWaterGeo, materials.water);
  upperWater.position.y = 1.94;
  group.add(upperWater);

  // 5. Animated concentric foam / ripple rings in the main basin
  const rippleGeo = new THREE.RingGeometry(0.75, 0.86, 28);
  rippleGeo.rotateX(-Math.PI / 2);
  disposables.push(rippleGeo);

  const ripples: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const rMesh = new THREE.Mesh(rippleGeo, materials.waterFoam);
    rMesh.position.y = 0.865;
    group.add(rMesh);
    ripples.push(rMesh);
  }

  // 6. Graceful arcing water streams (TubeGeometry) from finial -> upper bowl -> main basin
  const jetGroup = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);

    // Top arc into upper bowl
    const topCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cos * 0.24, 2.72, sin * 0.24),
      new THREE.Vector3(cos * 0.56, 2.84, sin * 0.56),
      new THREE.Vector3(cos * 0.84, 2.38, sin * 0.84),
      new THREE.Vector3(cos * 0.94, 1.92, sin * 0.94),
    ]);
    const topJetGeo = new THREE.TubeGeometry(topCurve, 12, 0.045, 6, false);
    disposables.push(topJetGeo);
    jetGroup.add(new THREE.Mesh(topJetGeo, materials.waterFoam));
  }

  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);

    // Lower spillover arcs from upper bowl into main pool
    const lowCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cos * 1.16, 1.93, sin * 1.16),
      new THREE.Vector3(cos * 1.52, 1.78, sin * 1.52),
      new THREE.Vector3(cos * 1.78, 1.32, sin * 1.78),
      new THREE.Vector3(cos * 1.88, 0.84, sin * 1.88),
    ]);
    const lowJetGeo = new THREE.TubeGeometry(lowCurve, 12, 0.055, 6, false);
    disposables.push(lowJetGeo);
    jetGroup.add(new THREE.Mesh(lowJetGeo, materials.water));
  }
  group.add(jetGroup);

  // 7. Gentle animated water droplets splashing at the landing spots (InstancedMesh)
  const dropGeo = new THREE.SphereGeometry(0.06, 6, 6);
  disposables.push(dropGeo);
  const dropCount = 18;
  const dropInst = new THREE.InstancedMesh(dropGeo, materials.waterFoam, dropCount);
  dropInst.frustumCulled = false;
  group.add(dropInst);

  const dummy = new THREE.Object3D();

  const update = (elapsed: number) => {
    // Gentle vertical breathing of main water surface
    mainWater.position.y = 0.84 + Math.sin(elapsed * 2.1) * 0.012;
    upperWater.position.y = 1.94 + Math.sin(elapsed * 2.6 + 1.0) * 0.008;

    // Expanding concentric ripples
    for (let i = 0; i < ripples.length; i++) {
      const phase = (elapsed * 0.45 + i / ripples.length) % 1;
      const scale = 0.85 + phase * 1.85;
      ripples[i].scale.set(scale, 1, scale);
    }

    // Arcing droplets bouncing softly at water impact points
    for (let i = 0; i < dropCount; i++) {
      const spoutIdx = i % 6;
      const angle = (spoutIdx / 6) * Math.PI * 2 + ((i - spoutIdx) * 0.04);
      const t = (elapsed * 1.8 + i * 0.29) % 1;
      const radius = 1.75 + t * 0.34;
      const y = 0.86 + Math.sin(t * Math.PI) * 0.32;
      dummy.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      const s = Math.sin(t * Math.PI) * 1.15;
      dummy.scale.setScalar(Math.max(0.01, s));
      dummy.updateMatrix();
      dropInst.setMatrixAt(i, dummy.matrix);
    }
    dropInst.instanceMatrix.needsUpdate = true;
  };

  // Initialize first frame
  update(0);

  return { group, disposables, update };
}
