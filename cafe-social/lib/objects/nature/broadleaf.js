import * as THREE from 'three';
import { Builder, isFine } from '../../core/builder.js';
import { foliageMesh } from '../../core/foliage.js';
import { makeRng, fbm, vnoise, clamp, sstep } from '../../core/random.js';
import { grow, limb, radiusAt, treeGeometry, swayVertex, leafMaterial, WIND } from './eucalyptus-fine.js';

// The broadleaf trees of a meadow: an oak that spreads wide, a lime with a tall round crown, a slim birch.
//
//   broadleafStand(mats, places, { detail, seed })   trees at places [{ x, y, z, kind, s, yaw, far }]; update(t) moves them
//
// Simple: a trunk with limbs under lumps of leaves. Detailed: limbs, boughs and twigs with single leaves, a few different
// trees of each kind, each drawn at all its places at once; places with far: 1 or 2 (a wood on a hill) get a form with fewer, larger leaves.

// H height, r trunk radius, bole: the share of the height clear of limbs, w: the crown's half width as a share of the
// height, limbs, lift: how steeply the limbs rise (0 level), droop: how far the twigs hang, bark and leaf colours
const KIND = {
  oak: { H: 10.5, r: 0.36, bole: 0.2, w: 0.52, limbs: 12, lift: 0.42, droop: 0.1, bark: ['#8b7a66', '#6a5a4a', '#a09684'], leaf: ['#4d6b2c', '#5d7a33', '#3f5c28', '#6c8438'], keys: ['leafOak', 'leafOak2'] },
  lime: { H: 12, r: 0.3, bole: 0.2, w: 0.37, limbs: 15, lift: 0.62, droop: 0.16, bark: ['#7d7263', '#5f564a', '#938a7a'], leaf: ['#5c8236', '#6c9140', '#4c7030', '#7c9d48'], keys: ['leafOak', 'leafOak'] },
  birch: { H: 12.5, r: 0.15, bole: 0.26, w: 0.23, limbs: 16, lift: 0.75, droop: 0.55, bark: ['#e6e2d8', '#d2cdc2', '#3a3632'], leaf: ['#7a9a42', '#8aa84e', '#6a8a3a', '#97b058'], keys: ['leafOak', 'leafEuc'] },
};
export const BROADLEAF = Object.keys(KIND);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);

/** The half width of a crown at height y, as a share of its widest. */
const envelope = (K, H, y) => { const k = clamp((y / H - K.bole * 0.8) / (1 - K.bole * 0.8), 0, 1); return Math.pow(Math.sin(Math.PI * Math.pow(k, 0.72)), 0.62); };

// ------------------------------------------------------------------------------------------------------- detailed

function skeleton(kind, seed) {
  const K = KIND[kind], { rnd, R } = makeRng(seed * 6353 + BROADLEAF.indexOf(kind) * 977 + 5), H = K.H * R(0.92, 1.08), W = H * K.w, limbs = [], anchors = [];
  const la = R(0, 6.283), trunk = limb(grow(R, V(0, -0.3, 0), V(Math.cos(la) * 0.06, 1, Math.sin(la) * 0.06), H * 0.94, 12, { wander: kind === 'oak' ? 0.075 : 0.035, lift: 0.05 }), { level: 0, r0: K.r * 1.1, r1: 0.02, pw: 0.85, flare: 0.55 });
  limbs.push(trunk);
  const cy = H * (K.bole + 1) * 0.5, hang = (L, k, size) => { const p = L.curve.getPoint(k); anchors.push({ p, t: L.curve.getTangent(k), size, w: L.w0[0] + (L.w1[0] - L.w0[0]) * k * k }); };
  const az0 = R(0, 6.283);
  for (let i = 0; i < K.limbs; i++) {
    const f = (i + R(0.2, 0.8)) / K.limbs, k = K.bole + 0.06 + (0.9 - K.bole) * Math.pow(f, 1.15), pb = trunk.curve.getPoint(k), az = az0 + i * 2.39996 + R(-0.35, 0.35);
    // a limb reaches for the crown's edge at the height it will come out
    const y1 = Math.min(H * 0.99, pb.y + W * K.lift * R(0.6, 1.2) * (1 - 0.35 * f)), out = Math.max(0.35, W * envelope(K, H, y1) * R(0.72, 0.95)), end = V(pb.x + Math.cos(az) * out, y1, pb.z + Math.sin(az) * out);
    const len = end.distanceTo(pb), dir = end.sub(pb).normalize(), L = limb(grow(R, pb, dir, len, 6, { wander: 0.1, lift: 0.04, droop: 0.05 }), { level: 1, r0: clamp(radiusAt(trunk, k) * R(0.45, 0.62), 0.018, 0.2), r1: 0.012, pw: 0.9, w0: [0, 0], w1: [0.02 * len, 0.15] });
    limbs.push(L);
    for (let j = 0, m = clamp(Math.round(len * 1.9), 4, 9); j < m; j++) {
      const k2 = 0.22 + 0.76 * (j + R(0.1, 0.9)) / m, d = L.curve.getTangent(k2).applyAxisAngle(UP, (j % 2 ? -1 : 1) * R(0.5, 1.15)); d.y += R(-0.15, 0.6);
      const a = L.w1[0] * k2 * k2, l2 = Math.max(0.5, len * R(0.28, 0.46) * (1.2 - 0.6 * k2)), B2 = limb(grow(R, L.curve.getPoint(k2), d, l2, 4, { wander: 0.14, droop: K.droop * 0.35 }), { level: 2, r0: Math.max(0.008, radiusAt(L, k2) * 0.5), r1: 0.004, w0: [a, 0.1], w1: [a + 0.02 * l2, 0.3] });
      limbs.push(B2);
      for (let q = 0, c = clamp(Math.round(l2 * 4.2), 3, 7); q < c; q++) {
        const k3 = 0.2 + 0.8 * (q + R(0.1, 0.9)) / c, e = B2.curve.getTangent(k3).applyAxisAngle(UP, (q % 2 ? -1 : 1) * R(0.4, 1.3)); e.y += R(-0.3, 0.5) - K.droop;
        const w = B2.w0[0] + (B2.w1[0] - B2.w0[0]) * k3 * k3, T = limb(grow(R, B2.curve.getPoint(k3), e, R(0.35, 0.75), 3, { wander: 0.18, droop: K.droop }), { level: 3, r0: 0.0055, r1: 0.002, w0: [w, 0.3], w1: [w + 0.01, 0.6] });
        limbs.push(T); hang(T, 0.45, 0.9); hang(T, 0.8, 1); hang(T, 1, 1.1);
      }
      hang(B2, 1, 1.1);
    }
  }
  for (let q = 0; q < 6; q++) anchors.push({ p: trunk.curve.getPoint(0.86 + 0.028 * q), t: UP.clone(), size: 1.1, w: 0.02 });
  return { K, H, W, cy, limbs, anchors, seed, rnd };
}

const _c = new THREE.Color(), _d = new THREE.Color();
/** The wood as one geometry: the trunk alone, or the limbs, boughs and twigs. far: no twigs and fewer sides. */
function wood(sk, mats, upper, far) {
  const pos = [], nor = [], uv = [], col = [], sw = [], idx = [], T = V(), N = V(), Q = V(), c = V(), d = V(), bark = sk.K.bark.map(h => new THREE.Color(h)), birch = sk.K === KIND.birch, so = sk.seed * 3.1;
  for (const L of sk.limbs) {
    if ((L.level > 0) !== upper || (far && L.level > 1)) continue;
    const radial = [far ? 8 : 18, far ? 4 : 8, 5, 3][L.level], n = L.n * [far ? 1 : 4, far ? 1 : 2, 1, 1][L.level], v0 = pos.length / 3, seg = L.curve.getLength() / n, U = Math.max(1, Math.round(6.283 * L.r0 / 0.5)) * 0.5;
    L.curve.getTangent(0, T); N.set(1, 0, 0).addScaledVector(T, -T.x).normalize();
    for (let i = 0; i <= n; i++) {
      const k = i / n; L.curve.getPoint(k, c); L.curve.getTangent(k, T); N.addScaledVector(T, -N.dot(T)).normalize(); Q.crossVectors(T, N);
      const r = radiusAt(L, k), fl = L.flare ? L.flare * Math.pow(clamp(1 - c.y / 0.9, 0, 1.3), 2) : 0, w = L.w0 ? [L.w0[0] + (L.w1[0] - L.w0[0]) * k * k, L.w0[1] + (L.w1[1] - L.w0[1]) * k * k] : [0, 0];
      for (let j = 0; j <= radial; j++) {
        const a = j / radial * 6.283, rr = r * (1 + fl * (1 + 0.45 * Math.sin(4 * a + so) + 0.2 * Math.sin(7 * a + so * 2)) + (L.level === 0 ? 0.05 * Math.sin(3 * a + c.y * 0.9 + so) : 0));
        d.copy(N).multiplyScalar(Math.cos(a)).addScaledVector(Q, Math.sin(a)); pos.push(c.x + d.x * rr, c.y + d.y * rr, c.z + d.z * rr); nor.push(d.x, d.y, d.z); uv.push(j / radial * U, i * seg);
        const m = fbm(Math.cos(a) * 1.4 + so, c.y * 0.6 + Math.sin(a) * 1.4), scar = birch ? sstep(0.6, 0.72, vnoise(Math.cos(a) * 1.2 + so, c.y * 5.5)) * (L.level ? 0 : 1) + sstep(1.1, 0.1, c.y) * 0.7 * (L.level ? 0 : 1) : 0;
        if (mats.real) { _c.copy(bark[0]).lerp(bark[1], sstep(0.45, 0.7, m)).lerp(bark[2], birch ? Math.min(1, scar) : sstep(0.5, 0.28, m) * 0.7); if (birch && r < 0.035) _c.lerp(_d.set('#6b4a3a'), 0.8); }
        else if (birch) _c.setRGB(1, 1, 1).lerp(_d.set('#4a4048'), Math.min(1, scar) * 0.85); else _c.setScalar(0.86 + 0.26 * m);
        col.push(_c.r, _c.g, _c.b); sw.push(...w);
      }
      if (i) for (let j = 0; j < radial; j++) { const a = v0 + (i - 1) * (radial + 1) + j, b = a + radial + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    }
  }
  return treeGeometry({ position: [pos, 3], normal: [nor, 3], uv: [uv, 2], color: [col, 3], aSway: [sw, 2] }, idx);
}

/** The leaves as one geometry, in clusters at the twigs, shaded as part of a rounded crown. far: a quarter of them, larger. */
function leaves(sk, mats, far) {
  const { K, H, W, cy } = sk, { rnd, R } = makeRng(sk.seed * 7687 + 11), pos = [], nor = [], col = [], sw = [], idx = [], real = mats.real, own = real ? K.leaf.map(h => new THREE.Color(h)) : K.keys.map(k => mats.color(k));
  const small = K === KIND.birch ? 0.72 : 1, d = V(), s = V(), f = V(), o = V(), b = V(), p = V(), per = [16, 2.6, 0.6][+far], big = [0.86, 2, 3.8][+far];
  for (const A of sk.anchors) {
    o.set(A.p.x / W, (A.p.y - cy) / (H * 0.42), A.p.z / W); const depth = clamp(o.length(), 0, 1); o.addScaledVector(UP, 0.35).normalize();
    for (let i = 0, n = Math.floor(per * A.size + rnd()); i < n; i++) {
      b.copy(A.p); b.x += R(-0.2, 0.2); b.y += R(-0.16, 0.16); b.z += R(-0.2, 0.2);
      d.set(R(-1, 1), R(-0.9, 0.35) - K.droop, R(-1, 1)).addScaledVector(A.t, 0.5).normalize(); s.set(R(-1, 1), R(-0.4, 0.4), R(-1, 1)); s.addScaledVector(d, -s.dot(d)).normalize(); f.crossVectors(d, s); if (f.dot(o) < 0) f.negate();
      const len = R(0.13, 0.21) * small * big, wd = len * R(0.56, 0.72), nx = o.x * 0.9 + f.x * 0.5, ny = o.y * 0.9 + f.y * 0.5, nz = o.z * 0.9 + f.z * 0.5, v = pos.length / 3;
      _c.copy(own[Math.floor(rnd() * own.length)]); if (real && rnd() < 0.03) _c.set('#a89a3e'); _c.multiplyScalar(R(0.84, 1.16) * (0.62 + 0.42 * depth));      // darker inside the crown
      for (const [t, side, k] of [[0, 0, 0.85], [0.42, -0.5, 1], [0.42, 0.5, 1], [1, 0, 1.08]]) { p.copy(b).addScaledVector(d, len * t).addScaledVector(s, side * wd).addScaledVector(f, side ? 0.12 * len : 0); pos.push(p.x, p.y, p.z); nor.push(nx, ny, nz); col.push(_c.r * k, _c.g * k, _c.b * k); sw.push(A.w, 0.35 + 0.5 * t); }
      idx.push(v, v + 1, v + 2, v + 2, v + 1, v + 3);
    }
  }
  return treeGeometry({ position: [pos, 3], normal: [nor, 3], color: [col, 3], aSway: [sw, 2] }, idx);
}

const CACHE = new Map();
/** The geometries of one detailed tree, { trunk, limbs, leaves, H }; cached, so asking again costs nothing. */
export function broadleafTree(mats, kind, seed, far = 0) {
  const key = `${mats.real ? 'r' : 'd' + mats.si}|${kind}|${seed}|${far}`; if (CACHE.has(key)) return CACHE.get(key);
  const sk = skeleton(kind, seed), t = { H: sk.H, stem: sk.limbs[0], trunk: wood(sk, mats, false, far), limbs: wood(sk, mats, true, far), leaves: leaves(sk, mats, far) };
  CACHE.set(key, t); return t;
}
const LIMB = new WeakMap();
function limbMaterial(mats) {
  if (!LIMB.has(mats)) { const m = mats.get(mats.real ? 'trunkOak' : 'white', { vertexColors: true }).clone(); if (!mats.real) m.color.copy(mats.color('trunkOak')); m.onBeforeCompile = swayVertex; m.customProgramCacheKey = () => 'broadleaf-limb'; LIMB.set(mats, m); }
  return LIMB.get(mats);
}

// --------------------------------------------------------------------------------------------------------- simple

function simpleTrunk(q, i, seed) {
  const K = KIND[q.kind], rng = makeRng(seed * 311 + i * 53 + 7), H = K.H * (q.s ?? 1), y = q.y ?? 0, la = rng.R(0, 6.283), lean = 0.03 * H, r = K.r * (q.s ?? 1);
  const path = k => [q.x + Math.cos(la) * lean * k * k, y - 0.3 + H * 0.9 * k, q.z + Math.sin(la) * lean * k * k];
  return { K, R: rng.R, H, r, la, y, path, at: h => ({ p: V(...path((h + 0.3) / (H * 0.9))), r: r * 0.95 }) };
}
function simpleTree(B, blobs, q, i, seed) {
  const { K, R, H, r, la, y, path: at } = simpleTrunk(q, i, seed), W = H * K.w, key = q.kind === 'birch' ? 'trunkEuc' : 'trunkOak';
  B.tube(key, [0, 0.06, 0.25, 0.5, 0.8].map(at), [r * 1.6, r * 1.08, r * 0.92, r * 0.6, r * 0.25], q.far ? 6 : 10);
  const n = q.far ? 7 : 17, tone = R(0.92, 1.08);
  for (let j = 0; j < n; j++) {
    const f = (j + 0.5) / n, yy = H * (K.bole + 0.33 + (0.62 - K.bole) * f), a = j * 2.39996 + la, e = envelope(K, H, yy), size = W * (q.far ? 0.62 : 0.44) * R(0.85, 1.15) * (0.7 + 0.4 * e), out = Math.max(0, W * e - size * 0.62), x = q.x + Math.cos(a) * out, z = q.z + Math.sin(a) * out;
    if (!q.far && j < 7) B.cyl(key, at(K.bole + 0.05 * j), [x, y + yy - size * 0.2, z], r * 0.3, r * 0.1, 6);
    blobs.push({ x, y: y + yy, z, sx: size, sy: size * 0.76, sz: size, rot: R(0, 6), key: K.keys[j % 2], tone: tone * (0.86 + 0.22 * f), sway: q.far ? 0 : 0.5 * f });
  }
  if (!q.far) blobs.push({ x: q.x, y: y + H * 0.62, z: q.z, sx: W * 0.6, sy: H * 0.24, sz: W * 0.6, rot: 0, key: K.keys[1], tone: tone * 0.86, sway: 0.2 });
}

/** Trees at places [{ x, y, z, kind, s, yaw, far }]; group.userData.update(t) moves them in the wind. variants: different trees of each kind.
 * group.userData.trunkAt(i, h) is where the i-th tree's trunk is at height h, { p, r }: to tie something to it. */
export function broadleafStand(mats, places, { detail = 'auto', seed = 1, variants = 2 } = {}) {
  const g = new THREE.Group();
  if (!isFine(mats, detail)) {
    const B = new Builder(), near = [], far = []; places.forEach((q, i) => simpleTree(B, q.far ? far : near, q, i, seed)); B.build(g, mats);
    const moving = near.length ? foliageMesh(near, mats) : null; if (moving) g.add(moving); if (far.length) g.add(foliageMesh(far, mats));
    g.userData.update = t => moving?.userData.sway(t);
    g.userData.trunkAt = (i, h) => simpleTrunk(places[i], i, seed).at(h);
    return g;
  }
  const lots = new Map(), m = new THREE.Matrix4(), rot = new THREE.Quaternion(), one = V(), c = new THREE.Color();
  places.forEach((q, i) => { const v = seed + i % variants, id = `${q.kind}|${v}|${+(q.far || 0)}`; (lots.get(id) || lots.set(id, { q, v, at: [] }).get(id)).at.push(q); });
  const bark = mats.get(mats.real ? 'trunkOak' : 'trunkOak', { vertexColors: true }), pale = mats.real ? bark : mats.get('trunkEuc', { vertexColors: true });
  for (const { q, v, at } of lots.values()) {
    const t = broadleafTree(mats, q.kind, v, +(q.far || 0));
    for (const [name, geo, mat] of [['trunk', t.trunk, q.kind === 'birch' ? pale : bark], ['limbs', t.limbs, limbMaterial(mats)], ['leaves', t.leaves, leafMaterial(mats)]]) {
      const im = new THREE.InstancedMesh(geo, mat, at.length); im.name = name; im.castShadow = im.receiveShadow = true;
      at.forEach((p, i) => { im.setMatrixAt(i, m.compose(V(p.x, p.y ?? 0, p.z), rot.setFromAxisAngle(UP, p.yaw ?? 0), one.setScalar(p.s ?? 1))); if (name === 'leaves') im.setColorAt(i, c.setScalar(0.9 + 0.2 * vnoise(p.x * 1.7, p.z * 1.7))); });
      if (name !== 'trunk') im.userData.noOutline = im.userData.noCrease = im.userData.noAO = true;       // what moves in the wind draws no lines
      g.add(im);
    }
  }
  g.userData.update = t => { WIND.value = t; };
  g.userData.trunkAt = (i, h) => {
    const q = places[i], s = q.s ?? 1, { stem } = broadleafTree(mats, q.kind, seed + i % variants, +(q.far || 0)); let k = 0; while (k < 1 && stem.curve.getPoint(k).y * s < h) k += 0.01;
    return { p: stem.curve.getPoint(k).multiplyScalar(s).applyAxisAngle(UP, q.yaw ?? 0).add(V(q.x, q.y ?? 0, q.z)), r: radiusAt(stem, k) * s };
  };
  return g;
}

export default {
  id: 'broadleaf-tree', name: 'Meadow tree', category: 'Meadow',
  description: 'The trees that stand in a meadow: a wide oak, a round lime or a slim birch. Detailed: limbs, boughs and twigs with single leaves that move in the wind.',
  params: {
    kind: { value: 'oak', options: BROADLEAF, label: 'Kind' },
    size: { value: 1, min: 0.4, max: 1.5, step: 0.05, label: 'Size' },
    seed: { value: 1, min: 1, max: 999, step: 1, label: 'Seed' },
  },
  lineup: false,
  create: (p, { mats, detail }) => broadleafStand(mats, [{ x: 0, y: 0, z: 0, kind: p.kind, s: p.size }], { detail, seed: p.seed }),
};
