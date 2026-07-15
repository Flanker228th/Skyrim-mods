// Small seeded value-noise / fBm implementation (no external deps).
// Not Perlin/Simplex verbatim - a compact hash-based value noise is enough
// for island shapes + heightmaps and keeps the game dependency-free.

export function makeNoise2D(seed = 1337) {
  let s = seed >>> 0;
  function hash(x, y) {
    let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 2147483647);
    h = (h ^ (h >>> 13)) >>> 0;
    h = Math.imul(h, 1274126177);
    h = (h ^ (h >>> 16)) >>> 0;
    return (h & 0xfffffff) / 0xfffffff;
  }
  function smooth(t) {
    return t * t * (3 - 2 * t);
  }
  function value2D(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const tl = hash(xi, yi), tr = hash(xi + 1, yi);
    const bl = hash(xi, yi + 1), br = hash(xi + 1, yi + 1);
    const u = smooth(xf), v = smooth(yf);
    const top = tl + (tr - tl) * u;
    const bot = bl + (br - bl) * u;
    return top + (bot - top) * v;
  }
  function fbm2D(x, y, octaves = 4, lacunarity = 2, gain = 0.5) {
    let amp = 0.5, freq = 1, sum = 0, norm = 0;
    for (let i = 0; i < octaves; i++) {
      sum += value2D(x * freq, y * freq) * amp;
      norm += amp;
      amp *= gain;
      freq *= lacunarity;
    }
    return sum / norm;
  }
  return { value2D, fbm2D };
}
