import * as THREE from 'three';
import { ARTISAN_SELECTION_CONFIG, type ArtisanSelectablePlace } from '../artisanPlaceSelection';

export interface ArtisanGoldenOutlineController {
  group: THREE.Group;
  showForPlace: (place: ArtisanSelectablePlace, mode: 'hover' | 'selected') => void;
  hide: () => void;
  update: (elapsed: number) => void;
  dispose: () => void;
}

const MAX_BARS = 18;

/**
 * Lightweight, zero-mesh-cloning 3D golden architectural contour (#D9A441)
 * built from a single shared BoxGeometry InstancedMesh (1 draw call!).
 *
 * Uses solid slender golden edge beams instead of WebGL 1px lines so the
 * golden outline stays bold, luminous, and clearly visible from human-height
 * perspective on both desktop and mobile screens.
 */
export function buildArtisanGoldenOutline(name = 'ArtisanGoldenOutline'): ArtisanGoldenOutlineController {
  const group = new THREE.Group();
  group.name = name;
  group.visible = false;

  const barGeo = new THREE.BoxGeometry(1, 1, 1);
  const barMat = new THREE.MeshBasicMaterial({
    color: ARTISAN_SELECTION_CONFIG.outlineHex, // #D9A441
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
  });

  const bars = new THREE.InstancedMesh(barGeo, barMat, MAX_BARS);
  bars.frustumCulled = false;
  bars.renderOrder = 4;
  group.add(bars);

  // Subtle warm golden perimeter band hugging the ground for instant footprint clarity
  const padGeo = new THREE.PlaneGeometry(1, 1);
  padGeo.rotateX(-Math.PI / 2);
  const padMat = new THREE.MeshBasicMaterial({
    color: ARTISAN_SELECTION_CONFIG.outlineHex, // #D9A441
    transparent: true,
    opacity: 0.14,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const basePad = new THREE.Mesh(padGeo, padMat);
  basePad.position.y = 0.08;
  basePad.renderOrder = 3;
  group.add(basePad);

  const dummy = new THREE.Object3D();
  const vStart = new THREE.Vector3();
  const vEnd = new THREE.Vector3();
  const vMid = new THREE.Vector3();
  const vDir = new THREE.Vector3();
  const upAxis = new THREE.Vector3(0, 1, 0);
  const quat = new THREE.Quaternion();

  let currentMode: 'hover' | 'selected' = 'selected';
  let activePlaceId: string | null = null;

  const setSegment = (
    idx: number,
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    thickness: number,
  ) => {
    vStart.set(ax, ay, az);
    vEnd.set(bx, by, bz);
    vMid.addVectors(vStart, vEnd).multiplyScalar(0.5);
    vDir.subVectors(vEnd, vStart);
    const len = vDir.length();
    if (len < 0.0001) {
      dummy.position.set(0, -100, 0);
      dummy.scale.set(0.001, 0.001, 0.001);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      bars.setMatrixAt(idx, dummy.matrix);
      return;
    }
    vDir.divideScalar(len);
    quat.setFromUnitVectors(upAxis, vDir);
    dummy.position.copy(vMid);
    dummy.quaternion.copy(quat);
    dummy.scale.set(thickness, len + thickness * 0.65, thickness);
    dummy.updateMatrix();
    bars.setMatrixAt(idx, dummy.matrix);
  };

  return {
    group,
    showForPlace: (place: ArtisanSelectablePlace, mode: 'hover' | 'selected') => {
      const needsRebuild = activePlaceId !== place.id || currentMode !== mode;
      activePlaceId = place.id;
      currentMode = mode;

      group.position.set(place.x, 0, place.z);
      group.rotation.y = place.rotationY;
      group.visible = true;

      if (!needsRebuild) return;

      const pad = place.kind === 'workshop' ? 0.42 : 0.28;
      const hw = place.width * 0.5 + pad;
      const hd = place.depth * 0.5 + pad;
      const yBase = 0.14;
      const yEave = place.wallHeight + 0.16;
      const t = mode === 'selected' ? 0.15 : 0.11;

      basePad.scale.set(hw * 2, 1, hd * 2);

      let idx = 0;
      // 4 ground perimeter golden edges
      setSegment(idx++, -hw, yBase, -hd, hw, yBase, -hd, t);
      setSegment(idx++, hw, yBase, -hd, hw, yBase, hd, t);
      setSegment(idx++, hw, yBase, hd, -hw, yBase, hd, t);
      setSegment(idx++, -hw, yBase, hd, -hw, yBase, -hd, t);

      // 4 vertical corner golden contours
      setSegment(idx++, -hw, yBase, -hd, -hw, yEave, -hd, t);
      setSegment(idx++, hw, yBase, -hd, hw, yEave, -hd, t);
      setSegment(idx++, hw, yBase, hd, hw, yEave, hd, t);
      setSegment(idx++, -hw, yBase, hd, -hw, yEave, hd, t);

      // 4 upper eave perimeter edges
      setSegment(idx++, -hw, yEave, -hd, hw, yEave, -hd, t);
      setSegment(idx++, hw, yEave, -hd, hw, yEave, hd, t);
      setSegment(idx++, hw, yEave, hd, -hw, yEave, hd, t);
      setSegment(idx++, -hw, yEave, hd, -hw, yEave, -hd, t);

      if (place.kind === 'workshop' && place.roofHeight > 0.1) {
        // Pitched gable roof golden ridge (along local Z) + 4 gable rakes matching all 4 workshop roofs!
        const yRidge = place.wallHeight + place.roofHeight + 0.24;
        const rHw = hw + 0.22;
        const rHd = hd + 0.22;
        // Ridge beam along Z
        setSegment(idx++, 0, yRidge, -rHd, 0, yRidge, rHd, t);
        // Back gable rakes (z = -rHd)
        setSegment(idx++, -rHw, yEave, -rHd, 0, yRidge, -rHd, t);
        setSegment(idx++, rHw, yEave, -rHd, 0, yRidge, -rHd, t);
        // Front gable rakes (z = +rHd, facing the Artisan Square)
        setSegment(idx++, -rHw, yEave, rHd, 0, yRidge, rHd, t);
        setSegment(idx++, rHw, yEave, rHd, 0, yRidge, rHd, t);
      }

      // Park unused instances cleanly out of sight
      while (idx < MAX_BARS) {
        setSegment(idx++, 0, -100, 0, 0, -100, 0, 0.001);
      }
      bars.count = MAX_BARS;
      bars.instanceMatrix.needsUpdate = true;

      barMat.opacity = mode === 'selected' ? 0.96 : 0.78;
      padMat.opacity = mode === 'selected' ? 0.16 : 0.09;
    },
    hide: () => {
      group.visible = false;
      activePlaceId = null;
    },
    update: (elapsed: number) => {
      if (!group.visible) return;
      if (currentMode === 'selected') {
        barMat.opacity = 0.88 + Math.sin(elapsed * 3.0) * 0.1;
        padMat.opacity = 0.13 + Math.sin(elapsed * 3.0) * 0.04;
      } else {
        barMat.opacity = 0.72 + Math.sin(elapsed * 3.4) * 0.08;
        padMat.opacity = 0.08 + Math.sin(elapsed * 3.4) * 0.025;
      }
    },
    dispose: () => {
      barGeo.dispose();
      barMat.dispose();
      padGeo.dispose();
      padMat.dispose();
    },
  };
}
