import * as THREE from 'three';

// All textures are generated procedurally on a <canvas> at runtime - a
// faceted "cut crystal" look, unique to Prismcraft, with no external art
// assets. Each block type gets one cell in a shared atlas.

const ATLAS_COLS = 4;
const ATLAS_ROWS = 2;
const CELL = 128;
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

function shade(hex, amt) {
  const c = new THREE.Color(hex);
  if (amt >= 0) c.lerp(new THREE.Color(0xffffff), amt);
  else c.lerp(new THREE.Color(0x000000), -amt);
  return `#${c.getHexString()}`;
}

// Draws a faceted crystal pattern: a base fill, then a scatter of
// triangular/diamond facets at varying brightness to fake cut-gem shading.
function drawCrystalCell(ctx, cellX, cellY, baseHex, seed, opts = {}) {
  const rnd = mulberry32(seed);
  const x0 = cellX * CELL, y0 = cellY * CELL;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, y0, CELL, CELL);
  ctx.clip();

  ctx.fillStyle = baseHex;
  ctx.fillRect(x0, y0, CELL, CELL);

  const facetCount = opts.facets ?? 26;
  for (let i = 0; i < facetCount; i++) {
    const cx = x0 + rnd() * CELL;
    const cy = y0 + rnd() * CELL;
    const r = 10 + rnd() * 26;
    const sides = 3 + Math.floor(rnd() * 3);
    const rot = rnd() * Math.PI * 2;
    const bright = (rnd() - 0.5) * 0.55;
    ctx.fillStyle = shade(baseHex, bright);
    ctx.globalAlpha = 0.55 + rnd() * 0.35;
    ctx.beginPath();
    for (let s = 0; s < sides; s++) {
      const a = rot + (s / sides) * Math.PI * 2;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Fine cross-hatch lines to sell the "cut gem" edges.
  ctx.strokeStyle = shade(baseHex, -0.35);
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.35;
  const lines = opts.lines ?? 5;
  for (let i = 0; i < lines; i++) {
    ctx.beginPath();
    const y = y0 + (i + 0.5) * (CELL / lines) + (rnd() - 0.5) * 8;
    ctx.moveTo(x0, y);
    ctx.lineTo(x0 + CELL, y + (rnd() - 0.5) * 20);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Bright rim highlight along the top-left edge (fake bevel).
  const grad = ctx.createLinearGradient(x0, y0, x0 + CELL, y0 + CELL);
  grad.addColorStop(0, shade(baseHex, 0.3));
  grad.addColorStop(0.15, 'rgba(255,255,255,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.globalAlpha = 0.5;
  ctx.fillRect(x0, y0, CELL, CELL);
  ctx.globalAlpha = 1;

  if (opts.glow) {
    const g2 = ctx.createRadialGradient(
      x0 + CELL / 2, y0 + CELL / 2, 4,
      x0 + CELL / 2, y0 + CELL / 2, CELL / 1.4
    );
    g2.addColorStop(0, shade(baseHex, 0.6));
    g2.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g2;
    ctx.fillRect(x0, y0, CELL, CELL);
  }

  ctx.restore();
}

export function buildAtlas(blockDefs) {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_SIZE;
  canvas.height = CELL * ATLAS_ROWS;
  const ctx = canvas.getContext('2d');

  for (const def of Object.values(blockDefs)) {
    const col = def.cell % ATLAS_COLS;
    const row = Math.floor(def.cell / ATLAS_COLS);
    drawCrystalCell(ctx, col, row, def.color, def.seed, def.textureOpts);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.colorSpace = THREE.SRGBColorSpace;

  function uvForCell(cell) {
    const col = cell % ATLAS_COLS;
    const row = Math.floor(cell / ATLAS_COLS);
    const u0 = col / ATLAS_COLS;
    const v0 = 1 - (row + 1) / ATLAS_ROWS;
    const du = 1 / ATLAS_COLS;
    const dv = 1 / ATLAS_ROWS;
    return { u0, v0, du, dv };
  }

  return { texture, uvForCell };
}
