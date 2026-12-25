import * as THREE from 'three';
import { finish } from './steps.js';

// Drawn surfaces for the Realistic style: oak, linen, terry cloth, terracotta, potting soil, a leaf, stone floor tiles,
// concrete cast in panels, the ripples of still water, kinds of stone and moss.
// Nothing is loaded: each is computed once on first use from noise, as a colour map, a normal map and a roughness map,
// and shared by every material set.
//
// Sizes are in metres. A tiling texture repeats every `size` metres on geometry whose UVs are in metres (the Builder's
// default), so wood grain and weave come out at their true scale on any object. The leaf is the exception: it maps once
// onto a blade whose UVs run 0..1.

const ih = (i, j, s) => { let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 1274126177)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const mod = (a, n) => ((a % n) + n) % n;
const mix = (a, b, t) => a + (b - a) * t;
const sat = x => x < 0 ? 0 : x > 1 ? 1 : x;
const ss = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** Value noise that repeats every px × py lattice cells. */
function pn(x, y, px, py, s) {
  const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  const x0 = mod(xi, px), x1 = (x0 + 1) % px, y0 = mod(yi, py), y1 = (y0 + 1) % py;
  return (ih(x0, y0, s) * (1 - a) + ih(x1, y0, s) * a) * (1 - b) + (ih(x0, y1, s) * (1 - a) + ih(x1, y1, s) * a) * b;
}

/** Fractal noise over the unit square that tiles; fx × fy lattice cells per tile in the first octave. */
function pf(u, v, fx, fy, oct, s) {
  let n = 0, a = 0.5, t = 0;
  for (let o = 0; o < oct; o++) { n += a * pn(u * fx, v * fy, fx, fy, s + o * 17); t += a; a *= 0.5; fx *= 2; fy *= 2; }
  return n / t;
}

/**
 * Computes a surface per pixel. fn(u, v, o) fills o.r, o.g, o.b (0..255, sRGB), o.h (height in metres) and o.ro (roughness 0..1).
 * size = [su, sv]: the metres one tile covers. tile: false for a texture that maps once onto a surface of about that size.
 */
function bake(...a) { return finish(bakeSteps(...a)); }
// the same, as a generator that stops after every ROWS rows (see core/steps.js)
const ROWS = 24;
function* bakeSteps(w, h, size, fn, { color = true, normal = true, rough = true, tile = true } = {}) {
  // rows are stored bottom-up, as a data texture reads them: row 0 is v = 0
  const H = new Float32Array(w * h), col = new Uint8ClampedArray(w * h * 4), ro = new Uint8ClampedArray(w * h * 4), o = { r: 0, g: 0, b: 0, h: 0, ro: 0.8 };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    o.h = 0; o.ro = 0.8; fn((x + 0.5) / w, (y + 0.5) / h, o);
    const k = y * w + x, q = k * 4;
    H[k] = o.h; col[q] = o.r; col[q + 1] = o.g; col[q + 2] = o.b; col[q + 3] = 255;
    ro[q] = ro[q + 1] = ro[q + 2] = o.ro * 255; ro[q + 3] = 255;
    if (x === w - 1 && y % ROWS === ROWS - 1) yield;
  }
  const du = size[0] / w, dv = size[1] / h;
  const tex = (data, srgb) => {
    const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
    t.wrapS = t.wrapT = tile ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    if (tile) t.repeat.set(1 / size[0], 1 / size[1]);
    t.needsUpdate = true;
    return t;
  };
  const out = {};
  if (color) out.map = tex(col, true);
  if (rough) out.roughnessMap = tex(ro, false);
  if (normal) {
    const nm = new Uint8ClampedArray(w * h * 4), at = (x, y) => tile ? H[mod(y, h) * w + mod(x, w)] : H[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      // slopes along u and along v
      const sx = (at(x + 1, y) - at(x - 1, y)) / (2 * du), sy = (at(x, y + 1) - at(x, y - 1)) / (2 * dv), l = 1 / Math.hypot(sx, sy, 1), q = (y * w + x) * 4;
      nm[q] = (-sx * l * 0.5 + 0.5) * 255; nm[q + 1] = (-sy * l * 0.5 + 0.5) * 255; nm[q + 2] = (l * 0.5 + 0.5) * 255; nm[q + 3] = 255;
      if (x === w - 1 && y % (ROWS * 2) === ROWS * 2 - 1) yield;
    }
    out.normalMap = tex(nm, false);
  }
  return out;
}

const cache = new Map();
const once = (name, make) => () => { if (!cache.has(name)) cache.set(name, make()); return cache.get(name); };
// a texture from bake(): args() gives bake's arguments. It can also be made a few rows at a time, by textureSteps.
const ARGS = new Map();
const baked = (name, args) => { ARGS.set(name, args); return once(name, () => bake(...args())); };
/**
 * Makes the named texture (an export of this module, as SURFACES' maps name them) as a generator that stops every few
 * rows; afterwards the texture is there, as if it had been asked for. Nothing to do if it is made already or is not baked.
 */
export function* textureSteps(name) {
  if (cache.has(name) || !ARGS.has(name)) return;
  const t = yield* bakeSteps(...ARGS.get(name)());
  if (!cache.has(name)) cache.set(name, t);
}

/** Oiled oak, grain along u: growth rings that wander, fine fibre, pores in the early wood. 1.2 × 0.3 m. */
export const oak = baked('oak', () => [1024, 512, [1.2, 0.3], (u, v, o) => {
  const warp = pf(u, v, 1, 2, 3, 11) * 1.3 + pf(u, v, 3, 5, 2, 23) * 0.16;
  const q = v * 24 + warp * 4.2, f = q - Math.floor(q), late = Math.pow(f, 2.4) * 0.8;        // darkens toward the ring line, then starts again
  const fibre = pf(u, v, 8, 260, 2, 5), streak = pf(u, v, 3, 64, 3, 7), tone = pf(u, v, 2, 2, 3, 31);
  const pore = ss(0.66, 0.9, pn(u * 90, v * 520, 90, 520, 9)) * (1 - ss(0.25, 0.6, f));
  const k = (0.9 + 0.2 * streak) * (0.95 + 0.1 * fibre) * (0.92 + 0.16 * tone) * (1 - 0.2 * pore);
  o.r = mix(205, 166, late) * k; o.g = mix(172, 129, late) * k; o.b = mix(128, 88, late) * k;
  o.h = (-0.10 * late - 0.16 * pore + 0.05 * fibre) * 1e-3;
  o.ro = 0.5 + 0.12 * fibre + 0.2 * pore - 0.06 * late;
}]);

/**
 * Smooth eucalyptus bark, the grain along v (up the trunk): pale, in long streaks, with fine fibre and the edges where old
 * bark has come away in strips, the fresh bark a little lower and warmer. Near white, to be tinted by the surface's own
 * colours. 0.6 × 1.2 m.
 */
export const eucBark = baked('eucBark', () => [512, 1024, [0.6, 1.2], (u, v, o) => {
  const warp = pf(u, v, 2, 1, 3, 41) - 0.5, streak = pf(u + warp * 0.05, v, 16, 1, 3, 43), fibre = pf(u, v, 110, 4, 2, 47), cloud = pf(u, v, 2, 2, 3, 53);
  // strips: bands across u whose edges wander as they run up; a band has peeled where its own noise says so
  const q = (u + warp * 0.1) * 6, bi = Math.floor(q), f = q - bi, band = mod(bi, 6);
  const peeled = ss(0.5, 0.56, pn(band * 1.7 + 0.5, v * 3, 12, 3, 59)), edge = Math.min(f, 1 - f);
  const line = (1 - ss(0.0, 0.045, edge)) * peeled, crack = ss(0.82, 0.95, pn(u * 40, v * 9, 40, 9, 61)) * 0.5;
  const k = (0.9 + 0.14 * streak) * (0.96 + 0.08 * fibre) * (0.93 + 0.14 * cloud) * (1 - 0.28 * line) * (1 - 0.1 * crack);
  o.r = 244 * k * (1 - 0.03 * peeled); o.g = 240 * k * (1 - 0.07 * peeled); o.b = 232 * k * (1 - 0.14 * peeled);
  o.h = (-0.9 * peeled * ss(0.0, 0.06, edge) - 0.5 * line + 0.22 * fibre + 0.3 * streak - 0.3 * crack) * 1e-3;
  o.ro = 0.62 + 0.16 * fibre + 0.1 * line - 0.08 * peeled;
}]);

/**
 * The bark of an old broadleaf tree, the grain along v: thick ridges that run up, part and join again round deep furrows,
 * broken across here and there. Near white, to be tinted by the surface's own colours. 0.5 × 1 m.
 */
export const ridgedBark = baked('ridgedBark', () => [512, 1024, [0.5, 1], (u, v, o) => {
  const warp = (pf(u, v, 3, 3, 3, 401) - 0.5) * 0.16, n = pf(u + warp, v, 13, 4, 3, 403), fibre = pf(u, v, 70, 12, 2, 405), cloud = pf(u, v, 3, 2, 3, 407);
  const ridge = ss(0.03, 0.17, Math.abs(n - 0.5)), across = ss(0.74, 0.9, pn(u * 16 + 3 * warp, v * 34, 16, 34, 409)) * ridge;
  const k = (0.42 + 0.58 * ridge) * (0.88 + 0.2 * fibre) * (0.84 + 0.32 * cloud) * (1 - 0.3 * across);
  o.r = 236 * k; o.g = 231 * k; o.b = 222 * k; o.h = (9 * ridge + 1.4 * fibre - 4 * across) * 1e-3; o.ro = 0.95 - 0.08 * ridge;
}]);

/** Linen cloth in colour: thick and thin yarns both ways, slubs, a little clouding. Near white, to be tinted by the material. 0.5 m. */
export const linenColor = baked('linenColor', () => [512, 512, [0.5, 0.5], (u, v, o) => {
  const warp = pf(u, v, 256, 4, 2, 3), weft = pf(u, v, 4, 256, 2, 5), cloud = pf(u, v, 3, 3, 3, 9);
  const slub = Math.pow(pn(u * 128, v * 12, 128, 12, 13), 7) + Math.pow(pn(u * 12, v * 128, 12, 128, 15), 7);
  const k = 1 + 0.07 * (warp - 0.5) + 0.07 * (weft - 0.5) + 0.06 * (cloud - 0.5) - 0.11 * slub;
  o.r = 238 * k; o.g = 234 * k; o.b = 226 * k;
}, { normal: false, rough: false }]);

/** Linen weave in relief: a plain weave, sixteen yarns across 2 cm. */
export const linenWeave = baked('linenWeave', () => [256, 256, [0.02, 0.02], (u, v, o) => {
  const N = 16, x = u * N, y = v * N, i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
  const yarn = f => Math.pow(Math.sin(Math.PI * f), 0.6);
  const warp = yarn(fx) * (0.5 + 0.5 * Math.cos(Math.PI * (y - 0.5 + i))), weft = yarn(fy) * (0.5 - 0.5 * Math.cos(Math.PI * (x - 0.5 + j)));
  o.h = Math.max(warp, weft) * (0.8 + 0.4 * ih(i, j, 4)) * 0.22e-3;
}, { color: false, rough: false }]);

/** Terry cloth in relief: a pile of small loops. 4 cm. */
export const terry = once('terry', () => {
  const N = 28, pt = (i, j) => [mod(i, N), mod(j, N)];
  return bake(256, 256, [0.04, 0.04], (u, v, o) => {
    const x = u * N, y = v * N, xi = Math.floor(x), yi = Math.floor(y); let h = 0;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const [ci, cj] = pt(xi + a, yi + b), px = xi + a + 0.15 + 0.7 * ih(ci, cj, 1), py = yi + b + 0.15 + 0.7 * ih(ci, cj, 2);
      const d = Math.hypot(x - px, y - py), r = 0.5 + 0.35 * ih(ci, cj, 3);
      h = Math.max(h, (1 - sat(d / r) ** 2) * (0.55 + 0.45 * ih(ci, cj, 5)));
    }
    o.h = h * 0.75e-3;
  }, { color: false, rough: false });
});

/** Still water in relief: slow swells with a finer chop on them, a millimetre or two high. 0.8 m. */
export const ripples = baked('ripples', () => [512, 512, [0.8, 0.8], (u, v, o) => {
  o.h = ((pf(u, v, 5, 5, 3, 41) - 0.5) * 2.4 + (pf(u, v, 14, 14, 2, 43) - 0.5) * 0.5) * 1e-3;
}, { color: false, rough: false }]);

/** Fired clay: mottled orange, dusty pale patches, darker specks, faint throwing rings round the pot (along u). 0.64 m. */
export const terracotta = baked('terracotta', () => [512, 512, [0.64, 0.64], (u, v, o) => {
  const tone = pf(u, v, 4, 4, 4, 3), dust = ss(0.5, 0.85, pf(u, v, 3, 5, 4, 21)), ring = pf(u, v, 2, 70, 2, 7), grain = pf(u, v, 180, 180, 2, 9);
  const speck = ss(0.8, 0.95, pn(u * 150, v * 150, 150, 150, 31)), lime = ss(0.94, 0.99, pn(u * 110, v * 110, 110, 110, 37));
  let k = (0.86 + 0.28 * tone) * (0.96 + 0.08 * ring) * (0.96 + 0.08 * grain) * (1 - 0.28 * speck);
  o.r = mix(184, 214, dust * 0.6) * k + 40 * lime; o.g = mix(101, 160, dust * 0.6) * k + 44 * lime; o.b = mix(64, 128, dust * 0.6) * k + 40 * lime;
  o.h = (0.16 * ring + 0.07 * grain - 0.12 * speck) * 1e-3;
  o.ro = 0.84 + 0.1 * dust + 0.05 * grain;
}]);

/**
 * The earth under a meadow, as detail to lay over the painted ground: crumbs, small stones and dry stalks lying flat.
 * Its colour is a tone around mid grey (it multiplies the ground's own colour); the relief is a centimetre deep. 1.6 m.
 */
export const meadowEarth = baked('meadowEarth', () => [512, 512, [1.6, 1.6], (u, v, o) => {
  const lump = pf(u, v, 9, 9, 4, 3), crumb = pf(u, v, 60, 60, 2, 7), big = pf(u, v, 3, 3, 3, 11);
  const stone = ss(0.9, 0.96, pn(u * 70, v * 70, 70, 70, 13)), a = pn(u * 14, v * 190, 14, 190, 17), b = pn(u * 190, v * 14, 190, 14, 19), straw = Math.max(ss(0.8, 0.9, a), ss(0.82, 0.92, b));
  const k = (0.74 + 0.36 * lump) * (0.86 + 0.28 * crumb) * (0.9 + 0.2 * big);
  o.r = mix(mix(190 * k, 214, stone * 0.7), 226, straw * 0.4); o.g = mix(mix(186 * k, 212, stone * 0.7), 220, straw * 0.4); o.b = mix(mix(176 * k, 208, stone * 0.7), 188, straw * 0.4);
  o.h = (lump * 9 + crumb * 2.5 + stone * 4 + straw * 1.5) * 1e-3; o.ro = 0.96;
}, { rough: false }]);

/** The bed of a pond: pale sand and silt with gravel and pebbles of many tones lying in it, a film of green algae in patches. 1.2 m. */
export const pondBed = baked('pondBed', () => [512, 512, [1.2, 1.2], (u, v, o) => {
  const silt = pf(u, v, 5, 5, 4, 3), grain = pn(u * 200, v * 200, 200, 200, 7), algae = ss(0.5, 0.72, pf(u, v, 4, 4, 3, 23));
  // pebbles: the peaks of noise at two sizes, each with a tone of its own from a coarser noise
  const a = pn(u * 26, v * 26, 26, 26, 11), b = pn(u * 58, v * 58, 58, 58, 13), pa = ss(0.62, 0.8, a), pb = ss(0.66, 0.82, b) * (1 - pa), peb = Math.max(pa, pb);
  const tone = pa > pb ? pn(u * 13 + 0.5, v * 13 + 0.5, 13, 13, 17) : pn(u * 29 + 0.5, v * 29 + 0.5, 29, 29, 19), k = 0.8 + 0.3 * silt + 0.1 * grain;
  let r = 176 * k, g = 164 * k, bl = 134 * k;
  const pr = mix(96, 200, tone), pg = mix(92, 190, tone), pbl = mix(90, 172, tone) - 30 * ss(0.6, 0.9, tone);
  r = mix(r, pr, peb * 0.9); g = mix(g, pg, peb * 0.9); bl = mix(bl, pbl, peb * 0.9);
  o.r = mix(r, 96, algae * 0.4); o.g = mix(g, 122, algae * 0.4); o.b = mix(bl, 70, algae * 0.4);
  o.h = (silt * 4 + pa * 12 + pb * 5 + grain * 0.6) * 1e-3; o.ro = 0.9;
}]);

/** Potting soil: dark crumbs with a few pale bits. 0.25 m. */
export const soil = baked('soil', () => [256, 256, [0.25, 0.25], (u, v, o) => {
  const clump = pf(u, v, 14, 14, 4, 5), fine = pf(u, v, 70, 70, 2, 9), bit = ss(0.86, 0.95, pn(u * 46, v * 46, 46, 46, 13));
  const k = 0.55 + 0.9 * clump * (0.75 + 0.5 * fine);
  o.r = mix(58 * k, 150, bit * 0.7); o.g = mix(42 * k, 128, bit * 0.7); o.b = mix(31 * k, 100, bit * 0.7);
  o.h = (clump * 4 + fine * 1.2 + bit * 1.5) * 1e-3; o.ro = 0.97;
}]);

/** Honed stone tiles 0.8 m square with thin joints: each tile its own tone, clouding and veins; smoother and rougher patches. 2.4 m. */
export const stoneTiles = baked('stoneTiles', () => [1024, 1024, [2.4, 2.4], (u, v, o) => {
  const N = 3, x = u * N, y = v * N, i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, s = 100 + i * 7 + j * 13;
  const edge = Math.min(fx, 1 - fx, fy, 1 - fy) * 0.8, joint = 1 - ss(0.0016, 0.0034, edge), bevel = ss(0, 0.007, edge);   // metres from the tile edge
  const cloud = pf(fx, fy, 3, 3, 4, s), cloud2 = pf(fx, fy, 2, 2, 3, s + 5), vein = Math.pow(1 - Math.abs(2 * pf(fx, fy, 2, 2, 4, s + 9) - 1), 22), fine = pn(fx * 240, fy * 240, 240, 240, s + 3);
  const k = (0.92 + 0.08 * ih(i, j, 77)) * (0.93 + 0.14 * cloud) * (0.98 + 0.04 * fine);
  o.r = mix(mix(146, 172, vein * 0.12) * k, 66, joint); o.g = mix(mix(139, 166, vein * 0.12) * k, 62, joint); o.b = mix(mix(129, 157, vein * 0.12) * k, 56, joint);
  o.h = (-1.4 * (1 - bevel)) * 1e-3 + fine * 0.02e-3;
  o.ro = mix(0.42 + 0.26 * cloud2 + 0.06 * fine, 0.95, joint);
}]);

// Kinds of stone (stones-fine.js). They are laid on a stone from three sides by position (triplanar, see realistic.js),
// so they need no UVs and show no seams; u and v are two of the three directions, v up on the sides.

/** Weathered field stone: grey with brown staining, crusts of pale grey-green and orange lichen, dark pits. 0.6 m. */
export const fieldstone = baked('fieldstone', () => [512, 512, [0.6, 0.6], (u, v, o) => {
  const tone = pf(u, v, 3, 3, 5, 3), stain = ss(0.5, 0.8, pf(u, v, 4, 4, 4, 9)), grain = pn(u * 260, v * 260, 260, 260, 5), pit = ss(0.86, 0.96, pn(u * 120, v * 120, 120, 120, 7));
  const lich = ss(0.66, 0.72, pf(u, v, 10, 10, 4, 21)), orange = ss(0.8, 0.84, pf(u, v, 14, 14, 3, 33)) * (1 - lich);
  const k = (0.82 + 0.3 * tone) * (0.94 + 0.12 * grain) * (1 - 0.35 * pit);
  let r = mix(140, 132, stain) * k, g = mix(140, 122, stain) * k, b = mix(138, 104, stain) * k;
  r = mix(r, 170, lich * 0.5); g = mix(g, 174, lich * 0.5); b = mix(b, 152, lich * 0.5);
  o.r = mix(r, 186, orange * 0.55); o.g = mix(g, 132, orange * 0.55); o.b = mix(b, 72, orange * 0.55);
  o.h = (0.5 * tone + 0.12 * grain - 0.4 * pit + 0.18 * lich + 0.1 * orange) * 1e-3; o.ro = 0.9 + 0.06 * lich - 0.06 * pit;
}]);

/** Granite: crystals of pink-cream feldspar, glassy grey quartz and black mica, a few millimetres each, weathered in patches. 0.4 m. */
export const granite = baked('granite', () => [1024, 1024, [0.4, 0.4], (u, v, o) => {
  const a = pn(u * 110, v * 110, 110, 110, 3), b = pn(u * 170, v * 170, 170, 170, 5), c = pn(u * 60, v * 60, 60, 60, 13), big = pf(u, v, 3, 3, 4, 7);
  const mica = ss(0.74, 0.77, b), quartz = ss(0.58, 0.62, a) * (1 - mica), pink = ss(0.45, 0.6, c);
  const k = 0.86 + 0.24 * big;
  let r = mix(206, 214, pink) * k, g = mix(196, 178, pink) * k, bl = mix(182, 166, pink) * k;
  r = mix(r, 150, quartz * 0.8); g = mix(g, 150, quartz * 0.8); bl = mix(bl, 156, quartz * 0.8);
  o.r = mix(r, 52, mica * 0.85); o.g = mix(g, 50, mica * 0.85); o.b = mix(bl, 52, mica * 0.85);
  o.h = (0.25 * a + 0.3 * big - 0.15 * mica) * 1e-3; o.ro = 0.78 - 0.3 * quartz - 0.15 * mica + 0.1 * big;
}]);

/** Limestone: pale cream, clouded and fine-grained, small dark solution pits, grey streaks where water runs down (along v). 0.8 m. */
export const limestone = baked('limestone', () => [512, 512, [0.8, 0.8], (u, v, o) => {
  const cloud = pf(u, v, 3, 3, 5, 11), fine = pn(u * 320, v * 320, 320, 320, 13), pit = ss(0.84, 0.95, pn(u * 90, v * 90, 90, 90, 17)), run = ss(0.55, 0.8, pf(u, v, 18, 2, 3, 19));
  const k = (0.88 + 0.18 * cloud) * (0.97 + 0.06 * fine) * (1 - 0.5 * pit) * (1 - 0.14 * run);
  o.r = 220 * k; o.g = 211 * k; o.b = 190 * k;
  o.h = (0.4 * cloud + 0.1 * fine - 1.2 * pit) * 1e-3; o.ro = 0.86 + 0.08 * run;
}]);

/** Sandstone: warm sand grains in beds (bands along u), each bed its own shade of ochre, a few rusty spots. 0.8 m. */
export const sandstone = baked('sandstone', () => [512, 512, [0.8, 0.8], (u, v, o) => {
  const bed = pn(u * 2, v * 24 + pf(u, v, 2, 2, 2, 5) * 3, 2, 24, 23), thin = pn(u * 3, v * 90, 3, 90, 29), grain = pn(u * 400, v * 400, 400, 400, 31), cloud = pf(u, v, 3, 3, 4, 37);
  const rust = ss(0.78, 0.88, pf(u, v, 8, 8, 3, 41));
  const k = (0.84 + 0.24 * bed) * (0.95 + 0.1 * thin) * (0.93 + 0.14 * grain) * (0.92 + 0.16 * cloud);
  o.r = mix(206, 168, rust) * k; o.g = mix(152, 92, rust) * k; o.b = mix(102, 60, rust) * k;
  o.h = (0.4 * bed + 0.2 * thin + 0.15 * grain) * 1e-3; o.ro = 0.95;
}]);

/** Slate: dark blue-grey, fine streaks along its cleavage (along u), a dull sheen, rusty patches. 0.6 m. */
export const slatestone = baked('slatestone', () => [512, 512, [0.6, 0.6], (u, v, o) => {
  const streak = pn(u * 6, v * 160, 6, 160, 43), sheet = pn(u * 3, v * 40, 3, 40, 47), cloud = pf(u, v, 3, 3, 4, 53), rust = ss(0.74, 0.86, pf(u, v, 5, 5, 3, 59));
  const k = (0.84 + 0.18 * cloud) * (0.92 + 0.14 * streak) * (0.95 + 0.1 * sheet);
  o.r = mix(92, 128, rust) * k; o.g = mix(97, 96, rust) * k; o.b = mix(108, 72, rust) * k;
  o.h = (0.5 * sheet + 0.15 * streak) * 1e-3; o.ro = 0.62 + 0.14 * cloud + 0.15 * rust;
}]);

/** Basalt: near black, fine and dull, small gas holes, grey weathering skin in patches. 0.5 m. */
export const basalt = baked('basalt', () => [512, 512, [0.5, 0.5], (u, v, o) => {
  const fine = pn(u * 300, v * 300, 300, 300, 61), skin = ss(0.45, 0.75, pf(u, v, 4, 4, 4, 67)), hole = ss(0.88, 0.95, pn(u * 140, v * 140, 140, 140, 71));
  const k = (0.9 + 0.2 * fine) * (1 - 0.6 * hole);
  o.r = mix(64, 108, skin) * k; o.g = mix(64, 106, skin) * k; o.b = mix(68, 104, skin) * k;
  o.h = (0.1 * fine - 1.5 * hole + 0.2 * skin) * 1e-3; o.ro = 0.82 + 0.1 * skin;
}]);

/** Diabase, the stone of a sauna stove: dark grey-green, fine pale crystals, rusty from the heat in places. 0.3 m. */
export const diabase = baked('diabase', () => [512, 512, [0.3, 0.3], (u, v, o) => {
  const a = pn(u * 150, v * 150, 150, 150, 73), b = pn(u * 260, v * 260, 260, 260, 79), cloud = pf(u, v, 3, 3, 4, 83), rust = ss(0.72, 0.85, pf(u, v, 4, 4, 3, 89));
  const pale = ss(0.72, 0.76, a), k = (0.85 + 0.25 * cloud) * (0.94 + 0.12 * b);
  let r = mix(66, 104, pale) * k, g = mix(72, 108, pale) * k, bl = mix(68, 100, pale) * k;
  o.r = mix(r, 120, rust * 0.6); o.g = mix(g, 84, rust * 0.6); o.b = mix(bl, 58, rust * 0.6);
  o.h = (0.15 * a + 0.3 * cloud) * 1e-3; o.ro = 0.72 + 0.12 * cloud - 0.1 * pale;
}]);

/** River stone: smooth, softly mottled, thin white quartz veins; worn so smooth it has a sheen. Tinted per kind. 0.4 m. */
export const cobble = baked('cobble', () => [512, 512, [0.4, 0.4], (u, v, o) => {
  const cloud = pf(u, v, 3, 3, 5, 97), fine = pn(u * 200, v * 200, 200, 200, 101), vein = 1 - ss(0.004, 0.012, Math.abs(pf(u, v, 2, 2, 4, 103) - 0.5));
  const k = (0.86 + 0.2 * cloud) * (0.97 + 0.06 * fine);
  o.r = mix(200 * k, 250, vein * 0.8); o.g = mix(196 * k, 248, vein * 0.8); o.b = mix(188 * k, 242, vein * 0.8);
  o.h = (0.15 * cloud - 0.05 * vein + 0.03 * fine) * 1e-3; o.ro = 0.78 + 0.14 * cloud;
}]);

/** Moss: a soft cushion of small green shoots, lighter at the tips, browner in the hollows. 0.25 m. */
export const moss = baked('moss', () => [512, 512, [0.25, 0.25], (u, v, o) => {
  const clump = pf(u, v, 10, 10, 4, 107), tuft = pn(u * 160, v * 160, 160, 160, 109), tip = ss(0.7, 0.9, pn(u * 300, v * 300, 300, 300, 113));
  const k = (0.6 + 0.6 * clump) * (0.85 + 0.3 * tuft);
  o.r = mix(70, 150, tip * 0.5) * k + (1 - clump) * 18; o.g = mix(98, 170, tip * 0.5) * k; o.b = mix(32, 64, tip * 0.5) * k;
  o.h = (2.5 * clump + 1 * tuft + 0.5 * tip) * 1e-3; o.ro = 1;
}]);

/**
 * Concrete cast against formwork panels, sandy and warm: panels 2.4 m long and 0.6 m high in rows (u along the rows),
 * each row's joints half a panel along from the last, each panel poured a little lighter or darker. Thin recessed joints,
 * clouding, pale lime bloom, fine sand and a few air pores. 4.8 × 2.4 m.
 */
export const concrete = baked('concrete', () => [2048, 1024, [4.8, 2.4], (u, v, o) => {
  const row = Math.floor(v * 4), fy = v * 4 - row, x = u * 2 + (row % 2) * 0.5, col = Math.floor(x), fx = x - col;
  const e = Math.min(Math.min(fx, 1 - fx) * 2.4, Math.min(fy, 1 - fy) * 0.6);                          // metres to the nearest joint
  const groove = 1 - ss(0.002, 0.0045, e), edge = 1 - ss(0.004, 0.025, e);
  const tone = 0.93 + 0.12 * ih(row, mod(col, 2), 5), pour = 0.97 + 0.06 * fy;                          // each panel its own pour, settling toward its foot
  const cloud = pf(u, v, 4, 2, 5, 3), patch = pf(u, v, 16, 8, 3, 7), smear = pf(u, v, 6, 48, 2, 13), sand = pn(u * 1024, v * 512, 1024, 512, 17);
  const lime = ss(0.58, 0.82, pf(u, v, 6, 3, 4, 29)), pore = ss(0.93, 0.985, pn(u * 700, v * 350, 700, 350, 23));
  const k = tone * pour * (0.84 + 0.32 * cloud) * (0.95 + 0.1 * patch) * (0.97 + 0.06 * smear) * (0.97 + 0.06 * sand) * (1 - 0.3 * pore) * (1 - 0.05 * edge);
  let r = 190 * k, g = 172 * k, b = 143 * k;
  r = mix(r, 214, 0.3 * lime); g = mix(g, 204, 0.3 * lime); b = mix(b, 186, 0.3 * lime);
  o.r = mix(r, 120, 0.45 * groove); o.g = mix(g, 106, 0.45 * groove); o.b = mix(b, 88, 0.45 * groove);
  o.h = (-1.6 * groove + 0.1 * sand - 0.4 * pore + 0.08 * smear) * 1e-3;
  o.ro = 0.84 + 0.08 * patch - 0.08 * lime + 0.06 * groove;
}]);

/**
 * One leaf blade, mapped once: u across (the midrib at 0.5), v from the stalk to the tip. Side veins leave the midrib
 * and sweep toward the tip, the blade is pleated between them and the midrib runs in a groove.
 */
export const leaf = baked('leaf', () => [256, 1024, [0.17, 0.4], (u, v, o) => {
  const t = (u - 0.5) * 2, a = Math.abs(t), side = t < 0 ? 0 : 1;
  const k = (v - 0.3 * a - 0.12 * a * a * a) * 26 + 40, ki = Math.floor(k);
  const f = k - ki + 0.16 * (ih(ki, side, 3) - 0.5), d = Math.min(Math.abs(f), Math.abs(1 - f));
  const vein = 1 - ss(0.0, 0.11, d), pleat = Math.sin(Math.PI * sat(f)) ** 0.8;
  const wm = 0.012 + 0.05 * (1 - v) ** 1.5, rib = 1 - ss(wm * 0.35, wm, a);
  const cloud = pf(u, v, 3, 8, 3, 7), fine = pn(u * 60, v * 200, 60, 200, 11), edge = ss(0.9, 1, a);
  const light = sat(0.42 * pleat + 0.5 * (cloud - 0.5) + 0.12 * (1 - a));
  let r = mix(30, 72, light), g = mix(78, 128, light), b = mix(30, 50, light);
  r = mix(r, 112, vein * 0.2); g = mix(g, 152, vein * 0.2); b = mix(b, 74, vein * 0.2);
  r = mix(r, 150, rib * 0.7); g = mix(g, 178, rib * 0.7); b = mix(b, 94, rib * 0.7);
  const kk = (0.96 + 0.08 * fine) * (1 - 0.18 * edge);
  o.r = r * kk; o.g = g * kk; o.b = b * kk;
  o.h = (0.5 * pleat - 0.8 * rib) * 1e-3 * (1 - 0.6 * edge);
  o.ro = 0.36 - 0.12 * pleat + 0.2 * vein + 0.15 * rib;
}, { tile: false }]);

// The bike trailer (objects/bike-trailer).

// green paint, and where it has come off (chip 0..1) the pale primer with a rusty edge (rim 0..1)
const paint = (o, tone, brush, chip, rim, fine) => {
  const k = (0.88 + 0.22 * tone) * (0.95 + 0.1 * brush), p = 0.82 + 0.3 * fine;
  o.r = mix(mix(44 * k, 74, rim * 0.6), 178 * p, chip); o.g = mix(mix(122 * k, 88, rim * 0.6), 172 * p, chip); o.b = mix(mix(58 * k, 52, rim * 0.6), 146 * p, chip);
  o.h = (0.05 * brush - 0.16 * chip) * 1e-3; o.ro = mix(0.36 + 0.14 * tone, 0.82, chip);
};

/** Green paint put on by brush, chipped here and there down to the primer. 0.3 m. */
export const greenPaint = baked('greenPaint', () => [512, 512, [0.3, 0.3], (u, v, o) => {
  const n = 0.6 * pf(u, v, 30, 16, 4, 211) + 0.4 * pf(u, v, 5, 5, 3, 212), fine = pn(u * 150, v * 150, 150, 150, 213);
  paint(o, pf(u, v, 3, 3, 3, 215), pf(u, v, 90, 6, 2, 217), ss(0.665, 0.68, n), ss(0.645, 0.665, n), fine);
}]);

/**
 * The same paint on a tube of 20 mm that things are leant on and dragged over: worn through in long patches along its top.
 * u runs once round the tube (62.8 mm) with the top at a quarter of the way, v along it. 0.0628 × 0.6 m.
 */
export const greenWorn = baked('greenWorn', () => [128, 1024, [0.0628, 0.6], (u, v, o) => {
  const streak = pf(u, v, 9, 11, 4, 221), crumb = pf(u, v, 14, 110, 3, 222), fine = pn(u * 36, v * 340, 36, 340, 225);
  const n = 0.62 * streak + 0.38 * crumb + 0.15 * Math.cos(2 * Math.PI * (u - 0.25)) + 0.14 * (pf(u, v, 2, 5, 2, 223) - 0.5), chip = ss(0.625, 0.65, n);
  paint(o, pf(u, v, 2, 6, 3, 227), pf(u, v, 20, 12, 2, 229), chip, ss(0.6, 0.625, n), fine);
  const steel = chip * ss(0.5, 0.66, pf(u, v, 8, 9, 4, 231)) * 0.75;                                   // in places down to the steel, grey-brown
  o.r = mix(o.r, 122, steel); o.g = mix(o.g, 106, steel); o.b = mix(o.b, 94, steel); o.ro = mix(o.ro, 0.6, steel);
}]);

/**
 * Softwood boards (spruce or larch), the grain along u: pale early wood and dark, hard late wood in lines that wander and
 * close into arches, a few knots the grain flows round, the marks of use. 1.2 × 0.6 m.
 */
const KNOTS = [[0.16, 0.2, 0.011], [0.52, 0.71, 0.014], [0.8, 0.36, 0.009], [0.37, 0.46, 0.007], [0.93, 0.86, 0.01]];   // u, v, radius (m)
export const deckWood = baked('deckWood', () => [1024, 1024, [1.2, 0.6], (u, v, o) => {
  let push = 0, knot = 0, ring = 0;
  for (const [ku, kv, r] of KNOTS) {
    const du = (mod(u - ku + 0.5, 1) - 0.5) * 1.2, dv = (mod(v - kv + 0.5, 1) - 0.5) * 0.6, d = Math.hypot(du / 1.5, dv);
    if (d > 0.16) continue;
    push += Math.sign(dv) * r * 1.5 * Math.exp(-(du * du) / (r * r * 22)) * Math.exp(-Math.abs(dv) / (r * 3.2)) * (1 - Math.exp(-Math.abs(dv) / (r * 0.4)));
    const k = 1 - ss(r * 0.8, r * 1.15, d); if (k > knot) { knot = k; ring = 0.5 + 0.5 * Math.sin(d / r * 16); }
  }
  // the growth rings: closer and wider across the board, pushed about by a slow swell that draws them into arches
  const swell = (pf(u, v, 2, 3, 2, 231) - 0.5) * 0.17 + (pf(u, v, 5, 9, 2, 233) - 0.5) * 0.014;
  const q = (v * 72 / 118 - push + swell) * 118 + 3.4 * Math.sin(2 * Math.PI * (v * 2 + 0.1)) + 1.6 * Math.sin(2 * Math.PI * (v * 5 + 0.4)), f = q - Math.floor(q);
  const late = ss(0.35, 0.86, f) * (1 - ss(0.93, 1, f)), fibre = pf(u, v, 10, 300, 2, 235), tone = pf(u, v, 2, 3, 3, 237), stain = ss(0.6, 0.85, pf(u, v, 5, 4, 4, 239));
  const speck = ss(0.93, 0.97, pn(u * 170, v * 85, 170, 85, 241)) * ss(0.45, 0.7, pf(u, v, 4, 3, 2, 243)), scratch = ss(0.9, 0.97, pn(u * 9, v * 260, 9, 260, 245));
  const k = (0.9 + 0.18 * tone) * (0.94 + 0.12 * fibre) * (1 - 0.24 * stain) * (1 - 0.5 * speck) * (1 - 0.1 * scratch), l = late * (0.3 + 0.4 * tone);
  let r = mix(216, 160, l) * k, g = mix(164, 102, l) * k, b = mix(106, 52, l) * k;
  r = mix(r, mix(128, 92, ring) * k, knot * 0.8); g = mix(g, mix(80, 52, ring) * k, knot * 0.8); b = mix(b, mix(44, 28, ring) * k, knot * 0.8);
  o.r = r; o.g = g; o.b = b;
  o.h = (0.14 * late + 0.05 * fibre - 0.25 * scratch - 0.5 * speck) * 1e-3;                        // the soft early wood wears down between the lines
  o.ro = 0.66 + 0.12 * fibre - 0.1 * late + 0.1 * stain;
}]);

/**
 * A small pneumatic tyre: u once across it from bead to bead (0.115 m), v round it, one pitch of the tread (0.03625 m).
 * Lightning grooves run out from a zigzag either side of the middle; the walls carry fine rings and dust.
 */
export const bikeTyre = baked('bikeTyre', () => [512, 160, [0.115, 0.03625], (u, v, o) => {
  const t = (u - 0.5) * 2, a = Math.abs(t), vv = v + (t < 0 ? 0.5 : 0), tri = x => Math.abs(2 * (x - Math.floor(x)) - 1);
  const zig = 1 - ss(0.012, 0.022, Math.abs(a - 0.07 - 0.05 * tri(vv)));
  const s = vv - a * 1.5 - 0.35 * tri(a * 7), cut = (1 - ss(0.07, 0.11, Math.abs(s - Math.floor(s) - 0.5))) * ss(0.12, 0.15, a) * (1 - ss(0.4, 0.46, a));
  const groove = Math.max(zig, cut), wall = ss(0.46, 0.52, a), rib = wall * (0.5 + 0.5 * Math.sin(a * 150)), dust = pf(u, v, 12, 4, 3, 251) * (0.35 + 0.65 * wall), grit = pn(u * 200, v * 60, 200, 60, 253);
  const k = (0.9 + 0.2 * grit) * (1 - 0.55 * groove);
  o.r = mix(40, 96, dust * 0.55) * k; o.g = mix(39, 92, dust * 0.55) * k; o.b = mix(41, 86, dust * 0.55) * k;
  o.h = (-1.6 * groove + 0.12 * rib + 0.08 * grit) * 1e-3; o.ro = 0.78 + 0.16 * dust;
}]);
