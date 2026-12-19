import * as THREE from 'three';
import { PALETTE } from './palette';
import type { RoofTone } from './layout';
import type { TextureBundle } from './textures';

export interface MaterialLibrary {
  meadow: THREE.MeshStandardMaterial;
  meadowSkirt: THREE.MeshStandardMaterial;
  plazaCobble: THREE.MeshStandardMaterial;
  pathCobbleNS: THREE.MeshStandardMaterial;
  pathCobbleEW: THREE.MeshStandardMaterial;
  stoneTrim: THREE.MeshStandardMaterial;
  stoneBeige: THREE.MeshStandardMaterial;
  stoneDark: THREE.MeshStandardMaterial;
  facadeStone: THREE.MeshStandardMaterial;
  woodTimber: THREE.MeshStandardMaterial;
  woodDark: THREE.MeshStandardMaterial;
  woodWarm: THREE.MeshStandardMaterial;
  roofByTone: Record<RoofTone, THREE.MeshStandardMaterial>;
  awningLavender: THREE.MeshStandardMaterial;
  awningRose: THREE.MeshStandardMaterial;
  water: THREE.MeshPhysicalMaterial;
  waterFoam: THREE.MeshStandardMaterial;
  lanternGold: THREE.MeshStandardMaterial;
  lanternGlow: THREE.MeshStandardMaterial;
  ironDark: THREE.MeshStandardMaterial;
  windowWarm: THREE.MeshStandardMaterial;
  windowGlass: THREE.MeshStandardMaterial;
  foliagePrimary: THREE.MeshStandardMaterial;
  foliageLight: THREE.MeshStandardMaterial;
  foliageDeep: THREE.MeshStandardMaterial;
  grassBlade: THREE.MeshStandardMaterial;
  terracotta: THREE.MeshStandardMaterial;
  flowerRose: THREE.MeshStandardMaterial;
  flowerCream: THREE.MeshStandardMaterial;
  creamCloth: THREE.MeshStandardMaterial;
  potionBlue: THREE.MeshStandardMaterial;
  potionLavender: THREE.MeshStandardMaterial;
  breadCrust: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export function createMaterialLibrary(textures: TextureBundle): MaterialLibrary {
  const meadow = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.meadowMap,
    roughness: 0.94,
    metalness: 0.0,
  });

  const meadowSkirt = new THREE.MeshStandardMaterial({
    color: PALETTE.grass,
    roughness: 0.96,
    metalness: 0.0,
  });

  const plazaCobble = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.plazaCobbleMap,
    bumpMap: textures.plazaCobbleBump,
    bumpScale: 0.08,
    roughness: 0.88,
    metalness: 0.02,
  });

  const pathCobbleNS = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.pathCobbleNSMap,
    bumpMap: textures.pathCobbleNSBump,
    bumpScale: 0.08,
    roughness: 0.88,
    metalness: 0.02,
  });

  const pathCobbleEW = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.pathCobbleEWMap,
    bumpMap: textures.pathCobbleEWBump,
    bumpScale: 0.08,
    roughness: 0.88,
    metalness: 0.02,
  });

  const stoneTrim = new THREE.MeshStandardMaterial({
    color: PALETTE.stoneLight,
    roughness: 0.84,
    metalness: 0.02,
  });

  const stoneBeige = new THREE.MeshStandardMaterial({
    color: PALETTE.stoneBeige,
    roughness: 0.86,
    metalness: 0.02,
  });

  const stoneDark = new THREE.MeshStandardMaterial({
    color: PALETTE.stoneDark,
    roughness: 0.9,
    metalness: 0.02,
  });

  const facadeStone = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.facadeStoneMap,
    bumpMap: textures.facadeStoneBump,
    bumpScale: 0.05,
    roughness: 0.88,
    metalness: 0.0,
  });

  const woodTimber = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.woodMap,
    bumpMap: textures.woodBump,
    bumpScale: 0.04,
    roughness: 0.72,
    metalness: 0.04,
  });

  const woodDark = new THREE.MeshStandardMaterial({
    color: PALETTE.woodDark,
    roughness: 0.76,
    metalness: 0.04,
  });

  const woodWarm = new THREE.MeshStandardMaterial({
    color: PALETTE.woodWarm,
    roughness: 0.7,
    metalness: 0.04,
  });

  const roofByTone: Record<RoofTone, THREE.MeshStandardMaterial> = {
    lavender: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.roofLavenderMap,
      bumpMap: textures.roofShingleBump,
      bumpScale: 0.07,
      roughness: 0.76,
      metalness: 0.04,
    }),
    rose: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.roofRoseMap,
      bumpMap: textures.roofShingleBump,
      bumpScale: 0.07,
      roughness: 0.76,
      metalness: 0.04,
    }),
    brown: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.roofBrownMap,
      bumpMap: textures.roofShingleBump,
      bumpScale: 0.07,
      roughness: 0.78,
      metalness: 0.04,
    }),
  };

  const awningLavender = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.awningLavenderMap,
    roughness: 0.88,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  const awningRose = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.awningRoseMap,
    roughness: 0.88,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  const water = new THREE.MeshPhysicalMaterial({
    color: PALETTE.water,
    roughness: 0.14,
    metalness: 0.05,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
    transparent: true,
    opacity: 0.86,
  });

  const waterFoam = new THREE.MeshStandardMaterial({
    color: PALETTE.waterFoam,
    roughness: 0.4,
    metalness: 0.0,
    transparent: true,
    opacity: 0.78,
  });

  const lanternGold = new THREE.MeshStandardMaterial({
    color: PALETTE.lanternGold,
    roughness: 0.28,
    metalness: 0.78,
  });

  const lanternGlow = new THREE.MeshStandardMaterial({
    color: PALETTE.cream,
    emissive: new THREE.Color(PALETTE.lanternGold),
    emissiveIntensity: 1.15,
    roughness: 0.22,
    metalness: 0.0,
  });

  const ironDark = new THREE.MeshStandardMaterial({
    color: PALETTE.ironDark,
    roughness: 0.46,
    metalness: 0.65,
  });

  const windowWarm = new THREE.MeshStandardMaterial({
    color: PALETTE.windowWarm,
    emissive: new THREE.Color(PALETTE.cream),
    emissiveIntensity: 0.32,
    roughness: 0.2,
    metalness: 0.1,
  });

  const windowGlass = new THREE.MeshStandardMaterial({
    color: PALETTE.windowGlass,
    roughness: 0.18,
    metalness: 0.25,
  });

  const foliagePrimary = new THREE.MeshStandardMaterial({
    color: PALETTE.grass,
    roughness: 0.86,
    metalness: 0.0,
  });

  const foliageLight = new THREE.MeshStandardMaterial({
    color: PALETTE.grassLight,
    roughness: 0.84,
    metalness: 0.0,
  });

  const foliageDeep = new THREE.MeshStandardMaterial({
    color: PALETTE.grassDeep,
    roughness: 0.9,
    metalness: 0.0,
  });

  const grassBlade = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  const terracotta = new THREE.MeshStandardMaterial({
    color: PALETTE.terracotta,
    roughness: 0.82,
    metalness: 0.02,
  });

  const flowerRose = new THREE.MeshStandardMaterial({
    color: PALETTE.flowerRose,
    roughness: 0.68,
    metalness: 0.0,
  });

  const flowerCream = new THREE.MeshStandardMaterial({
    color: PALETTE.flowerCream,
    roughness: 0.68,
    metalness: 0.0,
  });

  const creamCloth = new THREE.MeshStandardMaterial({
    color: PALETTE.cream,
    roughness: 0.88,
    metalness: 0.0,
  });

  const potionBlue = new THREE.MeshStandardMaterial({
    color: PALETTE.water,
    roughness: 0.2,
    metalness: 0.15,
  });

  const potionLavender = new THREE.MeshStandardMaterial({
    color: PALETTE.roofLavender,
    roughness: 0.2,
    metalness: 0.15,
  });

  const breadCrust = new THREE.MeshStandardMaterial({
    color: 0xc99250,
    roughness: 0.82,
    metalness: 0.0,
  });

  const contactShadow = new THREE.MeshBasicMaterial({
    map: textures.contactShadowMap,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const allMaterials: THREE.Material[] = [
    meadow,
    meadowSkirt,
    plazaCobble,
    pathCobbleNS,
    pathCobbleEW,
    stoneTrim,
    stoneBeige,
    stoneDark,
    facadeStone,
    woodTimber,
    woodDark,
    woodWarm,
    roofByTone.lavender,
    roofByTone.rose,
    roofByTone.brown,
    awningLavender,
    awningRose,
    water,
    waterFoam,
    lanternGold,
    lanternGlow,
    ironDark,
    windowWarm,
    windowGlass,
    foliagePrimary,
    foliageLight,
    foliageDeep,
    grassBlade,
    terracotta,
    flowerRose,
    flowerCream,
    creamCloth,
    potionBlue,
    potionLavender,
    breadCrust,
    contactShadow,
  ];

  return {
    meadow,
    meadowSkirt,
    plazaCobble,
    pathCobbleNS,
    pathCobbleEW,
    stoneTrim,
    stoneBeige,
    stoneDark,
    facadeStone,
    woodTimber,
    woodDark,
    woodWarm,
    roofByTone,
    awningLavender,
    awningRose,
    water,
    waterFoam,
    lanternGold,
    lanternGlow,
    ironDark,
    windowWarm,
    windowGlass,
    foliagePrimary,
    foliageLight,
    foliageDeep,
    grassBlade,
    terracotta,
    flowerRose,
    flowerCream,
    creamCloth,
    potionBlue,
    potionLavender,
    breadCrust,
    contactShadow,
    dispose: () => {
      for (const m of allMaterials) m.dispose();
    },
  };
}
