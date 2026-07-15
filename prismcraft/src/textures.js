import * as THREE from 'three';
import { makeNoise2D } from './noise.js';

// All textures are generated procedurally on <canvas> at runtime - real
// mineral-like rock grain, faceted gemstone shading and a matching bump
// (height) map for each, entirely in code. No external art assets.

const ATLAS_COLS = 4;
const ATLAS_ROWS = 2;
const CELL = 256;
const ATLAS_SIZE = CELL * ATLAS_COLS;

function mulberry32(seed) {
  let a = seed;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function hexToRgb(hex) {
  const c = new THREE.Color(hex);
  return [c.r * 255, c.g * 255, c.b * 255];
}

function setPixel(data, size, x, y, r, g, b, a) {
  const i = (y * size + x) * 4;
  data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = a;
}

// ---- Material generators -------------------------------------------------
// Each returns nothing - it writes directly into the shared colorData /
// bumpData buffers for one CELL x CELL region.

function genStone(colorData, bumpData, size, baseHex, seed) {
  const noise = makeNoise2D(seed);
  const [br, bg, bb] = hexToRgb(baseHex);
  const rnd = mulberry32(seed * 7919 + 1);
  const flecks = [];
  for (let i = 0; i < 40; i++) {
    flecks.push({ x: rnd() * size, y: rnd() * size, r: 1.5 + rnd() * 3, dark: rnd() > 0.5 });
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = noise.fbm2D(x * 0.018, y * 0.018, 4);
      const fine = noise.fbm2D(x * 0.09 + 40, y * 0.09, 3);
      const grain = noise.fbm2D(x * 0.4 + 90, y * 0.4, 2);
      const lightness = (n - 0.5) * 0.5 + (fine - 0.5) * 0.18 + (grain - 0.5) * 0.05;

      let r = clamp01(br / 255 + lightness) * 255;
      let g = clamp01(bg / 255 + lightness) * 255;
      let b = clamp01(bb / 255 + lightness) * 255;

      for (const f of flecks) {
        const d = Math.hypot(x - f.x, y - f.y);
        if (d < f.r) {
          const amt = (f.dark ? -0.35 : 0.4) * (1 - d / f.r);
          r = clamp01(r / 255 + amt) * 255;
          g = clamp01(g / 255 + amt) * 255;
          b = clamp01(b / 255 + amt) * 255;
        }
      }

      setPixel(colorData, size, x, y, r, g, b, 255);

      const height = clamp01(0.5 + (n - 0.5) * 0.7 + (fine - 0.5) * 0.5 + (grain - 0.5) * 0.3) * 255;
      setPixel(bumpData, size, x, y, height, height, height, 255);
    }
  }
}

function genMoss(colorData, bumpData, size, baseHex, seed) {
  const noise = makeNoise2D(seed);
  const [br, bg, bb] = hexToRgb(baseHex);
  const rnd = mulberry32(seed * 104729 + 3);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = noise.fbm2D(x * 0.03, y * 0.03, 4);
      const fine = noise.fbm2D(x * 0.15 + 20, y * 0.15, 3);
      const lightness = (n - 0.5) * 0.5 + (fine - 0.5) * 0.2;
      const r = clamp01(br / 255 + lightness - 0.05) * 255;
      const g = clamp01(bg / 255 + lightness) * 255;
      const b = clamp01(bb / 255 + lightness - 0.05) * 255;
      setPixel(colorData, size, x, y, r, g, b, 255);
      const height = clamp01(0.5 + (fine - 0.5) * 0.8) * 255;
      setPixel(bumpData, size, x, y, height, height, height, 255);
    }
  }

  // Fibrous vine strokes drawn as a vector overlay for definition.
  const colorCanvas = new OffscreenCanvasLike(size);
  const ctx = colorCanvas.ctx;
  ctx.putImageData(new ImageData(colorData, size, size), 0, 0);
  for (let i = 0; i < 22; i++) {
    ctx.strokeStyle = rnd() > 0.5 ? shade(baseHex, -0.3) : shade(baseHex, 0.35);
    ctx.globalAlpha = 0.35 + rnd() * 0.3;
    ctx.lineWidth = 1.5 + rnd() * 2;
    let x = rnd() * size, y = rnd() * size;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 4; s++) {
      x += (rnd() - 0.5) * 60;
      y += (rnd() - 0.5) * 60;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  colorData.set(ctx.getImageData(0, 0, size, size).data);
}

function genCrystal(colorData, bumpData, size, baseHex, seed, facetCount) {
  const rnd = mulberry32(seed * 65537 + 11);
  const [br, bg, bb] = hexToRgb(baseHex);

  const seeds = [];
  for (let i = 0; i < facetCount; i++) {
    seeds.push({
      x: rnd() * size, y: rnd() * size,
      slopeX: (rnd() - 0.5) * 1.1, slopeY: (rnd() - 0.5) * 1.1,
      tone: (rnd() - 0.5) * 0.55, height: 0.3 + rnd() * 0.65,
    });
  }

  const ownerOf = new Int16Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let best = -1, bestD = Infinity;
      for (let i = 0; i < seeds.length; i++) {
        const dx = x - seeds[i].x, dy = y - seeds[i].y;
        const d = dx * dx + dy * dy;
        if (d < bestD) { bestD = d; best = i; }
      }
      ownerOf[y * size + x] = best;

      const f = seeds[best];
      const nx = (x - f.x) / size, ny = (y - f.y) / size;
      const facetShade = clamp01(0.5 + f.tone + nx * f.slopeX + ny * f.slopeY);

      const r = clamp01((br / 255) * (0.65 + facetShade * 0.7)) * 255;
      const g = clamp01((bg / 255) * (0.65 + facetShade * 0.7)) * 255;
      const b = clamp01((bb / 255) * (0.65 + facetShade * 0.7)) * 255;
      setPixel(colorData, size, x, y, r, g, b, 255);

      const height = clamp01(f.height + (facetShade - 0.5) * 0.3) * 255;
      setPixel(bumpData, size, x, y, height, height, height, 255);
    }
  }

  // Crisp dark cut-lines at facet boundaries (edge detection on owner map).
  for (let y = 1; y < size - 1; y++) {
    for (let x = 1; x < size - 1; x++) {
      const o = ownerOf[y * size + x];
      if (o !== ownerOf[y * size + x + 1] || o !== ownerOf[(y + 1) * size + x]) {
        const i = (y * size + x) * 4;
        colorData[i] = colorData[i] * 0.35;
        colorData[i + 1] = colorData[i + 1] * 0.35;
        colorData[i + 2] = colorData[i + 2] * 0.35;
        bumpData[i] = bumpData[i] * 0.2;
        bumpData[i + 1] = bumpData[i + 1] * 0.2;
        bumpData[i + 2] = bumpData[i + 2] * 0.2;
      }
    }
  }

  // Bright diagonal specular streak + a scatter of glint sparkles, composited
  // through a real canvas so we get blend modes for a convincing gem sheen.
  const layer = new OffscreenCanvasLike(size);
  const ctx = layer.ctx;
  ctx.putImageData(new ImageData(colorData, size, size), 0, 0);

  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, 'rgba(255,255,255,0.55)');
  grad.addColorStop(0.12, 'rgba(255,255,255,0.15)');
  grad.addColorStop(0.25, 'rgba(255,255,255,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 10; i++) {
    const sx = rnd() * size, sy = rnd() * size, r = 1 + rnd() * 2.2;
    ctx.globalAlpha = 0.5 + rnd() * 0.5;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  colorData.set(ctx.getImageData(0, 0, size, size).data);
}

function genLantern(colorData, bumpData, size, baseHex, seed) {
  const rnd = mulberry32(seed * 7 + 5);
  const [br, bg, bb] = hexToRgb(baseHex);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - size / 2) / size, dy = (y - size / 2) / size;
      const d = Math.hypot(dx, dy);
      const glow = clamp01(1 - d * 1.5);
      const r = clamp01(br / 255 + glow * 0.55) * 255;
      const g = clamp01(bg / 255 + glow * 0.5) * 255;
      const b = clamp01(bb / 255 + glow * 0.35) * 255;
      setPixel(colorData, size, x, y, r, g, b, 255);
      const height = clamp01(0.4 + glow * 0.5) * 255;
      setPixel(bumpData, size, x, y, height, height, height, 255);
    }
  }
  const layer = new OffscreenCanvasLike(size);
  const ctx = layer.ctx;
  ctx.putImageData(new ImageData(colorData, size, size), 0, 0);
  for (let i = 0; i < 8; i++) {
    const sx = rnd() * size, sy = rnd() * size, r = 1 + rnd() * 2;
    ctx.globalAlpha = 0.4 + rnd() * 0.5;
    ctx.fillStyle = '#fffdf0';
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  colorData.set(ctx.getImageData(0, 0, size, size).data);
}

function shade(hex, amt) {
  const c = new THREE.Color(hex);
  if (amt >= 0) c.lerp(new THREE.Color(0xffffff), amt);
  else c.lerp(new THREE.Color(0x000000), -amt);
  return `#${c.getHexString()}`;
}

// Tiny helper so genMoss/genCrystal/genLantern can use canvas compositing
// (gradients, blend modes) on top of a raw pixel buffer without depending
// on a browser-only OffscreenCanvas constructor being present.
function OffscreenCanvasLike(size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  this.ctx = canvas.getContext('2d');
}

export function buildAtlas(blockDefs) {
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = ATLAS_SIZE;
  colorCanvas.height = CELL * ATLAS_ROWS;
  const colorCtx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = ATLAS_SIZE;
  bumpCanvas.height = CELL * ATLAS_ROWS;
  const bumpCtx = bumpCanvas.getContext('2d');

  for (const def of Object.values(blockDefs)) {
    const col = def.cell % ATLAS_COLS;
    const row = Math.floor(def.cell / ATLAS_COLS);
    const size = CELL;
    const colorData = new Uint8ClampedArray(size * size * 4);
    const bumpData = new Uint8ClampedArray(size * size * 4);

    if (def.texture === 'stone') genStone(colorData, bumpData, size, def.color, def.seed);
    else if (def.texture === 'moss') genMoss(colorData, bumpData, size, def.color, def.seed);
    else if (def.texture === 'crystal') genCrystal(colorData, bumpData, size, def.color, def.seed, def.facets || 7);
    else if (def.texture === 'lantern') genLantern(colorData, bumpData, size, def.color, def.seed);

    colorCtx.putImageData(new ImageData(colorData, size, size), col * size, row * size);
    bumpCtx.putImageData(new ImageData(bumpData, size, size), col * size, row * size);
  }

  const colorTexture = new THREE.CanvasTexture(colorCanvas);
  colorTexture.magFilter = THREE.LinearFilter;
  colorTexture.minFilter = THREE.LinearMipmapLinearFilter;
  colorTexture.generateMipmaps = true;
  colorTexture.colorSpace = THREE.SRGBColorSpace;

  const bumpTexture = new THREE.CanvasTexture(bumpCanvas);
  bumpTexture.magFilter = THREE.LinearFilter;
  bumpTexture.minFilter = THREE.LinearMipmapLinearFilter;
  bumpTexture.generateMipmaps = true;

  function uvForCell(cell) {
    const col = cell % ATLAS_COLS;
    const row = Math.floor(cell / ATLAS_COLS);
    const u0 = col / ATLAS_COLS;
    const v0 = 1 - (row + 1) / ATLAS_ROWS;
    const du = 1 / ATLAS_COLS;
    const dv = 1 / ATLAS_ROWS;
    return { u0, v0, du, dv };
  }

  return { colorTexture, bumpTexture, uvForCell };
}
