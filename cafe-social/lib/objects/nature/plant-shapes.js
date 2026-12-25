import * as THREE from 'three';
import { makeRng } from '../../core/random.js';

// The shapes of the meadow's and the pond's plants, for the detailed build: wildflowers, herbs, a fern, reeds, a water
// lily, a shrub and a sapling. Each is one small geometry with its colours in its vertices, drawn many times over through
// the meadow's material (meadow.js), which sways it in the wind.
//
// A shape comes as two geometries, `hi` and `lo`: the same plant with fewer parts, drawn from further away.
// Vertex attributes: color; aTip is how much a point moves in the wind (0 at the root); aSide is, for blades and stems, the
// way from the midline out to the edge (the material widens them with distance), and zero elsewhere; aTint is unused (0).

export const PLANT_KINDS = ['buttercup', 'daisy', 'umbel', 'knapweed', 'dock', 'fern', 'reed', 'cattail', 'lilypad', 'lilyflower', 'shrub', 'sapling'];
/** How far apart to stand them in a row of samples, and how many shapes each kind has. */
export const PLANT_SIZE = { buttercup: 0.3, daisy: 0.3, umbel: 0.4, knapweed: 0.35, dock: 0.6, fern: 0.9, reed: 0.7, cattail: 0.7, lilypad: 0.6, lilyflower: 0.6, shrub: 1.5, sapling: 2.2 };

const UP = [0, 1, 0];
const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const shade = (c, k) => ({ r: c.r * k, g: c.g * k, b: c.b * k });
const blend = (a, b, t) => ({ r: a.r + (b.r - a.r) * t, g: a.g + (b.g - a.g) * t, b: a.b + (b.b - a.b) * t });

/** Collects triangles with their colours. */
function shape() {
  const pos = [], nor = [], side = [], tip = [], col = [];
  const v = (p, n, c, t, s) => { pos.push(p[0], p[1], p[2]); nor.push(n[0], n[1], n[2]); side.push(s ? s[0] : 0, s ? s[1] : 0, s ? s[2] : 0); tip.push(t); col.push(c.r, c.g, c.b); };
  const S = {
    tri(a, b, c, ca, { n = UP, t = 1, tb = t, tc = t, cb = ca, cc = ca } = {}) { v(a, n, ca, t); v(b, n, cb, tb); v(c, n, cc, tc); },
    /**
     * A narrow blade or stem from (x, y, z): h tall, w wide at the foot, leaning L towards la, facing a. rows: [share of the
     * height, share of the width], the last one the tip. c0..c1: its colour from foot to tip. sw: how much it sways.
     * Returns the point at share t of its height.
     */
    blade({ x = 0, y = 0, z = 0, h, w, a = 0, la = 0, L = 0, c0, c1 = c0, rows = [[0, 1], [0.5, 0.8], [1, 0]], sw = 1 }) {
      const sx = Math.cos(a) * w / 2, sz = Math.sin(a) * w / 2, lx = Math.cos(la), lz = Math.sin(la), n = norm([lx * 0.5, 1, lz * 0.5]);
      const pt = t => [x + lx * L * t * t, y + h * t * (1 - 0.12 * t * (L / h)), z + lz * L * t * t];
      for (let r = 0; r < rows.length - 1; r++) {
        const [t0, w0] = rows[r], [t1, w1] = rows[r + 1], p0 = pt(t0), p1 = pt(t1), ca = blend(c0, c1, t0), cb = blend(c0, c1, t1);
        const e = (p, t, ws, s, c) => v(p, n, c, t * sw, [sx * ws * s, 0, sz * ws * s]);
        e(p0, t0, w0, -1, ca); e(p0, t0, w0, 1, ca); e(p1, t1, w1, w1 ? 1 : 0, cb);
        if (w1) { e(p0, t0, w0, -1, ca); e(p1, t1, w1, 1, cb); e(p1, t1, w1, -1, cb); }
      }
      return pt;
    },
    /** A flat leaf or petal from p along d: len long, wid across at share `at` of its length. t: how much it sways. */
    leaf(p, d, len, wid, c, { n = UP, t = 1, at = 0.42, cTip = c } = {}) {
      d = norm(d); const ax = norm(cross(d, Math.abs(d[1]) > 0.95 ? [1, 0, 0] : n)), m = add(p, d, len * at), l = add(m, ax, -wid / 2), r = add(m, ax, wid / 2), e = add(p, d, len), cm = blend(c, cTip, at);
      const fn = norm(add(norm(cross(ax, d)), UP, 0.8)), nn = fn[1] < 0 ? [-fn[0], -fn[1], -fn[2]] : fn;   // a leaf is lit from above, a little its own way
      S.tri(p, l, r, c, { n: nn, t, cb: cm, cc: cm }); S.tri(l, e, r, cm, { n: nn, t, cb: cTip });
    },
    /** A flat round of k triangles round c, radius r; cup lifts (or sinks) its middle. gap: a notch left open, in radians. */
    disc(c, r, k, col, { t = 1, cup = 0, cMid = col, gap = 0, wave = null } = {}) {
      const mid = [c[0], c[1] + cup, c[2]], span = 6.2832 - gap, at = i => { const a = gap / 2 + span * i / k; return [c[0] + Math.cos(a) * r, c[1] + (wave ? wave(a) : 0), c[2] + Math.sin(a) * r]; };
      for (let i = 0; i < k; i++) S.tri(mid, at(i + 1), at(i), cMid, { t, cb: col, cc: col });
    },
    /** A k-sided tube from p0 (radius r0) to p1 (radius r1). */
    tube(p0, p1, r0, r1, k, col, { t0 = 0, t1 = t0, c1 = col } = {}) {
      const d = norm(add(p1, p0, -1)), u = norm(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : UP)), w = cross(d, u);
      const ring = (p, r, i) => { const a = 6.2832 * i / k, o = [u[0] * Math.cos(a) + w[0] * Math.sin(a), u[1] * Math.cos(a) + w[1] * Math.sin(a), u[2] * Math.cos(a) + w[2] * Math.sin(a)]; return [add(p, o, r), norm(add(o, UP, 0.6))]; };
      for (let i = 0; i < k; i++) {
        const [a, na] = ring(p0, r0, i), [b, nb] = ring(p0, r0, i + 1), [c, nc] = ring(p1, r1, i), [e, ne] = ring(p1, r1, i + 1);
        v(a, na, col, t0); v(c, nc, c1, t1); v(b, nb, col, t0); v(b, nb, col, t0); v(c, nc, c1, t1); v(e, ne, c1, t1);
      }
    },
    build() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setAttribute('aSide', new THREE.Float32BufferAttribute(side, 3));
      g.setAttribute('aTip', new THREE.Float32BufferAttribute(tip, 1));
      g.setAttribute('aTint', new THREE.Float32BufferAttribute(new Float32Array(tip.length), 1));
      return g;
    },
  };
  return S;
}

const THIN = [[0, 1], [1, 0.7]], STEM = [[0, 1], [0.5, 0.9], [1, 0.7]];

// Each draws one plant into S. rng repeats for hi and lo, so the two are the same plant; lo leaves parts out.
const DRAW = {
  /** Buttercup: a few thin stems, a yellow flower of five petals on each, small leaves at the foot. */
  buttercup(S, { rnd, R }, C, lo) {
    const n = 2 + Math.floor(rnd() * 3);
    for (let i = 0; i < n; i++) {
      const h = R(0.2, 0.38), la = rnd() * 6.283, top = S.blade({ x: R(-0.04, 0.04), z: R(-0.04, 0.04), h, w: lo ? 0.012 : 0.006, a: rnd() * 3, la, L: R(0.1, 0.3) * h, c0: shade(C.stem, 0.6), c1: C.stem, rows: lo ? THIN : STEM })(1), ph = rnd() * 6;
      if (lo) { if (i < 2) S.disc(top, 0.032, 4, C.yellow); continue; }
      for (let k = 0; k < 5; k++) { const a = ph + k * 1.2566; S.leaf(top, [Math.cos(a), 0.4, Math.sin(a)], 0.024, 0.021, C.yellow, { cTip: shade(C.yellow, 1.12), at: 0.6 }); }
    }
    if (!lo) for (let k = 0; k < 4; k++) { const a = rnd() * 6.283; S.leaf([0, 0.005, 0], [Math.cos(a), R(0.5, 0.9), Math.sin(a)], R(0.06, 0.1), 0.04, shade(C.leaf, 0.8), { t: 0.2, cTip: C.leaf }); }
  },
  /** Ox-eye daisy: white rays round a yellow middle. */
  daisy(S, { rnd, R }, C, lo) {
    const n = 1 + Math.floor(rnd() * 3);
    for (let i = 0; i < n; i++) {
      const h = R(0.28, 0.48), top = S.blade({ x: R(-0.05, 0.05), z: R(-0.05, 0.05), h, w: lo ? 0.012 : 0.006, a: rnd() * 3, la: rnd() * 6.283, L: R(0.08, 0.25) * h, c0: shade(C.stem, 0.6), c1: C.stem, rows: lo ? THIN : STEM })(1), ph = rnd() * 6;
      if (lo) { S.disc(top, 0.034, 5, C.white, { cMid: C.yellow }); continue; }
      for (let k = 0; k < 10; k++) { const a = ph + k * 0.6283; S.leaf(top, [Math.cos(a), 0.14, Math.sin(a)], 0.03, 0.011, C.white, { at: 0.6 }); }
      S.disc(add(top, UP, 0.004), 0.009, 5, C.yellow, { cup: 0.004 });
    }
    if (!lo) for (let k = 0; k < 3; k++) { const a = rnd() * 6.283; S.leaf([0, 0.005, 0], [Math.cos(a), R(0.6, 1.0), Math.sin(a)], R(0.07, 0.11), 0.028, shade(C.leaf, 0.8), { t: 0.2, cTip: C.leaf }); }
  },
  /** An umbel (yarrow, wild carrot): a tall stem with a flat-topped head of small cream flowers on rays. */
  umbel(S, { rnd, R }, C, lo) {
    const h = R(0.5, 0.85), la = rnd() * 6.283, pt = S.blade({ h, w: lo ? 0.014 : 0.008, a: rnd() * 3, la, L: R(0.05, 0.15) * h, c0: shade(C.stem, 0.55), c1: C.stem, rows: lo ? THIN : STEM, sw: 0.8 }), hub = pt(0.9), top = pt(1);
    if (lo) { S.disc(add(top, UP, 0.02), 0.065, 6, C.cream, { t: 0.8, cup: 0.015 }); return; }
    for (let k = 0; k < 9; k++) {
      const a = k * 0.698 + rnd(), r = k ? R(0.045, 0.085) : 0, c = [top[0] + Math.cos(a) * r, top[1] + 0.03 - r * r * 3, top[2] + Math.sin(a) * r];
      S.tri(hub, add(c, [0.004, 0, 0]), add(c, [-0.004, 0, 0]), C.stem, { t: 0.8 }); S.disc(c, R(0.022, 0.03), 5, C.cream, { t: 0.8, cup: 0.006, cMid: shade(C.cream, 0.9) });
    }
    for (let k = 0; k < 3; k++) { const a = rnd() * 6.283, p = pt(R(0.15, 0.5)); S.leaf(p, [Math.cos(a), 0.5, Math.sin(a)], R(0.1, 0.16), 0.05, shade(C.leaf, 0.85), { t: 0.3, cTip: C.stem }); }
  },
  /** Knapweed or clover: purple tufts on wiry stems. */
  knapweed(S, { rnd, R }, C, lo) {
    const n = 2 + Math.floor(rnd() * 2);
    for (let i = 0; i < n; i++) {
      const h = R(0.3, 0.55), pt = S.blade({ x: R(-0.05, 0.05), z: R(-0.05, 0.05), h, w: lo ? 0.012 : 0.007, a: rnd() * 3, la: rnd() * 6.283, L: R(0.1, 0.3) * h, c0: shade(C.stem, 0.55), c1: shade(C.stem, 0.9), rows: lo ? THIN : STEM }), top = pt(1);
      if (lo) { S.disc(top, 0.03, 3, C.purple); continue; }
      S.disc(top, 0.012, 5, shade(C.leaf, 0.7), { cup: -0.014 });                                   // the green cup under the flower
      for (let k = 0; k < 8; k++) { const a = k * 0.785 + rnd(); S.leaf(top, [Math.cos(a), R(0.5, 1.3), Math.sin(a)], R(0.022, 0.03), 0.008, C.purple, { cTip: shade(C.purple, 1.25), at: 0.5 }); }
      const a = rnd() * 6.283, p = pt(R(0.25, 0.55)); S.leaf(p, [Math.cos(a), 0.7, Math.sin(a)], R(0.06, 0.1), 0.018, shade(C.leaf, 0.85), { t: 0.4 });
    }
  },
  /** Dock: broad leaves from the root and a rust-brown stalk in seed. */
  dock(S, { rnd, R }, C, lo) {
    const n = lo ? 4 : 7;
    for (let k = 0; k < n; k++) {
      const a = k * 6.283 / n + R(-0.3, 0.3), len = R(0.22, 0.42), up = R(0.45, 1.2), d = norm([Math.cos(a), up, Math.sin(a)]), mid = add([0, 0.01, 0], d, len * 0.55);
      S.leaf([0, 0.01, 0], d, len * 0.55, R(0.08, 0.12), shade(C.leaf, 0.7), { t: 0.25, at: 0.8, cTip: C.leaf });
      S.leaf(add(mid, d, -len * 0.12), [d[0], d[1] - 0.55, d[2]], len * 0.6, R(0.08, 0.11), shade(C.leaf, 0.95), { t: 0.4, at: 0.3, cTip: shade(C.stem, 0.95) });   // the leaf's outer half, bent over
    }
    if (!lo || rnd() < 2) { const h = R(0.5, 0.85); S.blade({ h, w: lo ? 0.02 : 0.011, a: rnd() * 3, la: rnd() * 6.283, L: R(0.03, 0.12) * h, c0: shade(C.stem, 0.6), c1: C.rust, rows: lo ? [[0, 1], [0.6, 2.4], [1, 0]] : [[0, 1], [0.5, 0.9], [0.62, 3.2], [0.85, 2.6], [1, 0]], sw: 0.7 }); }
  },
  /** A fern: fronds arching out from the root, toothed along their edges. */
  fern(S, { rnd, R }, C, lo) {
    const n = lo ? 5 : 8, rows = lo ? 3 : 9;
    for (let k = 0; k < n; k++) {
      const a = k * 6.283 / n + R(-0.3, 0.3), len = R(0.45, 0.8), wid = len * R(0.26, 0.34), dx = Math.cos(a), dz = Math.sin(a), ax = [-dz, 0, dx], rise = R(0.75, 1.05), c0 = shade(C.fern, 0.7), c1 = blend(C.fern, C.stem, 0.5);
      const at = s => [dx * len * s * (1 - 0.15 * s), 0.02 + len * (rise * s - 0.82 * s * s), dz * len * s * (1 - 0.15 * s)];
      const w = (s, i) => wid * Math.sin(Math.PI * (0.12 + 0.88 * s)) * (lo || i % 2 ? 1 : 0.5) * (s >= 1 ? 0 : 1);   // every other row drawn in: the teeth of its leaflets
      for (let i = 0; i < rows; i++) {
        const s0 = i / rows, s1 = (i + 1) / rows, p0 = at(s0), p1 = at(s1), w0 = w(s0, i) / 2, w1 = w(s1, i + 1) / 2, ca = blend(c0, c1, s0), cb = blend(c0, c1, s1), n = norm([dx * 0.4, 1, dz * 0.4]), o = { n, t: s0 * 0.5, tb: s0 * 0.5, tc: s1 * 0.5, cb: ca, cc: cb };
        S.tri(add(p0, ax, -w0), add(p0, ax, w0), add(p1, ax, w1), ca, o);
        if (w1 > 0) S.tri(add(p0, ax, -w0), add(p1, ax, w1), add(p1, ax, -w1), ca, { n, t: s0 * 0.5, tb: s1 * 0.5, tc: s1 * 0.5, cb, cc: cb });
      }
    }
  },
  /** Reed: long narrow leaves standing out of the water. */
  reed(S, { rnd, R }, C, lo) {
    const n = lo ? 5 : 9;
    for (let k = 0; k < n; k++) { const h = R(1.0, 1.9); S.blade({ x: R(-0.1, 0.1), z: R(-0.1, 0.1), h, w: lo ? 0.036 : 0.024, a: rnd() * 3, la: rnd() * 6.283, L: R(0.08, 0.42) * h, c0: shade(C.reed, 0.5), c1: blend(C.reed, C.stem, 0.6), rows: lo ? [[0, 1], [1, 0]] : [[0, 1], [0.35, 0.95], [0.7, 0.7], [1, 0]], sw: 0.55 }); }
  },
  /** Cattail: reed leaves round one or two stalks with a brown head. */
  cattail(S, { rnd, R }, C, lo) {
    const n = lo ? 3 : 6;
    for (let k = 0; k < n; k++) { const h = R(0.9, 1.6); S.blade({ x: R(-0.09, 0.09), z: R(-0.09, 0.09), h, w: lo ? 0.036 : 0.024, a: rnd() * 3, la: rnd() * 6.283, L: R(0.08, 0.35) * h, c0: shade(C.reed, 0.5), c1: blend(C.reed, C.stem, 0.6), rows: lo ? [[0, 1], [1, 0]] : [[0, 1], [0.35, 0.95], [0.7, 0.7], [1, 0]], sw: 0.55 }); }
    for (let k = 0, m = 1 + Math.floor(rnd() * 2); k < m; k++) {
      const h = R(1.3, 1.85), pt = S.blade({ x: R(-0.05, 0.05), z: R(-0.05, 0.05), h, w: lo ? 0.018 : 0.011, a: rnd() * 3, la: rnd() * 6.283, L: R(0.02, 0.08) * h, c0: shade(C.reed, 0.55), c1: C.stem, rows: THIN, sw: 0.45 });
      S.tube(pt(0.8), pt(0.92), 0.014, 0.014, lo ? 3 : 6, C.brown, { t0: 0.36, t1: 0.42, c1: shade(C.brown, 1.15) });
    }
  },
  /** A water lily's leaf: a round pad with a notch, lying on the water. */
  lilypad(S, { rnd, R }, C, lo) {
    const ph = rnd() * 6, amp = R(0.004, 0.009);
    S.disc([0, 0, 0], 0.25, lo ? 7 : 13, shade(C.pad, 0.85), { t: 0, cMid: shade(C.pad, 1.2), gap: 0.5, wave: a => 0.003 + amp * Math.sin(a * 3 + ph) });
  },
  /** A pad with the flower on it: two rings of white petals round a yellow middle. */
  lilyflower(S, rng, C, lo) {
    DRAW.lilypad(S, rng, C, lo);
    const { rnd, R } = rng, c = [R(-0.05, 0.05), 0.012, R(-0.05, 0.05)], ph = rnd() * 6;
    for (let k = 0, n = lo ? 6 : 9; k < n; k++) { const a = ph + k * 6.283 / n; S.leaf(c, [Math.cos(a), 0.5, Math.sin(a)], 0.085, 0.036, C.white, { t: 0, cTip: shade(C.white, 1.05) }); }
    if (!lo) for (let k = 0; k < 7; k++) { const a = ph + 0.4 + k * 0.8976; S.leaf(c, [Math.cos(a), 1.3, Math.sin(a)], 0.065, 0.03, C.white, { t: 0 }); }
    S.disc(add(c, UP, 0.02), 0.016, 5, C.yellow, { t: 0, cup: 0.01 });
  },
  /** A shrub: stems fanning out from the root, leaves in pairs along them. About 1.2 m. */
  shrub(S, { rnd, R }, C, lo) {
    const n = lo ? 10 : 22;
    for (let k = 0; k < n; k++) {
      const a = k * 2.4 + R(-0.3, 0.3), out = R(0.1, 1.1), len = R(0.7, 1.3), d = norm([Math.cos(a) * out, 1, Math.sin(a) * out]), end = add([0, 0, 0], d, len), droop = R(0.05, 0.25) * len;
      const at = s => [end[0] * s, end[1] * s - droop * s * s, end[2] * s], ax = norm(cross(d, UP)), wide = [ax[0] * 0.007, 0, ax[2] * 0.007];
      for (let i = 0; i < 3; i++) { const p0 = at(i / 3), p1 = at((i + 1) / 3); S.tri(add(p0, wide, -1), add(p0, wide), p1, C.twig, { t: i / 3 * 0.35, tb: i / 3 * 0.35, tc: (i + 1) / 3 * 0.35 }); }
      for (let i = 0, m = lo ? 8 : 30; i < m; i++) {
        const s = 0.12 + 0.88 * (i + rnd() * 0.6) / m, p = add(at(s), [R(-0.08, 0.08), R(-0.06, 0.06), R(-0.08, 0.08)]), sd = i % 2 ? 1 : -1, tw = R(-0.7, 0.7);
        S.leaf(p, [ax[0] * sd + d[0] * 0.6 + tw * d[2], R(-0.2, 0.8), ax[2] * sd + d[2] * 0.6 - tw * d[0]], (lo ? 2.2 : 1) * R(0.11, 0.17), (lo ? 2.2 : 1) * R(0.06, 0.085), shade(C.shrub, R(0.55, 0.9)), { t: s * 0.35, cTip: shade(C.shrub, R(0.9, 1.25)) });
      }
    }
  },
  /** A sapling: a thin trunk, branches reaching up and out, light leaves along them. About 2.6 m. */
  sapling(S, { rnd, R }, C, lo) {
    const h = R(2.2, 3.0), bend = [R(-0.12, 0.12), 0, R(-0.12, 0.12)], trunk = s => [bend[0] * s * s * h, h * s, bend[2] * s * s * h], segs = lo ? 2 : 5;
    for (let i = 0; i < segs; i++) S.tube(trunk(i / segs), trunk((i + 1) / segs), 0.03 * (1 - 0.8 * i / segs), 0.03 * (1 - 0.8 * (i + 1) / segs), lo ? 3 : 5, C.bark, { t0: i / segs * 0.1, t1: (i + 1) / segs * 0.1 });
    const leafy = (p, d, t) => S.leaf(p, d, (lo ? 2.1 : 1) * R(0.1, 0.15), (lo ? 2.1 : 1) * R(0.06, 0.085), shade(C.birch, R(0.65, 0.95)), { t, cTip: shade(C.birch, R(1.0, 1.25)), at: 0.45 });
    for (let k = 0, n = lo ? 8 : 16; k < n; k++) {
      const s0 = 0.3 + 0.66 * k / (n - 1), p0 = trunk(s0), a = k * 2.4 + R(-0.4, 0.4), len = (1.05 - 0.75 * s0) * R(0.8, 1.2), d = norm([Math.cos(a), R(0.5, 1.0), Math.sin(a)]), ax = norm(cross(d, UP));
      const at = s => add(add(p0, d, len * s), UP, -0.12 * len * s * s), wide = [ax[0] * 0.006, 0, ax[2] * 0.006];
      S.tri(add(p0, wide, -1), add(p0, wide), at(1), C.bark, { t: s0 * 0.1, tb: s0 * 0.1, tc: 0.2 });
      for (let i = 0, m = lo ? 5 : 20; i < m; i++) { const s = 0.15 + 0.85 * (i + rnd() * 0.6) / m, sd = i % 2 ? 1 : -1; leafy(add(at(s), [R(-0.07, 0.07), R(-0.07, 0.07), R(-0.07, 0.07)]), [ax[0] * sd + d[0] * 0.5, R(-0.6, 0.4), ax[2] * sd + d[2] * 0.5], 0.1 + 0.12 * s); }
    }
    for (let i = 0, m = lo ? 6 : 18; i < m; i++) { const a = rnd() * 6.283; leafy(trunk(R(0.8, 1)), [Math.cos(a), R(0.0, 1.2), Math.sin(a)], 0.2); }
  },
};

const CACHE = new WeakMap();
/** The colours the shapes are drawn in, from the material set's palette. */
function colours(mats) {
  const c = k => mats.color(k), mix = (a, b, t) => c(a).lerp(c(b), t);
  return { stem: c('stem'), leaf: c('leaf'), bush: c('bush'), fern: mix('leafPine', 'leaf', 0.4), reed: mix('leaf', 'bush', 0.5), pad: mix('bush', 'leafPine', 0.35), shrub: mix('bush', 'leafPine', 0.45), birch: mix('stem', 'bush', 0.35),
    yellow: c('gorse'), white: c('daisy'), cream: mix('daisy', 'gorse', 0.08), purple: c('heather'), rust: mix('terracotta', 'soil', 0.45), brown: mix('soil', 'terracotta', 0.15), twig: mix('soil', 'stem', 0.35), bark: mix('soil', 'daisy', 0.3) };
}

/** How many different shapes a kind has. */
export const plantVariants = kind => (kind === 'shrub' || kind === 'sapling' ? 2 : 3);

/** One shape of a kind as { hi, lo } geometries, in the material set's colours. They are kept and shared. */
export function plantGeos(mats, kind, variant = 0) {
  if (!DRAW[kind]) throw new Error(`unknown plant "${kind}"`);
  let m = CACHE.get(mats); if (!m) CACHE.set(mats, m = new Map());
  const id = kind + ':' + variant; if (m.has(id)) return m.get(id);
  const C = colours(mats), seed = PLANT_KINDS.indexOf(kind) * 101 + variant * 13 + 7, make = lo => { const S = shape(); DRAW[kind](S, makeRng(seed), C, lo); const g = S.build(); g.userData.shared = true; return g; };
  const out = { hi: make(false), lo: make(true) };
  m.set(id, out);
  return out;
}
