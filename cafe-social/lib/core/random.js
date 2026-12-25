// Seeded randomness and value noise, taken from the Finca Jabalí walkthrough.
// Every object gets its own generator from a seed, so the same parameters always build the same object.

export function makeRng(seed = 20261212) {
  let s = seed | 0;
  const rnd = () => {
    s = s + 0x6D2B79F5 | 0;
    let t = Math.imul(s ^ s >>> 15, 1 | s);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  const R = (a, b) => a + rnd() * (b - a);
  const int = (a, b) => Math.floor(R(a, b + 1));
  return { rnd, R, int };
}

export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export const vnoise = (x, y) => {
  const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return (hash(xi, yi) * (1 - a) + hash(xi + 1, yi) * a) * (1 - b) + (hash(xi, yi + 1) * (1 - a) + hash(xi + 1, yi + 1) * a) * b;
};
export const fbm = (x, y) => vnoise(x, y) * 0.5 + vnoise(x * 2.1 + 5, y * 2.1 + 9) * 0.3 + vnoise(x * 4.3 + 11, y * 4.3 + 3) * 0.2;
