import * as THREE from 'three';
import { makeRng, fbm, vnoise, clamp, sstep } from '../../core/random.js';
import { finish } from '../../core/steps.js';

// A eucalyptus in detail (Eucalyptus globulus, the blue gum of the Galician plantations): a tall pale trunk whose bark comes
// away in long strips, a dark rough stocking at its foot, limbs that rise and thin twigs that droop, and long sickle leaves
// hanging from the twig ends. Leaves come loose in the gusts, flutter down and stay on the ground with the litter.
//
//   eucalyptusTree(mats, { shape, seed })      the geometries of one tree (cached): trunk, limbs and leaves, each near and far
//   eucalyptusForest(mats, places, options)    trees at places, with bark and leaf litter and falling leaves; update(t) moves it
//
// The trunk stands still; limbs, twigs and leaves move in the wind, in the shader, from one clock (the time last passed to an
// update), so trees built apart still move together. The trunk keeps its outline, crease lines and contact shading that way.

export const EUC_SHAPES = ['tall', 'slender', 'forked', 'leaning', 'coppice', 'old'];
// H height (m), r trunk radius at breast height, bole: the share of the height that is clear of limbs, lean: how far the top
// stands off the foot (m), limbs per stem, len: a low limb's length as a share of the height, strips of loose bark,
// stock: how high the rough dark bark reaches (m), fork: where the trunk divides, stems: from one stool (cut and regrown)
const SHAPE = {
  tall: { H: 21, r: 0.2, bole: 0.47, lean: 0.5, limbs: 17, len: 0.22, strips: 11, stock: 1.6 },
  slender: { H: 13.5, r: 0.085, bole: 0.42, lean: 0.5, limbs: 11, len: 0.2, strips: 4, stock: 0.5 },
  forked: { H: 19, r: 0.22, bole: 0.3, lean: 0.4, limbs: 11, len: 0.2, strips: 10, stock: 1.8, fork: 0.38 },
  leaning: { H: 17, r: 0.17, bole: 0.46, lean: 2.6, limbs: 13, len: 0.21, strips: 8, stock: 1.3 },
  coppice: { H: 15, r: 0.1, bole: 0.4, lean: 1.0, limbs: 8, len: 0.18, strips: 3, stock: 0.6, stems: 3 },
  old: { H: 24, r: 0.4, bole: 0.3, lean: 0.7, limbs: 20, len: 0.3, strips: 16, stock: 3.4 },
};
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const lin = hex => new THREE.Color(hex);
const TIME = { value: 0 };

// ---------------------------------------------------------------------------------------------------- the tree's frame

/** A limb's midline grown step by step: it wanders, bends up towards the light (lift) and sags towards its thin end (droop). */
function grow(R, start, dir, len, steps, { wander = 0.04, lift = 0, droop = 0 } = {}) {
  const pts = [start.clone()], d = dir.clone().normalize(), p = start.clone();
  for (let i = 1; i <= steps; i++) {
    const k = i / steps;
    d.x += R(-wander, wander); d.z += R(-wander, wander); d.y += lift * (1 - 0.5 * k) - droop * k * k; d.normalize();
    p.addScaledVector(d, len / steps); pts.push(p.clone());
  }
  return pts;
}
const limb = (pts, o) => ({ curve: new THREE.CatmullRomCurve3(pts, false, 'centripetal'), n: pts.length - 1, pw: 1, ...o });
const radiusAt = (L, k) => L.r1 + (L.r0 - L.r1) * Math.pow(1 - k, L.pw);

/** Stems, limbs, twigs, the places where leaves hang (anchors) and the loose strips of bark, for one shape and seed. */
function skeleton(shape, seed) {
  const S = SHAPE[shape] || SHAPE.tall, { rnd, R } = makeRng(seed * 7919 + EUC_SHAPES.indexOf(shape) * 131 + 17);
  const H = S.H * R(0.93, 1.07), amp = 0.016 * H, limbs = [], stems = [], anchors = [], strips = [];
  const la = R(0, 6.283), lean = S.lean * R(0.6, 1.15), tilt = lean / H * 1.9;
  const high = y => 0.3 + 0.7 * Math.pow(clamp(y / H, 0, 1), 1.5);
  const stem = (pts, o) => { const L = limb(pts, { level: 0, ...o }); limbs.push(L); stems.push(L); return L; };
  const r0 = S.r * 1.12;
  if (S.stems) {
    // a stool: the stump of a felled tree, and the stems that have grown from it since
    const n = S.stems + (rnd() < 0.4 ? 1 : 0), a0 = R(0, 6.283);
    limbs.push(limb([V(0, -0.3, 0), V(0, 0.05, 0), V(R(-0.03, 0.03), 0.32, R(-0.03, 0.03))], { level: 0, r0: S.r * 3.0, r1: S.r * 2.1, cap: true, stool: true, from: 2, stock: 9 }));
    for (let i = 0; i < n; i++) {
      const a = a0 + i / n * 6.283 + R(-0.3, 0.3), out = R(0.16, 0.3), h = H * (i ? R(0.72, 1) : 1);
      stem(grow(R, V(Math.cos(a) * S.r * 1.5, -0.25, Math.sin(a) * S.r * 1.5), V(Math.cos(a) * out, 1, Math.sin(a) * out), h + 0.25, 13, { wander: 0.035, lift: 0.05 }),
        { r0: r0 * R(0.8, 1.15), r1: 0.012, flare: 0.25, from: S.bole * R(0.85, 1.1), stock: S.stock * R(0.6, 1.3), H: h });
    }
  } else if (S.fork) {
    const fk = S.fork * R(0.9, 1.15), main = stem(grow(R, V(0, -0.3, 0), V(Math.cos(la) * tilt, 1, Math.sin(la) * tilt), H * fk + 0.3, 7, { wander: 0.03, lift: 0.04 }),
      { r0, r1: S.r * 0.86, pw: 0.8, flare: 0.5, from: 2, stock: S.stock });
    const top = main.curve.getPoint(1), td = main.curve.getTangent(1), fa = R(0, 6.283);
    [[1, 0.78, 0.26], [0.84, 0.64, -0.36]].forEach(([hk, rk, ang]) => {
      const d = td.clone().add(V(Math.cos(fa) * ang, 0, Math.sin(fa) * ang));
      stem(grow(R, top.clone().addScaledVector(td, -0.1), d, (H - top.y) * hk, 9, { wander: 0.04, lift: 0.045 }), { r0: main.r1 * rk, r1: 0.012, from: 0.14, stock: 0, H: top.y + (H - top.y) * hk });
    });
  } else {
    stem(grow(R, V(0, -0.3, 0), V(Math.cos(la) * tilt, 1, Math.sin(la) * tilt), H + 0.3, 14, { wander: 0.03, lift: lean > 2 ? 0.06 : 0.035 }),
      { r0, r1: 0.012, flare: shape === 'old' ? 0.7 : 0.45, from: S.bole * R(0.9, 1.1), stock: S.stock * R(0.7, 1.3) });
  }

  // limbs up each stem, more upright towards the top; boughs off them; twigs that droop from both, and leaves hanging at the twigs
  const horiz = a => V(Math.cos(a), 0, Math.sin(a));
  const swayOf = (L, k) => L.level === 0 ? [0, 0] : [L.w0[0] + (L.w1[0] - L.w0[0]) * k * k, L.w0[1] + (L.w1[1] - L.w0[1]) * k];
  const hang = (L, k, size, base) => { const p = L.curve.getPoint(k); anchors.push({ p, t: L.curve.getTangent(k), size, base, w: [swayOf(L, k)[0], 0.25] }); };
  const twigsOn = (P, plen, base, from) => {
    for (let q = 0, c = clamp(Math.round(plen * (1 - from) * 2.6) + 1, 2, 9); q < c; q++) {
      const k = from + (1 - from) * (q + R(0.1, 0.9)) / c, d = P.curve.getTangent(k).applyAxisAngle(UP, (rnd() < 0.5 ? -1 : 1) * R(0.4, 1.3)), a = swayOf(P, k), len = R(0.45, 1.05);
      d.y -= R(0.15, 0.8);
      const T = limb(grow(R, P.curve.getPoint(k), d, len, 3, { wander: 0.15, droop: 0.42 }), { level: 3, r0: Math.max(0.004, radiusAt(P, k) * 0.5), r1: 0.0025, w0: a, w1: [a[0] + amp * 0.06, 0.6], base });
      limbs.push(T);
      for (let u = 0, cc = Math.max(2, Math.round(len / 0.2)); u < cc; u++) hang(T, 0.25 + 0.75 * (u + rnd()) / cc, R(0.85, 1.2), base);
      hang(T, 1, 1.15, base);
    }
    hang(P, 1, 1.2, base);
  };
  for (const st of stems) {
    if (st.from > 1) continue;
    const n = Math.max(3, Math.round(S.limbs * R(0.85, 1.15))), az0 = R(0, 6.283);
    for (let i = 0; i < n; i++) {
      const kk = Math.pow((i + R(0.15, 0.85)) / n, 0.85), k = Math.min(0.975, st.from + (1 - st.from) * kk), pb = st.curve.getPoint(k), tb = st.curve.getTangent(k), rb = radiusAt(st, k);
      const th = 1.02 - 0.56 * kk + R(-0.12, 0.12), dir = tb.clone().multiplyScalar(Math.cos(th)).addScaledVector(horiz(az0 + i * 2.39996 + R(-0.45, 0.45)), Math.sin(th));
      const len = Math.max(0.6, H * S.len * (1.2 - 0.86 * kk) * R(0.75, 1.2)), lr = clamp(rb * R(0.36, 0.52), 0.011, 0.12);
      const L = limb(grow(R, pb, dir, len, 6, { wander: 0.09, lift: 0.05, droop: 0.1 }), { level: 1, r0: lr, r1: 0.007, w0: [0, 0], w1: [amp * high(pb.y) * Math.min(1.4, len / (H * 0.16)), 0.2], base: pb });
      limbs.push(L);
      if (rnd() < 0.3 && pb.y > 3) strips.push({ p: pb.clone().addScaledVector(dir.clone().normalize(), lr * 2), out: horiz(R(0, 6.283)), down: V(0, -1, 0), len: R(0.5, 1.7), w: R(0.02, 0.045), curl: R(0.05, 0.3), sway: [0, 0.5] });
      for (let j = 0, m = clamp(Math.round(len * 1.3) + 1, 2, 7); j < m; j++) {
        const k2 = 0.25 + 0.72 * (j + R(0.1, 0.9)) / m, d2 = L.curve.getTangent(k2).applyAxisAngle(UP, (j % 2 ? -1 : 1) * R(0.55, 1.2)), a = swayOf(L, k2);
        d2.y += R(-0.15, 0.3);
        const l2 = Math.max(0.5, len * R(0.3, 0.5) * (1.15 - 0.5 * k2));
        const Bg = limb(grow(R, L.curve.getPoint(k2), d2, l2, 4, { wander: 0.12, lift: 0.02, droop: 0.14 }), { level: 2, r0: Math.max(0.007, radiusAt(L, k2) * 0.6), r1: 0.004, w0: a, w1: [a[0] + amp * 0.12, 0.4], base: pb });
        limbs.push(Bg); twigsOn(Bg, l2, pb, 0.2);
      }
      twigsOn(L, len, pb, 0.5);
    }
    for (let q = 0; q < 5; q++) { const k = 0.9 + 0.1 * q / 4, p = st.curve.getPoint(k); anchors.push({ p, t: st.curve.getTangent(k), size: 1.15, base: st.curve.getPoint(0.8), w: [0, 0.3] }); }
  }
  // the stubs of limbs the tree has shed, low on the bole
  for (const st of stems) for (let i = 0, n = S.stems ? 1 : 1 + Math.floor(rnd() * 2.4); i < n; i++) {
    const k = st.from > 1 ? R(0.35, 0.9) : R(0.3, 0.95) * st.from, pb = st.curve.getPoint(k), a = R(0, 6.283), lr = clamp(radiusAt(st, k) * R(0.14, 0.24), 0.012, 0.04);
    limbs.push(limb(grow(R, pb, horiz(a).add(V(0, R(0.25, 0.7), 0)), R(0.08, 0.32) + radiusAt(st, k), 2, { wander: 0.1 }), { level: 9, r0: lr, r1: lr * 0.7, cap: true, dead: true }));
  }
  // loose bark: strips that have come away at the top and hang down the trunk, curling off it
  for (let i = 0, n = Math.round(S.strips * R(0.7, 1.3)); i < n; i++) {
    const st = stems[Math.floor(rnd() * stems.length)], k = R(0.1, 0.78), c = st.curve.getPoint(k);
    if (c.y < 1.4) continue;
    const a = R(0, 6.283), t = st.curve.getTangent(k), out = horiz(a), r = radiusAt(st, k);
    strips.push({ p: c.clone().addScaledVector(out, r * 0.98), out, down: t.clone().negate(), len: Math.min(c.y - 0.3, R(0.7, 2.8)), w: R(0.025, 0.07), curl: R(0.03, 0.34), sway: [0, 0.4] });
  }
  return { S, H, amp, limbs, stems, anchors, strips, rnd, R, seed };
}

// ---------------------------------------------------------------------------------------------------------- the wood

// Bark colours of the Realistic style: cream, grey and blue-grey old bark, tan where a strip has just come off, a green cast,
// the dark stocking, and the green and red-brown of young twigs. The drawn styles shade their own trunk colour instead.
const BARK = { cream: lin('#e8e1d1'), grey: lin('#c6c4bb'), blue: lin('#a7b2b0'), tan: lin('#cfa87c'), green: lin('#b3b193'), stock: lin('#857564'), stock2: lin('#62564a'), twig: lin('#8f9672'), twig2: lin('#96694c'), dead: lin('#8d867a') };
const _c = new THREE.Color(), _c2 = new THREE.Color();
function barkColour(real, base, so, L, y, ang, r) {
  const cx = Math.cos(ang) * 1.5 + so, cy = Math.sin(ang) * 1.5, n = fbm(cx, y * 0.3 + cy), n2 = fbm(cx * 1.9 + 7, y * 0.75 + cy * 1.9), n3 = vnoise(cx * 3.4 + 3, y * 1.9 + cy * 3.4);
  const fresh = sstep(0.66, 0.76, n3) * (L.level === 0 ? 1 : 0.4);
  let stock = 0;
  if (L.level === 0 && L.stock) { const edge = L.stock * (0.55 + 0.9 * vnoise(cx * 1.2, cy * 1.2 + so)) + 0.5 * fbm(cx * 4, cy * 4 + y * 0.5); stock = 1 - sstep(edge - 0.22, edge + 0.22, y); }
  if (real) {
    _c.copy(BARK.cream).lerp(BARK.grey, sstep(0.42, 0.56, n)).lerp(BARK.blue, sstep(0.52, 0.68, n2) * 0.9).lerp(BARK.green, sstep(0.36, 0.2, n) * 0.6).lerp(BARK.tan, fresh * 0.85);
    _c.lerp(_c2.copy(BARK.stock).lerp(BARK.stock2, n3), stock * 0.93);
    if (r < 0.04) _c.lerp(BARK.twig, sstep(0.04, 0.016, r) * 0.85);
    if (r < 0.011) _c.lerp(BARK.twig2, sstep(0.011, 0.005, r) * 0.7);
    if (L.dead) _c.lerp(BARK.dead, 0.8);
  } else {
    // a share of the trunk's own colour (the material multiplies it in): lighter and darker patches, a warm tint where fresh
    const k = (0.82 + 0.3 * n) * (1 - 0.4 * stock) * (L.dead ? 0.9 : 1);
    _c.setRGB(k, k * (1 - 0.08 * fresh), k * (1 - 0.2 * fresh));
  }
  return _c;
}

/** The wood as one geometry: the trunk (stems, stubs, stool) or the limbs and twigs. far: no twigs, and fewer sides. */
function woodGeometry(sk, real, far, limbs) {
  const pos = [], nor = [], uv = [], col = [], sw = [], idx = [], so = sk.seed * 3.7;
  const T = V(), N = V(), Bn = V(), c = V(), d = V();
  for (const L of sk.limbs) {
    const lv = L.level;
    if ((lv >= 1 && lv <= 3) !== limbs || (far && lv === 3)) continue;
    const per = far ? (lv ? 1 : 2) : { 0: 4, 1: 3, 2: 2, 3: 1, 9: 2 }[lv], n = L.n * per;
    const radial = far ? { 0: 7, 1: 4, 2: 3, 9: 4 }[lv] : lv === 0 ? clamp(Math.round(8 + L.r0 * 22), 8, 16) : { 1: 6, 2: 5, 3: 3, 9: 5 }[lv];
    const U = Math.max(1, Math.round(6.283 * L.r0 / 0.6)) * 0.6, v0 = pos.length / 3, seg = L.curve.getLength() / n, ph = so + L.r0 * 40;
    L.curve.getTangent(0, T); N.set(1, 0, 0).addScaledVector(T, -T.x).normalize();
    for (let i = 0; i <= n; i++) {
      const k = i / n; L.curve.getPoint(k, c); L.curve.getTangent(k, T);
      N.addScaledVector(T, -N.dot(T)).normalize(); Bn.crossVectors(T, N);
      const r = radiusAt(L, k), fl = L.flare ? L.flare * Math.pow(clamp(1 - (c.y + 0.1) / 0.8, 0, 1), 2) : 0;
      const w = limbs ? [L.w0[0] + (L.w1[0] - L.w0[0]) * k * k, L.w0[1] + (L.w1[1] - L.w0[1]) * k * k] : [0, 0];
      for (let j = 0; j <= radial; j++) {
        const a = j / radial * 6.283, rr = r * (1 + fl * (1 + 0.2 * Math.sin(3 * a + ph) + 0.12 * Math.sin(5 * a + ph * 1.7))) * (L.stool ? 1 + 0.1 * Math.sin(4 * a + ph) : 1);
        d.copy(N).multiplyScalar(Math.cos(a)).addScaledVector(Bn, Math.sin(a));
        pos.push(c.x + d.x * rr, c.y + d.y * rr, c.z + d.z * rr); nor.push(d.x, d.y, d.z); uv.push(j / radial * U, i * seg);
        const q = barkColour(real, null, so, L, c.y, Math.atan2(d.z, d.x), r); col.push(q.r, q.g, q.b); sw.push(w[0], w[1]);
      }
      if (i) for (let j = 0; j < radial; j++) { const a = v0 + (i - 1) * (radial + 1) + j, b = a + radial + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    }
    if (L.cap) {
      // a flat end: where a limb broke off, or the cut face of a stool
      const e = pos.length / 3, ring = v0 + n * (radial + 1), w = [sw[ring * 2], sw[ring * 2 + 1]];
      for (let j = 0; j <= radial; j++) { const s = ring + j; pos.push(pos[s * 3], pos[s * 3 + 1], pos[s * 3 + 2]); nor.push(T.x, T.y, T.z); uv.push(uv[s * 2], uv[s * 2 + 1]); col.push(col[s * 3] * 0.8, col[s * 3 + 1] * 0.76, col[s * 3 + 2] * 0.7); sw.push(w[0], w[1]); }
      pos.push(c.x, c.y, c.z); nor.push(T.x, T.y, T.z); uv.push(0, 0); col.push(col[ring * 3] * 0.7, col[ring * 3 + 1] * 0.66, col[ring * 3 + 2] * 0.6); sw.push(w[0], w[1]);
      for (let j = 0; j < radial; j++) idx.push(e + j, e + j + 1, e + radial + 1);
    }
  }
  return geometry({ position: [pos, 3], normal: [nor, 3], uv: [uv, 2], color: [col, 3], aSway: [sw, 2] }, idx);
}
function geometry(attrs, idx) {
  const g = new THREE.BufferGeometry();
  for (const [k, [a, n]] of Object.entries(attrs)) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
  if (idx) g.setIndex(idx);
  g.userData.shared = true;      // kept by the cache below, so viewers leave it alone
  return g;
}

// -------------------------------------------------------------------------------------------------------- the leaves

// Leaf colours of the Realistic style: grown leaves from dark green to blue-grey and olive, the yellow-green and bronze of
// new growth at the twig ends, and the yellow and red-brown of leaves about to fall.
const LEAF = { grown: ['#3a5a46', '#46664f', '#4f6e62', '#51683c', '#345243'].map(lin), fresh: ['#7f8a48', '#8c6540', '#748a52'].map(lin), old: ['#b59f48', '#9b5a33', '#a8833c'].map(lin) };
const STRIP = ['#b28c63', '#9a7754', '#c2a077', '#86654a'].map(lin);

/** Leaves (and the loose strips of bark) as one geometry. far: a third of the leaves, wider, a triangle pair each. */
function leafGeometry(sk, mats, { far = false, dark = false, density = 1 } = {}) {
  const { rnd, R } = makeRng(sk.seed * 104729 + 5), pos = [], nor = [], col = [], sw = [], idx = [], real = !!mats.real;
  const base = real ? null : mats.color(dark ? 'leafEuc2' : 'leafEuc'), base2 = real ? null : mats.color(dark ? 'leafEuc' : 'leafEuc2');
  const b = V(), d = V(), s = V(), nf = V(), o = V(), p = V(), q = V(), c = new THREE.Color();
  const thin = Math.min(1, 3400 / sk.anchors.length), big = 1 / Math.sqrt(Math.sqrt(thin));
  const put = (v, n, k, w) => { pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); col.push(c.r * k, c.g * k, c.b * k); sw.push(w[0], w[1]); return pos.length / 3 - 1; };
  for (const A of sk.anchors) {
    const n = Math.max(far ? 1 : 3, Math.round(R(8, 13) * density * thin * A.size * (far ? 0.24 : 1))), tipward = A.size > 1.1;
    for (let i = 0; i < n; i++) {
      // a leaf hangs from its stalk, a little out from the twig, its blade bent like a sickle
      const az = R(0, 6.283), sp = R(0.2, 0.75);
      b.copy(A.p).addScaledVector(A.t, R(-0.14, 0.14)); b.x += R(-0.04, 0.04); b.z += R(-0.04, 0.04);
      d.set(Math.cos(az) * sp, -1, Math.sin(az) * sp).addScaledVector(A.t, 0.3).normalize();
      s.set(R(-1, 1), R(-0.3, 0.3), R(-1, 1)); s.addScaledVector(d, -s.dot(d)).normalize(); nf.crossVectors(d, s);
      const len = R(0.2, 0.34) * A.size * big * (far ? 1.4 : 1), wd = len * R(0.15, 0.21) * (far ? 2.2 : 1), bend = R(0.12, 0.38) * (rnd() < 0.5 ? -1 : 1);
      if (real) { const u = rnd(); c.copy(u < 0.035 ? LEAF.old[Math.floor(rnd() * 3)] : tipward && u < 0.16 ? LEAF.fresh[Math.floor(rnd() * 3)] : LEAF.grown[Math.floor(rnd() * 5)]); if (dark) c.multiplyScalar(0.82); c.multiplyScalar(R(0.8, 1.2)); }
      else c.copy(base).lerp(base2, rnd() * 0.7).multiplyScalar(R(0.86, 1.12));
      // shaded as part of a rounded crown: the blade's own face, turned outwards, and the way out from where its limb leaves the stem
      o.copy(b).sub(A.base).normalize().addScaledVector(UP, 0.6).normalize(); if (nf.dot(o) < 0) nf.negate();
      o.multiplyScalar(0.85).addScaledVector(nf, 0.5).normalize();
      const at = (t, side) => p.copy(b).addScaledVector(d, len * t).addScaledVector(s, len * bend * t * t + side * wd * 0.5);
      const w0 = [A.w[0], 0.3], w1 = [A.w[0], 0.7], w2 = [A.w[0], 1];
      const v0 = put(at(0, 0), o, 0.82, w0);
      if (far) { put(at(0.45, -1), o, 1, w1); put(at(0.45, 1), o, 1, w1); put(at(1, 0), o, 1.08, w2); idx.push(v0, v0 + 1, v0 + 2, v0 + 2, v0 + 1, v0 + 3); }
      else {
        put(at(0.3, -1), o, 0.95, w1); put(at(0.3, 1), o, 0.95, w1); put(at(0.66, -0.82), o, 1.04, w1); put(at(0.66, 0.82), o, 1.04, w1); put(at(1, 0), o, 1.1, w2);
        idx.push(v0, v0 + 1, v0 + 2, v0 + 1, v0 + 3, v0 + 4, v0 + 1, v0 + 4, v0 + 2, v0 + 3, v0 + 5, v0 + 4);
      }
    }
  }
  // strips of loose bark, hanging: a ribbon that leaves the trunk, twists and curls
  sk.strips.forEach((St, si) => {
    if (far && si % 2) return;
    const N = far ? 2 : 5, side = V().crossVectors(St.down, St.out).normalize(), tw = R(-2.4, 2.4), ph = R(0, 6.283);
    if (real) c.copy(STRIP[si % STRIP.length]).multiplyScalar(R(0.85, 1.15)); else c.copy(mats.color('trunkEuc')).multiplyScalar(R(0.6, 0.8));
    const row = t => {
      const a = tw * t, wdir = q.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(St.out, Math.sin(a)), w = St.w * (1 - 0.45 * t) * (far ? 1.6 : 1);
      p.copy(St.p).addScaledVector(St.down, St.len * t).addScaledVector(St.out, 0.012 + St.curl * t * t).addScaledVector(side, Math.sin(t * 2.2 + ph) * 0.06 * t);
      return [p.clone().addScaledVector(wdir, -w / 2), p.clone().addScaledVector(wdir, w / 2), nf.crossVectors(St.down, wdir).normalize().clone()];
    };
    for (let i = 0; i <= N; i++) {
      const A = row(i / N), w = [St.sway[0], St.sway[1] * i / N * 2.2], k = 1 - 0.15 * i / N, v = put(A[0], A[2], k, w);
      put(A[1], A[2], k, w);
      if (i) idx.push(v - 2, v - 1, v + 1, v - 2, v + 1, v);
    }
  });
  return geometry({ position: [pos, 3], normal: [nor, 3], color: [col, 3], aSway: [sw, 2] }, idx);
}

// ------------------------------------------------------------------------------------------------------- materials

// The wind, in the world: a limb swings and comes back, more the higher it is and the further out along it (w.x, metres),
// and leaves and twig ends flutter (w.y). Gusts pass over the site as they do over the meadow.
const SWAY = `
attribute vec2 aSway; uniform float uEucTime;
vec3 eucSway(vec3 wp, vec3 root, vec2 w) {
  float ph = root.x * 0.31 + root.z * 0.23, gust = 0.55 + 0.45 * sin(uEucTime * 0.45 + root.x * 0.07 - root.z * 0.05);
  float a = (sin(uEucTime * 0.8 + ph) + 0.45 * sin(uEucTime * 1.7 + ph * 1.9)) * (0.3 + 0.7 * gust);
  float f1 = sin(uEucTime * 4.3 + wp.x * 2.1 + wp.y * 1.3 + wp.z * 1.7), f2 = sin(uEucTime * 6.1 + wp.z * 2.9 - wp.x * 1.1 + wp.y * 0.7);
  return vec3(1.0, 0.0, 0.5) * a * w.x + vec3(f1, 0.25 * f2, f2) * w.y * (0.3 + 0.7 * gust) * 0.03;
}
`;
const swayVertex = sh => {
  sh.uniforms.uEucTime = TIME;
  sh.vertexShader = SWAY + sh.vertexShader.replace('#include <project_vertex>', `
    mat4 eucM = modelMatrix;
    #ifdef USE_INSTANCING
      eucM = modelMatrix * instanceMatrix;
    #endif
    vec4 eucW = eucM * vec4(transformed, 1.0);
    eucW.xyz += eucSway(eucW.xyz, eucM[3].xyz, aSway);
    vec4 mvPosition = viewMatrix * eucW; gl_Position = projectionMatrix * mvPosition;`);
};
const barkMaterial = mats => mats.real ? mats.get('eucBark', { vertexColors: true }) : mats.get('trunkEuc', { vertexColors: true });
const LIMBMAT = new WeakMap();
function limbMaterial(mats) {
  if (LIMBMAT.has(mats)) return LIMBMAT.get(mats);
  const m = barkMaterial(mats).clone();
  m.onBeforeCompile = swayVertex; m.customProgramCacheKey = () => 'euc-limb';
  LIMBMAT.set(mats, m);
  return m;
}
const LEAFMAT = new WeakMap();
function leafMaterial(mats) {
  if (LEAFMAT.has(mats)) return LEAFMAT.get(mats);
  // waxy leaves: a soft gloss, and in the Realistic style the sun coming through a leaf seen from behind
  const m = mats.real ? new THREE.MeshPhysicalMaterial({ color: '#fff', vertexColors: true, side: THREE.DoubleSide, roughness: 0.6, specularIntensity: 0.35, envMapIntensity: 0.6 })
    : new THREE.MeshToonMaterial({ color: '#fff', vertexColors: true, side: THREE.DoubleSide, gradientMap: mats.get('white').gradientMap });
  m.onBeforeCompile = sh => {
    swayVertex(sh);
    // both faces of a leaf are lit the same way: as part of the crown (see leafGeometry)
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);');
    if (mats.real) sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
      void RE_Direct_Leaf( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
        RE_Direct_Physical( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
        float through = saturate( dot( - geometryNormal, directLight.direction ) );
        reflectedLight.directDiffuse += through * directLight.color * BRDF_Lambert( material.diffuseColor ) * vec3( 0.5, 0.7, 0.22 );
      }
      #undef RE_Direct
      #define RE_Direct RE_Direct_Leaf`);
  };
  m.customProgramCacheKey = () => 'euc-leaf' + (mats.real ? 'r' : 'd');
  LEAFMAT.set(mats, m);
  return m;
}
const LITTERMAT = new WeakMap();
/** Leaves and bark lying on the ground or falling: in their own colours, lit from above whichever face shows. */
function litterMaterial(mats) {
  if (LITTERMAT.has(mats)) return LITTERMAT.get(mats);
  const m = mats.real ? new THREE.MeshStandardMaterial({ color: '#fff', vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 })
    : new THREE.MeshToonMaterial({ color: '#fff', vertexColors: true, side: THREE.DoubleSide, gradientMap: mats.get('white').gradientMap });
  LITTERMAT.set(mats, m);
  return m;
}

// for the other finely built trees (broadleaf.js): growing a limb, the wind and the leaves' material
export { grow, limb, radiusAt, geometry as treeGeometry, swayVertex, leafMaterial, TIME as WIND };

// ------------------------------------------------------------------------------------------------------- one tree

const CACHE = new Map();
/**
 * The geometries of one tree: { wood, woodFar, limbs, limbsFar, leaves, leavesFar, H, drops, crown }. shape: one of EUC_SHAPES; seed: which
 * tree of that shape; dark: darker leaves; density: how full the crown is. drops: points in the crown that leaves fall from;
 * crown: { x, z, r } the ground under it. Cached, so asking again for the same tree costs nothing.
 */
export function eucalyptusTree(mats, { shape = 'tall', seed = 1, dark = false, density = 1 } = {}) {
  const key = `${mats.real ? 'r' : 'd' + mats.si}|${shape}|${seed}|${dark}|${density}`;
  if (CACHE.has(key)) return CACHE.get(key);
  if (CACHE.size > 60) { CACHE.forEach(t => [t.wood, t.woodFar, t.limbs, t.limbsFar, t.leaves, t.leavesFar].forEach(g => g.dispose())); CACHE.clear(); }
  const sk = skeleton(shape, seed), real = !!mats.real;
  let cx = 0, cz = 0, r = 0; sk.anchors.forEach(a => { cx += a.p.x; cz += a.p.z; }); cx /= sk.anchors.length; cz /= sk.anchors.length;
  sk.anchors.forEach(a => { r = Math.max(r, Math.hypot(a.p.x - cx, a.p.z - cz)); });
  const step = Math.max(1, Math.floor(sk.anchors.length / 36)), drops = sk.anchors.filter((a, i) => i % step === 0).map(a => a.p.clone());
  const tree = {
    shape, seed, H: sk.H, drops, crown: { x: cx, z: cz, r },
    wood: woodGeometry(sk, real, false, false), woodFar: woodGeometry(sk, real, true, false),
    limbs: woodGeometry(sk, real, false, true), limbsFar: woodGeometry(sk, real, true, true),
    leaves: leafGeometry(sk, mats, { dark, density }), leavesFar: leafGeometry(sk, mats, { far: true, dark, density }),
  };
  CACHE.set(key, tree);
  return tree;
}

const _eye = V(), _mid = V();
/** A tree as a group of three meshes (trunk, limbs, leaves). Beyond `swap` metres from the eye it is drawn with its far geometries. */
export function eucalyptusMesh(mats, tree, { swap = Infinity } = {}) {
  const g = new THREE.Group(), mid = V(tree.crown.x, tree.H * 0.6, tree.crown.z);
  const wood = new THREE.Mesh(tree.wood, barkMaterial(mats)), limbs = new THREE.Mesh(tree.limbs, limbMaterial(mats)), leaves = new THREE.Mesh(tree.leaves, leafMaterial(mats));
  wood.name = 'trunk'; limbs.name = 'limbs'; leaves.name = 'leaves';
  for (const m of [wood, limbs, leaves]) m.castShadow = m.receiveShadow = true;
  for (const m of [limbs, leaves]) m.userData.noOutline = m.userData.noCrease = m.userData.noAO = true;      // what moves in the wind draws no lines
  if (Number.isFinite(swap)) {
    // far until an eye comes near. g.userData.lod(eye) picks the form; between 0.92 and 1.08 of `swap` it keeps the one it has,
    // so a tree at that distance does not change back and forth
    let isFar = null;
    const set = far => { if (far === isFar) return; isFar = far; wood.geometry = far ? tree.woodFar : tree.wood; limbs.geometry = far ? tree.limbsFar : tree.limbs; leaves.geometry = far ? tree.leavesFar : tree.leaves;
      for (const c of wood.children) if (c.userData.hull) c.geometry = wood.geometry; };      // its outline follows (addOutlines)
    set(true);
    g.userData.lod = eye => { const d = eye.distanceTo(_mid.copy(mid).applyMatrix4(g.matrixWorld)); if (d > swap * 1.08) set(true); else if (d < swap * 0.92) set(false); };
    // a tree on its own picks its form when it is drawn; in a forest the forest does it for all of them (userData.herded),
    // because a tree out of view is not drawn but still casts its shadow into the picture
    wood.onBeforeRender = (r, s, cam) => { if (cam.isPerspectiveCamera && !g.userData.herded) g.userData.lod(_eye.setFromMatrixPosition(cam.matrixWorld)); };
  }
  g.add(wood, limbs, leaves);
  return g;
}

// --------------------------------------------------------------------------------------- litter and falling leaves

const FALLEN = ['#9c7b4f', '#7d5e3f', '#a8894f', '#8a8f6a', '#9a5a34', '#b7ae96', '#6f5a40'].map(lin);
const FALLING = ['#b59f48', '#9b5a33', '#a8833c', '#4f6f54', '#587568', '#93683f'].map(lin);
let LEAF1 = null;
/** One leaf lying flat: its stalk end at the origin, the blade along x, bent like a sickle, its edges a little raised. */
function looseLeaf() {
  if (LEAF1) return LEAF1;
  const rows = [[0, 0], [0.3, 1], [0.66, 0.82], [1, 0]], bend = 0.26, wd = 0.19, P = rows.map(([t, w]) => w ? [[t - 0.5, 0.012 * w, bend * t * t - 0.08 - w * wd / 2], [t - 0.5, 0.012 * w, bend * t * t - 0.08 + w * wd / 2]] : [[t - 0.5, 0, bend * t * t - 0.08]]);
  const pos = [], tri = (a, b, c) => pos.push(...a, ...b, ...c);
  tri(P[0][0], P[1][1], P[1][0]); tri(P[1][0], P[1][1], P[2][1]); tri(P[1][0], P[2][1], P[2][0]); tri(P[2][0], P[2][1], P[3][0]);
  const g = new THREE.BufferGeometry(), n = pos.length / 3;
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [0, 1, 0]).flat(), 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3));
  g.userData.shared = true;
  return LEAF1 = g;
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(), _p = V(), _s = V(), _n = V(), _col = new THREE.Color();
/**
 * Leaves on the ground under the trees, and leaves that come loose in the gusts, flutter down and stay.
 * trees: [{ x, y, z, r, drops: [Vector3 in the world] }], r the crown's radius over (x, z). groundAt(x, z): the ground's height.
 * litter: leaves lying under each tree from the start; rate: leaves each tree drops a minute, on average (they come in the
 * gusts); keep: how many fallen leaves stay for each tree before the oldest go.
 * Returns the instanced mesh; mesh.userData.update(t) moves it.
 */
export function fallingLeaves(mats, { trees, groundAt = () => 0, litter = 200, rate = 5, keep = 40, seed = 1 } = {}) {
  const { rnd, R } = makeRng(seed * 31337 + 11), nl = Math.round(litter) * trees.length, np = Math.min(4000, Math.max(rate > 0 ? 24 : 0, Math.round(keep) * trees.length)), N = Math.max(1, nl + np);
  const im = new THREE.InstancedMesh(looseLeaf(), litterMaterial(mats), N);
  im.name = 'fallen leaves'; im.receiveShadow = true; im.castShadow = false; im.frustumCulled = false;
  im.userData.noOutline = im.userData.noCrease = im.userData.noAO = true;
  const pick = (A, k = 1) => _col.copy(A[Math.floor(rnd() * A.length)]).multiplyScalar(R(0.8, 1.15) * k);
  const tone = c => mats.real ? c : c.lerp(mats.color('dirt2'), 0.35);
  // a leaf lying on the ground at (x, z): flat on the slope, turned any way, a little off it
  const lay = (i, x, z, s, yaw) => {
    const y = groundAt(x, z), e = 0.3;
    _n.set(groundAt(x - e, z) - groundAt(x + e, z), 2 * e, groundAt(x, z - e) - groundAt(x, z + e)).normalize();
    _q.setFromUnitVectors(UP, _n).multiply(_q2.setFromAxisAngle(UP, yaw)).multiply(_q2.setFromEuler(_e.set(R(-0.16, 0.16), 0, R(-0.12, 0.12))));
    im.setMatrixAt(i, _m.compose(_p.set(x, y + R(0.05, 0.075), z), _q, _s.set(s, s, s)));
  };
  let i = 0;
  for (const t of trees) for (let k = 0, n = Math.round(litter); k < n; k++, i++) {
    const a = R(0, 6.283), d = (t.r * 1.15 + 0.5) * Math.pow(rnd(), 0.6);
    lay(i, t.x + Math.cos(a) * d, t.z + Math.sin(a) * d, R(0.2, 0.33), R(0, 6.283)); im.setColorAt(i, tone(pick(FALLEN)));
  }
  // the pool of leaves that fall: 0 waiting, 1 falling, 2 lying, 3 going (the oldest make room)
  const st = new Uint8Array(np), F = Array.from({ length: np }, () => ({ x: 0, y: 0, z: 0, vy: 1, sx: 0, sz: 0, om: 3, ph: 0, yaw: 0, spin: 0, roll: 0, s: 0.2, t0: 0, land: 0 })), order = [];
  for (let k = 0; k < np; k++) { im.setMatrixAt(nl + k, _m.makeScale(0, 0, 0)); im.setColorAt(nl + k, _col.setRGB(1, 1, 1)); }
  if (!nl && !np) im.setMatrixAt(0, _m.makeScale(0, 0, 0));
  im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
  const gustAt = (t, x, z) => 0.55 + 0.45 * Math.sin(t * 0.45 + x * 0.07 - z * 0.05);
  let last = null, due = 0, next = 0;
  im.userData.update = t => {
    if (!np || !(rate > 0)) return;
    const dt = last === null ? 0 : clamp(t - last, 0, 0.1); last = t;
    let moved = false, coloured = false;
    // leaves come loose where a gust is passing
    due += trees.length * rate / 60 * dt * 3;      // gust³ is a third on average
    while (due >= 1) {
      due -= 1;
      const tr = trees[Math.floor(rnd() * trees.length)], g = gustAt(t, tr.x, tr.z);
      if (rnd() > g * g * g || !tr.drops.length) continue;
      let k = -1; for (let q = 0; q < np; q++) { const c = (next + q) % np; if (st[c] === 0) { k = c; break; } }
      if (k < 0) continue;
      next = (k + 1) % np;
      const d = tr.drops[Math.floor(rnd() * tr.drops.length)], f = F[k], a = R(0, 6.283);
      Object.assign(f, { x: d.x + R(-0.5, 0.5), y: d.y - R(0.1, 0.6), z: d.z + R(-0.5, 0.5), vy: R(0.75, 1.35), sx: Math.cos(a), sz: Math.sin(a), om: R(2.2, 4.2), ph: R(0, 6.283), yaw: R(0, 6.283), spin: R(-2.5, 2.5), roll: rnd() < 0.3 ? R(5, 11) : R(0.6, 2.2), s: R(0.17, 0.28), t0: t });
      st[k] = 1; im.setColorAt(nl + k, tone(pick(FALLING))); coloured = true;
    }
    // when the pool is nearly used up the oldest leaves on the ground shrink away
    if (order.length > np - 6) { const k = order.shift(); st[k] = 3; F[k].land = t; }
    for (let k = 0; k < np; k++) {
      const f = F[k];
      if (st[k] === 1) {
        const tau = t - f.t0, g = gustAt(t, f.x, f.z), sw = Math.cos(f.om * tau + f.ph);
        // it swings from side to side as it sinks, slower at the ends of each swing, and the wind carries it
        f.x += (g * 0.5 + f.sx * sw * 0.8) * dt; f.z += (g * 0.25 + f.sz * sw * 0.8) * dt; f.y -= f.vy * (0.55 + 0.45 * Math.abs(sw)) * dt;
        const gy = groundAt(f.x, f.z) + 0.06;
        if (f.y <= gy) { st[k] = 2; order.push(k); lay(nl + k, f.x, f.z, f.s, f.yaw + f.spin * tau); }
        else { _e.set(f.roll * tau + f.ph, f.yaw + f.spin * tau, Math.sin(f.om * tau + f.ph) * 0.9); im.setMatrixAt(nl + k, _m.compose(_p.set(f.x, f.y, f.z), _q.setFromEuler(_e), _s.set(f.s, f.s, f.s))); }
        moved = true;
      } else if (st[k] === 3) {
        const u = (t - f.land) / 1.5; im.getMatrixAt(nl + k, _m); _m.decompose(_p, _q, _s);
        if (u >= 1) { st[k] = 0; _s.set(0, 0, 0); } else _s.setScalar(f.s * (1 - u));
        im.setMatrixAt(nl + k, _m.compose(_p, _q, _s)); moved = true;
      }
    }
    if (moved) im.instanceMatrix.needsUpdate = true;
    if (coloured) im.instanceColor.needsUpdate = true;
  };
  return im;
}

/** Strips of shed bark lying round the foot of each tree, as one mesh. */
function barkLitter(mats, trees, groundAt, seed) {
  const { rnd, R } = makeRng(seed * 911 + 3), pos = [], nor = [], col = [], c = new THREE.Color();
  for (const t of trees) for (let k = 0, n = 3 + Math.floor(rnd() * 5); k < n; k++) {
    const a = R(0, 6.283), d = R(0.3, 2.2 + t.r * 0.4), yaw = R(0, 6.283), len = R(0.4, 1.5), w = R(0.03, 0.08), bow = R(-0.25, 0.25), N = 4;
    if (mats.real) c.copy(STRIP[Math.floor(rnd() * STRIP.length)]).multiplyScalar(R(0.95, 1.3)); else c.copy(mats.color('trunkEuc')).multiplyScalar(R(0.6, 0.8));
    const row = i => {
      const u = i / N - 0.5, lx = u * len, lz = bow * (u * u - 0.25) * len, x = t.x + Math.cos(a) * d + Math.cos(yaw) * lx - Math.sin(yaw) * lz, z = t.z + Math.sin(a) * d + Math.sin(yaw) * lx + Math.cos(yaw) * lz;
      const sx = -Math.sin(yaw) * w / 2, sz = Math.cos(yaw) * w / 2, lift = 0.05 + 0.03 * Math.abs(Math.sin(i * 1.7 + yaw));
      return [[x - sx, groundAt(x - sx, z - sz) + lift, z - sz], [x + sx, groundAt(x + sx, z + sz) + lift + 0.015, z + sz]];
    };
    let A = row(0);
    for (let i = 1; i <= N; i++) { const B = row(i); for (const v of [A[0], B[1], A[1], A[0], B[0], B[1]]) { pos.push(...v); nor.push(0, 1, 0); col.push(c.r, c.g, c.b); } A = B; }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, litterMaterial(mats));
  m.name = 'shed bark'; m.receiveShadow = true; m.userData.noOutline = m.userData.noCrease = m.userData.noAO = true;
  return m;
}

/** The ground round each tree's foot: bare earth and leaf mould that fades into whatever grows beyond, as one mesh. */
function leafMould(mats, trees, groundAt, seed) {
  const { R } = makeRng(seed * 577 + 9), pos = [], nor = [], col = [], idx = [], c = new THREE.Color(), SEG = 18, RING = [[0.2, 0.9], [0.4, 0.88], [0.6, 0.72], [0.8, 0.4], [1, 0]];
  const earth = mats.real ? [lin('#8a7660'), lin('#9a8468'), lin('#7a6853')] : [mats.color('dirt2').lerp(mats.color('soil'), 0.5), mats.color('dirt2'), mats.color('soil').lerp(mats.color('dirt2'), 0.3)];
  for (const t of trees) {
    const r0 = mouldRadius(t.r), ph = R(0, 6.283), v0 = pos.length / 3;
    c.copy(earth[Math.floor(R(0, 2.999))]);
    pos.push(t.x, groundAt(t.x, t.z) + 0.045, t.z); nor.push(0, 1, 0); col.push(c.r, c.g, c.b, 0.9);
    RING.forEach(([k, a]) => { for (let j = 0; j < SEG; j++) {
      const an = j / SEG * 6.283, r = r0 * k * (1 + 0.16 * Math.sin(an * 3 + ph) + 0.1 * Math.sin(an * 5 + ph * 2.3)), x = t.x + Math.cos(an) * r, z = t.z + Math.sin(an) * r, tone = 0.9 + 0.2 * vnoise(x * 1.3, z * 1.3);
      pos.push(x, groundAt(x, z) + 0.045 - 0.02 * k, z); nor.push(0, 1, 0); col.push(c.r * tone, c.g * tone, c.b * tone, a);
    } });
    for (let j = 0; j < SEG; j++) {
      const j1 = (j + 1) % SEG; idx.push(v0, v0 + 1 + j1, v0 + 1 + j);
      for (let q = 0; q < RING.length - 1; q++) { const a = v0 + 1 + q * SEG, b = a + SEG; idx.push(a + j, a + j1, b + j, a + j1, b + j1, b + j); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  const par = { color: '#fff', vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 };
  const m = new THREE.Mesh(g, mats.real ? new THREE.MeshStandardMaterial({ ...par, roughness: 1 }) : new THREE.MeshToonMaterial({ ...par, gradientMap: mats.get('white').gradientMap }));
  m.name = 'leaf mould'; m.receiveShadow = true; m.userData.noOutline = m.userData.noCrease = m.userData.noAO = true;
  return m;
}
/** How far the bare ground reaches from a tree's foot, for a crown of radius r (m). Grass thins out inside it. */
export const mouldRadius = r => 1.5 + 0.32 * r;

// --------------------------------------------------------------------------------------------------------- a forest

// how often each shape turns up in a mixed stand
const MIX = [['tall', 0.36], ['slender', 0.24], ['forked', 0.12], ['leaning', 0.1], ['coppice', 0.13], ['old', 0.05]];
/**
 * Eucalyptus trees at places [{ x, z, shape, seed, yaw, s, dark }] (shape and the rest are optional: a mixed stand draws its
 * shapes itself, from `variants` different trees in all, turned and sized each its own way).
 * groundAt(x, z): the ground's height. swap: beyond this many metres a tree is drawn with fewer, larger leaves.
 * litter: leaves lying under each tree (0 none); falling: leaves each tree drops a minute; keep: fallen leaves that stay for
 * each tree; bark: strips of shed bark on the ground; mould: bare earth round each foot, fading out (for trees that stand in grass).
 * Returns a group; group.userData.update(t) moves the trees in the wind and lets the leaves fall. group.userData.trees
 * lists what was planted: [{ x, y, z, r, H }].
 */
export function eucalyptusForest(mats, places, opt) { return finish(eucalyptusForestSteps(mats, places, opt)); }
/** eucalyptusForest as a generator that stops after every tree (see core/steps.js). */
export function* eucalyptusForestSteps(mats, places, { groundAt = () => 0, swap = 32, litter = 200, falling = 5, keep = 40, bark = true, mould = false, variants = 9, density = 1, seed = 1 } = {}) {
  const { rnd, R } = makeRng(seed * 15485863 + 7), G = new THREE.Group(), trees = [], herd = [];
  G.name = 'eucalyptus';
  const kinds = Array.from({ length: Math.max(1, variants) }, (_, i) => { let u = (i + 0.5) / Math.max(1, variants), shape = 'tall'; for (const [k, w] of MIX) { u -= w; if (u < 0) { shape = k; break; } } return { shape, seed: seed * 10 + i, dark: i % 3 === 2 }; });
  for (const P of places) {
    const kind = P.shape ? { shape: P.shape, seed: P.seed ?? 1, dark: false } : kinds[Math.floor(rnd() * kinds.length)];
    const tree = eucalyptusTree(mats, { shape: kind.shape, seed: P.seed ?? kind.seed, dark: P.dark ?? kind.dark, density });
    const yaw = P.yaw ?? R(0, 6.283), s = P.s ?? R(0.86, 1.14), y = P.y ?? groundAt(P.x, P.z), co = Math.cos(yaw), si = Math.sin(yaw);
    const m = eucalyptusMesh(mats, tree, { swap });
    m.position.set(P.x, y, P.z); m.rotation.y = yaw; m.scale.setScalar(s); G.add(m);
    if (m.userData.lod) { m.userData.herded = true; herd.push(m); }
    const toWorld = p => V(P.x + (p.x * co + p.z * si) * s, y + p.y * s, P.z + (-p.x * si + p.z * co) * s), c = toWorld(V(tree.crown.x, 0, tree.crown.z));
    trees.push({ x: c.x, y, z: c.z, r: tree.crown.r * s, H: tree.H * s, foot: [P.x, P.z], drops: tree.drops.map(toWorld) });
    yield;
  }
  if (mould && trees.length) { G.add(leafMould(mats, trees.map(t => ({ x: t.foot[0], z: t.foot[1], r: t.r })), groundAt, seed)); yield; }
  const leaves = litter > 0 || falling > 0 ? fallingLeaves(mats, { trees, groundAt, litter, rate: falling, keep, seed }) : null;
  if (leaves) { G.add(leaves); yield; }
  if (bark && trees.length) G.add(barkLitter(mats, trees.map(t => ({ x: t.foot[0], z: t.foot[1], r: t.r })), groundAt, seed));
  if (herd.length) {      // one mesh that is always drawn (a point, with nothing to see) tells every tree where the eye is
    const g0 = new THREE.BufferGeometry(); g0.setAttribute('position', new THREE.Float32BufferAttribute(9, 3));
    const probe = new THREE.Mesh(g0, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false }));
    probe.name = 'eye'; probe.frustumCulled = false; probe.userData.noOutline = probe.userData.noCrease = probe.userData.noAO = true;
    let last = -1;
    probe.onBeforeRender = (r, s, cam) => { if (!cam.isPerspectiveCamera || last === r.info.render.frame) return; last = r.info.render.frame; _eye.setFromMatrixPosition(cam.matrixWorld); for (const m of herd) m.userData.lod(_eye); };
    G.add(probe);
  }
  G.userData.trees = trees;
  G.userData.update = t => { TIME.value = t; leaves?.userData.update(t); };
  return G;
}
