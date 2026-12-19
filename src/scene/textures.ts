import * as THREE from 'three';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not acquire 2D canvas context for procedural texture');
  }
  return [canvas, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  options: {
    srgb: boolean;
    repeatX?: number;
    repeatY?: number;
    anisotropy?: number;
    clamp?: boolean;
  },
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = options.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = options.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = options.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  if (options.repeatX !== undefined && options.repeatY !== undefined) {
    tex.repeat.set(options.repeatX, options.repeatY);
  }
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  if (options.anisotropy) {
    tex.anisotropy = options.anisotropy;
  }
  tex.needsUpdate = true;
  return tex;
}

export interface TextureBundle {
  plazaCobbleMap: THREE.CanvasTexture;
  plazaCobbleBump: THREE.CanvasTexture;
  pathCobbleNSMap: THREE.CanvasTexture;
  pathCobbleNSBump: THREE.CanvasTexture;
  pathCobbleEWMap: THREE.CanvasTexture;
  pathCobbleEWBump: THREE.CanvasTexture;
  meadowMap: THREE.CanvasTexture;
  facadeStoneMap: THREE.CanvasTexture;
  facadeStoneBump: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  roofLavenderMap: THREE.CanvasTexture;
  roofRoseMap: THREE.CanvasTexture;
  roofBrownMap: THREE.CanvasTexture;
  roofShingleBump: THREE.CanvasTexture;
  awningLavenderMap: THREE.CanvasTexture;
  awningRoseMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Generates seamless tileable interlocking Voronoi irregular flagstones
 * in light stone (#D9C8A8) and warm beige (#D8C49A) with crisp narrow mortar joints
 * and painterly soft bevel shading.
 */
function createVoronoiFlagstoneCanvases(): {
  colorCanvas: HTMLCanvasElement;
  bumpCanvas: HTMLCanvasElement;
} {
  const size = 256;
  const [cCanvas, cCtx] = makeCanvas(size);
  const [bCanvas, bCtx] = makeCanvas(size);

  const cImg = cCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);

  const grid = 6;
  const cellSize = size / grid;
  const rand = mulberry32(4219);

  // Palette centered strictly on #D9C8A8 (217,200,168) and #D8C49A (216,196,154)
  const paletteRgb: Array<[number, number, number]> = [
    [217, 200, 168], // #D9C8A8
    [216, 196, 154], // #D8C49A
    [223, 207, 176], // warm light stone highlight
    [209, 191, 156], // soft beige variant
    [221, 202, 165], // sunlit limestone
    [212, 194, 158], // weathered stone
  ];
  const mortarRgb: [number, number, number] = [166, 149, 120];

  // Generate jittered Voronoi seed points per grid cell
  const seeds: Array<{ x: number; y: number; rgb: [number, number, number]; shade: number }> = [];
  for (let gy = 0; gy < grid; gy++) {
    for (let gx = 0; gx < grid; gx++) {
      const sx = (gx + 0.16 + rand() * 0.68) * cellSize;
      const sy = (gy + 0.16 + rand() * 0.68) * cellSize;
      const rgb = paletteRgb[Math.floor(rand() * paletteRgb.length)];
      const shade = 0.96 + rand() * 0.08;
      seeds.push({ x: sx, y: sy, rgb, shade });
    }
  }

  for (let py = 0; py < size; py++) {
    const gy0 = Math.floor(py / cellSize);
    for (let px = 0; px < size; px++) {
      const gx0 = Math.floor(px / cellSize);

      let d1 = 1e9;
      let d2 = 1e9;
      let bestSeed = seeds[0];
      let bestDx = 0;
      let bestDy = 0;

      // Search 3x3 toroidal neighborhood for seamless wrapping
      for (let oy = -1; oy <= 1; oy++) {
        const ngy = (gy0 + oy + grid) % grid;
        for (let ox = -1; ox <= 1; ox++) {
          const ngx = (gx0 + ox + grid) % grid;
          const s = seeds[ngy * grid + ngx];
          let dx = px - s.x;
          let dy = py - s.y;
          if (dx > size * 0.5) dx -= size;
          if (dx < -size * 0.5) dx += size;
          if (dy > size * 0.5) dy -= size;
          if (dy < -size * 0.5) dy += size;
          const dist = Math.hypot(dx, dy);
          if (dist < d1) {
            d2 = d1;
            d1 = dist;
            bestSeed = s;
            bestDx = dx;
            bestDy = dy;
          } else if (dist < d2) {
            d2 = dist;
          }
        }
      }

      // Distance from Voronoi boundary edge
      const edgeDist = (d2 - d1) * 0.5;
      const mortarWidth = 1.65;
      const bevelWidth = 4.2;

      const idx = (py * size + px) * 4;
      let r: number;
      let g: number;
      let b: number;
      let bumpVal: number;

      if (edgeDist < mortarWidth) {
        r = mortarRgb[0];
        g = mortarRgb[1];
        b = mortarRgb[2];
        bumpVal = 72;
      } else {
        // Subtle painterly directional bevel & surface warmth
        const t = Math.min(1, (edgeDist - mortarWidth) / bevelWidth);
        const smoothT = t * t * (3 - 2 * t);
        const dirHighlight = ((-bestDx - bestDy) / (cellSize * 0.85)) * 7.5;
        const grain =
          (Math.sin(px * 0.45 + bestSeed.x) * Math.cos(py * 0.45 + bestSeed.y)) * 3.2;

        const baseR = bestSeed.rgb[0] * bestSeed.shade + dirHighlight + grain;
        const baseG = bestSeed.rgb[1] * bestSeed.shade + dirHighlight + grain;
        const baseB = bestSeed.rgb[2] * bestSeed.shade + dirHighlight * 0.8 + grain;

        // Blend smoothly at chamfer edge
        r = mortarRgb[0] * (1 - smoothT) + baseR * smoothT;
        g = mortarRgb[1] * (1 - smoothT) + baseG * smoothT;
        b = mortarRgb[2] * (1 - smoothT) + baseB * smoothT;
        bumpVal = 95 + smoothT * 140 + grain * 1.4;
      }

      cImg.data[idx] = Math.max(0, Math.min(255, r));
      cImg.data[idx + 1] = Math.max(0, Math.min(255, g));
      cImg.data[idx + 2] = Math.max(0, Math.min(255, b));
      cImg.data[idx + 3] = 255;

      const bv = Math.max(0, Math.min(255, bumpVal));
      bImg.data[idx] = bv;
      bImg.data[idx + 1] = bv;
      bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  return { colorCanvas: cCanvas, bumpCanvas: bCanvas };
}

function createMeadowTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size);
  const rand = mulberry32(9021);

  ctx.fillStyle = '#6FA85B';
  ctx.fillRect(0, 0, size, size);

  const blotches = ['#7AB365', '#659C51', '#75AE60', '#84BC6E', '#5E934C'];
  for (let i = 0; i < 160; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 10 + rand() * 28;
    const color = blotches[Math.floor(rand() * blotches.length)];
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        if (x + ox < -rad || x + ox > size + rad || y + oy < -rad || y + oy > size + rad) continue;
        const grad = ctx.createRadialGradient(x + ox, y + oy, 1, x + ox, y + oy, rad);
        grad.addColorStop(0, color);
        grad.addColorStop(1, 'rgba(111,168,91,0)');
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x + ox, y + oy, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  ctx.globalAlpha = 0.24;
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.strokeStyle = rand() > 0.45 ? '#87BE71' : '#588E46';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 4, y - 5 - rand() * 5);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  return configureTexture(canvas, { srgb: true, repeatX: 10, repeatY: 10, anisotropy });
}

function createFacadeStonePair(anisotropy: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 256;
  const [cCanvas, cCtx] = makeCanvas(size);
  const [bCanvas, bCtx] = makeCanvas(size);
  const rand = mulberry32(1337);

  cCtx.fillStyle = '#D9C8A8';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#B8B8B8';
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 90; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 14 + rand() * 34;
    cCtx.fillStyle = rand() > 0.5 ? 'rgba(232,218,191,0.22)' : 'rgba(196,177,145,0.2)';
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();
  }

  const rows = 8;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    const cols = 4;
    const colW = size / cols;
    const offset = r % 2 === 0 ? 0 : colW * 0.5;

    cCtx.strokeStyle = 'rgba(145, 126, 98, 0.25)';
    cCtx.lineWidth = 1.5;
    cCtx.beginPath();
    cCtx.moveTo(0, y);
    cCtx.lineTo(size, y);
    cCtx.stroke();

    bCtx.strokeStyle = 'rgb(115, 115, 115)';
    bCtx.lineWidth = 2;
    bCtx.beginPath();
    bCtx.moveTo(0, y);
    bCtx.lineTo(size, y);
    bCtx.stroke();

    for (let c = 0; c < cols; c++) {
      const x = (c * colW + offset) % size;
      if (rand() > 0.25) {
        cCtx.fillStyle = rand() > 0.5 ? 'rgba(222,204,170,0.28)' : 'rgba(198,180,148,0.22)';
        cCtx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);
      }
      cCtx.beginPath();
      cCtx.moveTo(x, y);
      cCtx.lineTo(x, y + rowH);
      cCtx.stroke();

      bCtx.beginPath();
      bCtx.moveTo(x, y);
      bCtx.lineTo(x, y + rowH);
      bCtx.stroke();
    }
  }

  return {
    map: configureTexture(cCanvas, { srgb: true, repeatX: 2, repeatY: 2, anisotropy }),
    bump: configureTexture(bCanvas, { srgb: false, repeatX: 2, repeatY: 2, anisotropy }),
  };
}

function createWoodPair(anisotropy: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 256;
  const [cCanvas, cCtx] = makeCanvas(size);
  const [bCanvas, bCtx] = makeCanvas(size);
  const rand = mulberry32(5150);

  cCtx.fillStyle = '#7A5236';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#909090';
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 120; i++) {
    const y = rand() * size;
    const h = 1 + rand() * 3.5;
    cCtx.fillStyle = rand() > 0.5 ? 'rgba(143,100,68,0.32)' : 'rgba(84,53,32,0.32)';
    cCtx.fillRect(0, y, size, h);

    const tone = rand() > 0.5 ? 165 : 115;
    bCtx.fillStyle = `rgba(${tone},${tone},${tone},0.35)`;
    bCtx.fillRect(0, y, size, h);
  }

  return {
    map: configureTexture(cCanvas, { srgb: true, repeatX: 1, repeatY: 1, anisotropy }),
    bump: configureTexture(bCanvas, { srgb: false, repeatX: 1, repeatY: 1, anisotropy }),
  };
}

function createShingleTexture(
  baseHex: string,
  lightHex: string,
  darkHex: string,
  seed: number,
  anisotropy: number,
): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size);
  const rand = mulberry32(seed);

  ctx.fillStyle = darkHex;
  ctx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 8;
  const tileW = size / cols;
  const tileH = size / rows;

  for (let r = 0; r < rows; r++) {
    const shift = r % 2 === 0 ? 0 : tileW * 0.5;
    for (let c = -1; c <= cols; c++) {
      const x = c * tileW + shift;
      const y = r * tileH;
      const pick = rand();
      ctx.fillStyle = pick < 0.25 ? lightHex : pick > 0.78 ? darkHex : baseHex;

      ctx.beginPath();
      ctx.moveTo(x + 1, y);
      ctx.lineTo(x + tileW - 1, y);
      ctx.lineTo(x + tileW - 1, y + tileH * 0.72);
      ctx.quadraticCurveTo(x + tileW * 0.5, y + tileH * 1.12, x + 1, y + tileH * 0.72);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(46, 34, 42, 0.22)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 250, 240, 0.14)';
      ctx.fillRect(x + 3, y + 2, tileW - 6, 3);
    }
  }

  return configureTexture(canvas, { srgb: true, repeatX: 2.6, repeatY: 1.8, anisotropy });
}

function createShingleBump(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size);
  ctx.fillStyle = '#404040';
  ctx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 8;
  const tileW = size / cols;
  const tileH = size / rows;

  for (let r = 0; r < rows; r++) {
    const shift = r % 2 === 0 ? 0 : tileW * 0.5;
    for (let c = -1; c <= cols; c++) {
      const x = c * tileW + shift;
      const y = r * tileH;
      const grad = ctx.createLinearGradient(x, y, x, y + tileH);
      grad.addColorStop(0, '#9a9a9a');
      grad.addColorStop(0.85, '#e8e8e8');
      grad.addColorStop(1, '#505050');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(x + 1.5, y);
      ctx.lineTo(x + tileW - 1.5, y);
      ctx.lineTo(x + tileW - 1.5, y + tileH * 0.72);
      ctx.quadraticCurveTo(x + tileW * 0.5, y + tileH * 1.12, x + 1.5, y + tileH * 0.72);
      ctx.closePath();
      ctx.fill();
    }
  }

  return configureTexture(canvas, { srgb: false, repeatX: 2.6, repeatY: 1.8, anisotropy });
}

function createStripedAwning(
  stripeHex: string,
  creamHex: string,
  anisotropy: number,
): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size);
  const stripes = 8;
  const stripeW = size / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? stripeHex : creamHex;
    ctx.fillRect(i * stripeW, 0, stripeW, size);
  }
  ctx.fillStyle = 'rgba(70, 52, 42, 0.08)';
  for (let y = 0; y < size; y += 8) {
    ctx.fillRect(0, y, size, 1.5);
  }
  return configureTexture(canvas, { srgb: true, repeatX: 1, repeatY: 1, anisotropy });
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const [canvas, ctx] = makeCanvas(size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(42, 54, 34, 0.48)');
  grad.addColorStop(0.55, 'rgba(42, 54, 34, 0.2)');
  grad.addColorStop(1, 'rgba(42, 54, 34, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return configureTexture(canvas, { srgb: true, clamp: true });
}

export function createTextureBundle(maxAnisotropy: number): TextureBundle {
  const aniso = Math.min(maxAnisotropy, 8);
  const flagstone = createVoronoiFlagstoneCanvases();

  const plazaCobbleMap = configureTexture(flagstone.colorCanvas, {
    srgb: true,
    repeatX: 6,
    repeatY: 6,
    anisotropy: aniso,
  });
  const plazaCobbleBump = configureTexture(flagstone.bumpCanvas, {
    srgb: false,
    repeatX: 6,
    repeatY: 6,
    anisotropy: aniso,
  });

  // North-South path (width 4 on X, length 25 on Z)
  const pathCobbleNSMap = configureTexture(flagstone.colorCanvas, {
    srgb: true,
    repeatX: 0.9,
    repeatY: 5.5,
    anisotropy: aniso,
  });
  const pathCobbleNSBump = configureTexture(flagstone.bumpCanvas, {
    srgb: false,
    repeatX: 0.9,
    repeatY: 5.5,
    anisotropy: aniso,
  });

  // East-West path (length 25 on X, width 4 on Z) — proportional UV repeat!
  const pathCobbleEWMap = configureTexture(flagstone.colorCanvas, {
    srgb: true,
    repeatX: 5.5,
    repeatY: 0.9,
    anisotropy: aniso,
  });
  const pathCobbleEWBump = configureTexture(flagstone.bumpCanvas, {
    srgb: false,
    repeatX: 5.5,
    repeatY: 0.9,
    anisotropy: aniso,
  });

  const meadowMap = createMeadowTexture(aniso);
  const facadeStone = createFacadeStonePair(aniso);
  const wood = createWoodPair(aniso);
  const roofLavenderMap = createShingleTexture('#B8A6D9', '#C8B9E5', '#9D8AC1', 701, aniso);
  const roofRoseMap = createShingleTexture('#E8A0B4', '#F1B5C6', '#CC8398', 702, aniso);
  const roofBrownMap = createShingleTexture('#7A5236', '#8E6243', '#613E27', 703, aniso);
  const roofShingleBump = createShingleBump(aniso);
  const awningLavenderMap = createStripedAwning('#B8A6D9', '#F2E4C9', aniso);
  const awningRoseMap = createStripedAwning('#E8A0B4', '#F2E4C9', aniso);
  const contactShadowMap = createContactShadowTexture();

  const allTextures = [
    plazaCobbleMap,
    plazaCobbleBump,
    pathCobbleNSMap,
    pathCobbleNSBump,
    pathCobbleEWMap,
    pathCobbleEWBump,
    meadowMap,
    facadeStone.map,
    facadeStone.bump,
    wood.map,
    wood.bump,
    roofLavenderMap,
    roofRoseMap,
    roofBrownMap,
    roofShingleBump,
    awningLavenderMap,
    awningRoseMap,
    contactShadowMap,
  ];

  return {
    plazaCobbleMap,
    plazaCobbleBump,
    pathCobbleNSMap,
    pathCobbleNSBump,
    pathCobbleEWMap,
    pathCobbleEWBump,
    meadowMap,
    facadeStoneMap: facadeStone.map,
    facadeStoneBump: facadeStone.bump,
    woodMap: wood.map,
    woodBump: wood.bump,
    roofLavenderMap,
    roofRoseMap,
    roofBrownMap,
    roofShingleBump,
    awningLavenderMap,
    awningRoseMap,
    contactShadowMap,
    dispose: () => {
      for (const t of allTextures) t.dispose();
    },
  };
}
