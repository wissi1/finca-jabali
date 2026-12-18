import * as THREE from 'three';
import { makeRng } from '../../core/random.js';

// Stones built in detail: each one its own shape, broken along a few planes and worn round at the edges, with the
// marks of what it is made of: granite rounded into a block, limestone sharp and pitted, sandstone in beds that weather
// back one by one, slate split into thin plates, basalt in dark broken chunks, river stones worn smooth, and the split
// dark diabase laid on a sauna stove.
//
// A stone is a sphere pushed in and out along each direction: an ellipsoid, cut by the planes it broke along (their edges
// worn round), roughened with noise, and for layered stone notched where its beds meet. The shape is in metres, so the
// drawn and Realistic surfaces sit on it at their true size.

/** The kinds of stone: name, the palette keys a stone of it may get, and its shape. Sizes are fractions of its size s. */
export const STONES = {
  field: { name: 'Field stone', keys: ['fieldstone'], cuts: [5, 8], cut: [0.55, 0.85], round: 0.1, bump: 0.08, freq: 2.3 },
  granite: { name: 'Granite', keys: ['granite'], cuts: [4, 6], cut: [0.72, 0.92], round: 0.34, bump: 0.05, freq: 1.7, ax: [1.05, 0.9, 1] },
  limestone: { name: 'Limestone', keys: ['limestone'], cuts: [6, 10], cut: [0.5, 0.8], round: 0.05, bump: 0.06, freq: 2.8, pits: 0.035 },
  sandstone: { name: 'Sandstone', keys: ['sandstone'], cuts: [4, 6], cut: [0.62, 0.9], round: 0.16, bump: 0.035, freq: 2, layer: 0.2, ledge: 0.12, recess: 0.1 },
  slate: { name: 'Slate', keys: ['slatestone'], cuts: [5, 8], cut: [0.5, 0.85], round: 0.03, bump: 0.02, freq: 3, layer: 0.055, ledge: 0.05, recess: 0.12, ax: [1.25, 0.42, 1.05], side: true },
  basalt: { name: 'Basalt', keys: ['basalt'], cuts: [7, 10], cut: [0.55, 0.78], round: 0.06, bump: 0.035, freq: 2.5, pits: 0.012 },
  sauna: { name: 'Sauna stone', keys: ['diabase'], cuts: [5, 8], cut: [0.52, 0.8], round: 0.2, bump: 0.035, freq: 2.2, ax: [1.1, 0.78, 0.95] },   // split diabase, edges worn round by heat
  river: { name: 'River stone', keys: ['cobble', 'cobble', 'cobbledark', 'quartz'], cuts: [0, 2], cut: [0.82, 0.95], round: 0.5, bump: 0.015, freq: 1.5, ax: [1.1, 0.62, 0.9] },
};
export const STONE_KINDS = Object.keys(STONES);

/** The kind of stone a name stands for; an unknown name is taken as a palette key, drawn as field stone. */
export const stoneKind = kind => STONES[kind] || { ...STONES.field, keys: [kind] };

/** A seeded generator for one stone, from where it lies: the same stone at the same place, whatever else is drawn. */
export const stoneRng = (x, y, z, seed = 0) => makeRng((Math.round(x * 997) * 73856093) ^ (Math.round(z * 991) * 19349663) ^ (Math.round(y * 983) * 83492791) ^ seed);

// value noise in three dimensions
const h3 = (x, y, z) => { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1440662683)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function n3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), u = x - xi, v = y - yi, w = z - zi;
  const a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), c = w * w * (3 - 2 * w), L = (p, q, t) => p + (q - p) * t;
  return L(L(L(h3(xi, yi, zi), h3(xi + 1, yi, zi), a), L(h3(xi, yi + 1, zi), h3(xi + 1, yi + 1, zi), a), b),
    L(L(h3(xi, yi, zi + 1), h3(xi + 1, yi, zi + 1), a), L(h3(xi, yi + 1, zi + 1), h3(xi + 1, yi + 1, zi + 1), a), b), c);
}
const f3 = (x, y, z) => n3(x, y, z) * 0.55 + n3(x * 2.1 + 17, y * 2.1 + 3, z * 2.1 + 9) * 0.3 + n3(x * 4.3 + 5, y * 4.3 + 11, z * 4.3 + 23) * 0.15;
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const smin = (a, b, k) => { if (k <= 0) return Math.min(a, b); const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

// a unit sphere as shared corners and triangles, one per level of subdivision
const spheres = new Map();
function sphere(detail) {
  if (spheres.has(detail)) return spheres.get(detail);
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, seen = new Map(), pos = [], idx = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = Math.round(x * 1e5) + ',' + Math.round(y * 1e5) + ',' + Math.round(z * 1e5);
    let j = seen.get(k); if (j === undefined) { j = pos.length / 3; seen.set(k, j); pos.push(x, y, z); }
    idx.push(j);
  }
  g.dispose();
  const s = { pos: new Float32Array(pos), idx }; spheres.set(detail, s);
  return s;
}

/**
 * One stone's shape, centred on the origin: half sizes ax = [x, y, z] in metres, of the kind K (from STONES), with the
 * random numbers of rng. res: how finely it is divided (1 for a stone looked at, less for many seen from further away).
 * Returns { geometry, moss } where moss(amount) gives a thin cover of moss on its upper faces, or null.
 */
export function stoneGeometry(K, rng, ax, { res = 1 } = {}) {
  const { rnd, R } = rng, s = Math.max(...ax), detail = Math.max(1, Math.min(10, Math.floor(s * 13 * res + 1)));
  const planes = [], nCut = Math.round(R(K.cuts[0], K.cuts[1] + 0.99) - 0.49);
  for (let i = 0; i < nCut; i++) {
    let x = R(-1, 1), y = K.side ? R(-0.25, 0.25) : R(-1, 1), z = R(-1, 1); const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
    const re = 1 / Math.hypot(x / ax[0], y / ax[1], z / ax[2]);           // the ellipsoid's reach that way
    planes.push([x, y, z, re * R(K.cut[0], K.cut[1])]);
  }
  // beds of layered stone, tilted a little; each bed weathers back by its own amount
  const tilt = new THREE.Vector3(R(-0.25, 0.25), 1, R(-0.25, 0.25)).normalize(), bed = (K.layer || 0) * s, phase = rnd(), o = rnd() * 50;
  const sp = sphere(detail), n = sp.pos.length / 3, pos = new Float32Array(n * 3), k = K.round * s;
  for (let i = 0; i < n; i++) {
    const ux = sp.pos[i * 3], uy = sp.pos[i * 3 + 1], uz = sp.pos[i * 3 + 2];
    let r = 1 / Math.hypot(ux / ax[0], uy / ax[1], uz / ax[2]);
    for (const [px, py, pz, d] of planes) { const c = ux * px + uy * py + uz * pz; if (c > 0.05) r = smin(r, d / c, k); }
    const x = ux * r, y = uy * r, z = uz * r, f = K.freq / s;
    r += s * K.bump * (f3(x * f + o, y * f, z * f) - 0.5) + s * K.bump * 0.3 * (n3(x * f * 5 + o, y * f * 5, z * f * 5) - 0.5);
    if (K.pits) r -= s * K.pits * ss(0.62, 0.8, n3(x * f * 9 - o, y * f * 9, z * f * 9));
    if (bed) {
      const t = (x * tilt.x + y * tilt.y + z * tilt.z) / bed + phase + 0.25 * (n3(x * f * 2, y * f * 2 + o, z * f * 2) - 0.5), b = Math.floor(t), e = Math.min(t - b, b + 1 - t);
      const side = 1 - uy * uy;                                            // beds show on the sides, not on top
      r *= 1 - side * (K.ledge * (1 - ss(0, 0.22, e)) + K.recess * h3(b, 7, 3));
    }
    pos[i * 3] = ux * r; pos[i * 3 + 1] = uy * r; pos[i * 3 + 2] = uz * r;
  }
  const uv = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { uv[i * 2] = pos[i * 3] + pos[i * 3 + 2]; uv[i * 2 + 1] = pos[i * 3 + 1]; }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setIndex(sp.idx); geometry.computeVertexNormals();
  const moss = amount => {
    if (!(amount > 0)) return null;
    // where moss grows: on faces turned up, in patches; its cover dips into the stone at the patch's edge, so the edge runs
    // smoothly across the triangles instead of along them
    const nr = geometry.attributes.normal.array, m = new Float32Array(n), f = 3.2 / s, th = 0.78 - 0.42 * amount;
    for (let i = 0; i < n; i++) m[i] = ss(0.15, 0.7, nr[i * 3 + 1]) * ss(th, th + 0.16, f3(pos[i * 3] * f + o, pos[i * 3 + 1] * f, pos[i * 3 + 2] * f) + 0.12 * nr[i * 3 + 1]);
    const idx = []; for (let i = 0; i < sp.idx.length; i += 3) { const a = sp.idx[i], b = sp.idx[i + 1], c = sp.idx[i + 2]; if (Math.max(m[a], m[b], m[c]) > 0.5) idx.push(a, b, c); }
    if (!idx.length) return null;
    const mp = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const t = Math.max(-0.006, 0.018 * (m[i] - 0.5) + (m[i] > 0.5 ? 0.004 * m[i] : 0)); for (let j = 0; j < 3; j++) mp[i * 3 + j] = pos[i * 3 + j] + nr[i * 3 + j] * t; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(mp, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  };
  return { geometry, moss };
}

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);

/**
 * A stone built in detail at c = [x, y, z] (its centre), half sizes ax, of a kind (a name from STONES).
 * rng: its own random numbers (stoneRng(x, y, z) keeps it the same where it lies); tilt: how far it may lean (radians);
 * moss: 0..1, how much of its top is mossed over; res: how finely it is divided; yaw: which way its length (x) runs,
 * give or take a little (random if not given). wet: the level of the water it stands in; B.wet (see wetStones) then keeps
 * the part of it near that level, to be drawn dark and wet.
 */
export function fineStone(B, kind, c, ax, { rng = stoneRng(...c), tilt = 0.2, moss = 0, res = 1, key, yaw, wet } = {}) {
  const K = stoneKind(kind), k = key || K.keys[(rng.rnd() * K.keys.length) | 0];
  const { geometry, moss: cover } = stoneGeometry(K, rng, ax, { res });
  const turn = rng.rnd() * Math.PI * 2;
  E.set(rng.R(-tilt, tilt), yaw === undefined ? turn : yaw + (turn / Math.PI - 1) * 0.12, rng.R(-tilt, tilt), 'YXZ'); Q.setFromEuler(E);
  M.compose(P.set(c[0], c[1], c[2]), Q, ONE);
  B.geo(k, geometry, M);
  if (wet !== undefined && B.wet) {
    const m = B.m ? B.m.clone().multiply(M) : M, pa = geometry.attributes.position, na = geometry.attributes.normal, ix = geometry.index.array, n = pa.count, wp = new Float32Array(n * 3), top = wet + 0.26;
    for (let i = 0; i < n; i++) { P.fromBufferAttribute(pa, i).applyMatrix4(m); wp[i * 3] = P.x; wp[i * 3 + 1] = P.y; wp[i * 3 + 2] = P.z; }
    for (let i = 0; i < ix.length; i += 3) {
      const a = ix[i], b = ix[i + 1], d = ix[i + 2]; if (Math.min(wp[a * 3 + 1], wp[b * 3 + 1], wp[d * 3 + 1]) > top) continue;
      for (const v of [a, b, d]) { B.wet.pos.push(wp[v * 3], wp[v * 3 + 1], wp[v * 3 + 2]); P.fromBufferAttribute(na, v).transformDirection(m); B.wet.nor.push(P.x, P.y, P.z); B.wet.wl.push(wet); }
    }
  }
  geometry.dispose();
  const mg = cover(moss); if (mg) { B.geo('moss', mg, M); mg.dispose(); }
}

/**
 * Stones standing in water are dark and wet from the water up to a hand's width or two above it. Before laying them, call
 * wetStones(B): the stones laid with a `wet` level are then kept, and the function it returns gives one mesh with the dark
 * wet film over all of them (or null if there are none). The film fades out upwards along an uneven line.
 */
export function wetStones(B) {
  const W = B.wet = { pos: [], nor: [], wl: [] };
  return () => {
    B.wet = null; if (!W.pos.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(W.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(W.nor, 3)); g.setAttribute('aWl', new THREE.Float32BufferAttribute(W.wl, 1));
    const mat = new THREE.MeshStandardMaterial({ color: '#17140f', roughness: 0.14, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    mat.onBeforeCompile = sh => {
      sh.vertexShader = 'attribute float aWl; varying float vWl; varying vec3 vWp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vWl = aWl; vWp = position;');
      sh.fragmentShader = `varying float vWl; varying vec3 vWp;
        float wHs(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float wVn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(wHs(i), wHs(i + vec2(1, 0)), f.x), mix(wHs(i + vec2(0, 1)), wHs(i + vec2(1, 1)), f.x), f.y); }\n` + sh.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
        float wEdge = 0.04 + 0.1 * wVn(vWp.xz * 6.0 + vWp.y * 3.0) + 0.03 * wVn(vWp.xz * 27.0);
        diffuseColor.a = 0.72 * (1.0 - smoothstep(wEdge, wEdge + 0.05, vWp.y - vWl));
        if (diffuseColor.a < 0.01) discard;`);
    };
    mat.customProgramCacheKey = () => 'wet-stones';
    const m = new THREE.Mesh(g, mat); m.name = 'wet stones'; m.renderOrder = -1; m.receiveShadow = true; m.userData.noOutline = true; m.userData.noCrease = true;
    return m;
  };
}
