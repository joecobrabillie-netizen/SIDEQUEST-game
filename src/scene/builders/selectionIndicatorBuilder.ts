import * as THREE from 'three';
import { PALETTE } from '../palette';

export interface SelectionHighlightController {
  group: THREE.Group;
  showAt: (x: number, z: number, radius: number, kind: 'district' | 'element') => void;
  hide: () => void;
  update: (elapsed: number) => void;
  dispose: () => void;
}

/**
 * Lightweight golden ground ring & soft aura marking the active district or selected element
 * with zero mesh duplication and minimal GPU overhead.
 */
export function buildSelectionHighlight(): SelectionHighlightController {
  const group = new THREE.Group();
  group.name = 'ExplorationSelectionHighlight';
  group.visible = false;

  const outerGeo = new THREE.RingGeometry(0.92, 1.0, 56);
  outerGeo.rotateX(-Math.PI / 2);
  const outerMat = new THREE.MeshBasicMaterial({
    color: PALETTE.lanternGold,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const outerRing = new THREE.Mesh(outerGeo, outerMat);
  outerRing.position.y = 0.22;
  group.add(outerRing);

  const innerGeo = new THREE.CircleGeometry(0.92, 48);
  innerGeo.rotateX(-Math.PI / 2);
  const innerMat = new THREE.MeshBasicMaterial({
    color: PALETTE.cream,
    transparent: true,
    opacity: 0.14,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const innerDisc = new THREE.Mesh(innerGeo, innerMat);
  innerDisc.position.y = 0.18;
  group.add(innerDisc);

  let baseRadius = 10;
  let activeKind: 'district' | 'element' = 'district';
  let shownAtSeconds = 0;
  let lastElapsed = 0;

  return {
    group,
    showAt: (x: number, z: number, radius: number, kind: 'district' | 'element') => {
      baseRadius = Math.max(2.5, radius);
      activeKind = kind;
      shownAtSeconds = lastElapsed;
      group.position.set(x, 0, z);
      group.scale.setScalar(baseRadius);
      group.visible = true;
      outerMat.opacity = kind === 'element' ? 0.9 : 0.78;
      innerMat.opacity = kind === 'element' ? 0.16 : 0.11;
    },
    hide: () => {
      group.visible = false;
    },
    update: (elapsed: number) => {
      lastElapsed = elapsed;
      if (!group.visible) return;
      const age = Math.max(0, elapsed - shownAtSeconds);
      const pulse = 1 + Math.sin(elapsed * 2.6) * 0.025;
      group.scale.setScalar(baseRadius * pulse);

      if (activeKind === 'district') {
        // Temporary soft highlight on district selection that gently settles to a subtle framing ring
        const settle = Math.max(0.28, 0.82 * Math.exp(-age * 0.55));
        outerMat.opacity = settle;
        innerMat.opacity = settle * 0.14;
      } else {
        outerMat.opacity = 0.78 + Math.sin(elapsed * 2.6) * 0.12;
        innerMat.opacity = 0.14 + Math.sin(elapsed * 2.6) * 0.03;
      }
    },
    dispose: () => {
      outerGeo.dispose();
      outerMat.dispose();
      innerGeo.dispose();
      innerMat.dispose();
    },
  };
}
