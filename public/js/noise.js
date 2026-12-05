/* Ruido con semilla: el mismo número de mundo siempre da el mismo terreno. */

export function rng(seed) {                       // números al azar repetibles (mulberry32)
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeNoise(seed) {
  const s = seed | 0;
  function h2(x, z) {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(s, -1640531535);
    h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  function h3(x, y, z) {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 1442695041) ^ Math.imul(z | 0, 668265263) ^ Math.imul(s, -1640531535);
    h = Math.imul(h ^ (h >>> 13), 1274126177); h = Math.imul(h ^ (h >>> 15), 2246822519); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  const fade = t => t * t * (3 - 2 * t);
  function n2(x, z) {
    const xi = Math.floor(x), zi = Math.floor(z), u = fade(x - xi), v = fade(z - zi);
    const a = h2(xi, zi), b = h2(xi + 1, zi), c = h2(xi, zi + 1), d = h2(xi + 1, zi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function n3(x, y, z) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    const u = fade(x - xi), v = fade(y - yi), w = fade(z - zi);
    const l = (a, b, t) => a + (b - a) * t;
    const x00 = l(h3(xi, yi, zi), h3(xi + 1, yi, zi), u), x10 = l(h3(xi, yi + 1, zi), h3(xi + 1, yi + 1, zi), u);
    const x01 = l(h3(xi, yi, zi + 1), h3(xi + 1, yi, zi + 1), u), x11 = l(h3(xi, yi + 1, zi + 1), h3(xi + 1, yi + 1, zi + 1), u);
    return l(l(x00, x10, v), l(x01, x11, v), w);
  }
  function fbm2(x, z, oct = 4) {
    let sum = 0, amp = 1, f = 1, norm = 0;
    for (let i = 0; i < oct; i++) { sum += n2(x * f + i * 17.3, z * f - i * 9.1) * amp; norm += amp; amp *= .5; f *= 2; }
    return sum / norm;
  }
  return { h2, h3, n2, n3, fbm2 };
}
