import * as THREE from 'three';
import { vnoise } from './random.js';

// Geometry for the finely built parts: timber with eased edges, folded and rolled cloth, cushions, stalks and leaf blades.
// Everything returns a BufferGeometry with normals and with UVs in metres (so the drawn textures keep their true scale),
// to be handed to a Builder with B.geo(key, geometry, matrix).

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const mix = (a, b, t) => a + (b - a) * t;
const frac = x => x - Math.floor(x);

/**
 * The outline of a rounded rectangle in a plane (a, b), counter-clockwise: [{ p: [a, b], n: [na, nb] }].
 * seg: segments per corner; div: pieces each straight side is cut into (for a surface that is pushed about afterwards).
 */
export function roundedRect(a0, a1, b0, b1, r = 0, seg = 3, div = 1) {
  r = Math.max(0, Math.min(r, (a1 - a0) / 2, (b1 - b0) / 2));
  const out = [], C = [[a1 - r, b0 + r, -Math.PI / 2], [a1 - r, b1 - r, 0], [a0 + r, b1 - r, Math.PI / 2], [a0 + r, b0 + r, Math.PI]];
  C.forEach(([ca, cb, t0], ci) => {
    for (let k = 0; k <= seg; k++) { const t = t0 + Math.PI / 2 * k / seg, c = Math.cos(t), s = Math.sin(t); out.push({ p: [ca + r * c, cb + r * s], n: [c, s] }); }
    const from = out[out.length - 1], [na, nb] = C[(ci + 1) % 4], t1 = t0 + Math.PI / 2, to = [na + r * Math.cos(t1), nb + r * Math.sin(t1)];
    for (let k = 1; k < div; k++) out.push({ p: [mix(from.p[0], to[0], k / div), mix(from.p[1], to[1], k / div)], n: from.n });
  });
  return out;
}

/**
 * The outline of a convex polygon (pts [a, b], counter-clockwise) with each corner rounded to its radius (radii: one for
 * all, or one per corner), seg segments per corner: [{ p, n }]. For a board that is not square in section, such as a stave.
 */
export function roundedPoly(pts, radii = 0, seg = 2) {
  const n = pts.length, out = [], edgeN = i => { const a = pts[i], b = pts[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; };
  for (let i = 0; i < n; i++) {
    const r = Array.isArray(radii) ? radii[i] : radii, n0 = edgeN((i + n - 1) % n), n1 = edgeN(i), k = 1 + n0[0] * n1[0] + n0[1] * n1[1];
    const c = [pts[i][0] - r * (n0[0] + n1[0]) / k, pts[i][1] - r * (n0[1] + n1[1]) / k], t0 = Math.atan2(n0[1], n0[0]); let t1 = Math.atan2(n1[1], n1[0]); if (t1 < t0) t1 += 2 * Math.PI;
    for (let j = 0; j <= seg; j++) { const t = t0 + (t1 - t0) * j / seg; out.push({ p: [c[0] + r * Math.cos(t), c[1] + r * Math.sin(t)], n: [Math.cos(t), Math.sin(t)] }); }
  }
  return out;
}

/** A tapered round rod from a (radius r0) to b (radius r1), as a turned leg or a pipe: like B.cyl, but u of its UVs runs along it (the wood's grain). */
export function rod(B, key, a, b, r0, r1 = r0, seg = 12) {
  const A = V3(...a), Bv = V3(...b), d = Bv.clone().sub(A), len = d.length(), g = new THREE.CylinderGeometry(r1, r0, len, seg, 1, false), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * len + a[0] * 3.1, uv.getX(i) * 2 * Math.PI * r0 + a[2] * 1.7);
  B.geo(key, g, new THREE.Matrix4().compose(A.clone().add(Bv).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize()), V3(1, 1, 1))); g.dispose();
}

/**
 * A turned body (a vessel, a knob, a table top) from a profile [[r, y], …] spun about the y axis, drawn into a Builder.
 * Run the profile up the outside (and back down the inside of an open vessel) so its faces look outward.
 * UVs in metres: round and along the profile, or with planar the body's own (x, z), for a disc of wood. m: where it goes.
 */
export function turned(B, key, prof, { seg = 40, at = [0, 0, 0], m, planar = false } = {}) {
  const P = prof.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-5), y)), g = new THREE.LatheGeometry(P, seg), uv = g.attributes.uv, pa = g.attributes.position;
  const len = [0]; for (let j = 1; j < P.length; j++) len.push(len[j - 1] + P[j].distanceTo(P[j - 1]));
  const rm = Math.max(...prof.map(p => p[0]));
  for (let i = 0; i <= seg; i++) for (let j = 0; j < P.length; j++) { const k = i * P.length + j; planar ? uv.setXY(k, pa.getX(k), pa.getZ(k)) : uv.setXY(k, i / seg * 2 * Math.PI * rm, len[j]); }
  B.geo(key, g, m || new THREE.Matrix4().makeTranslation(...at)); g.dispose();
}

/**
 * The outline of a ribbon of thickness t along an open path in a plane: cloth seen edge-on, with half-round ends.
 * Counter-clockwise, [{ p, n }]. Bends of the path must be wider than t / 2.
 */
export function ribbon(path, t, capSeg = 4) {
  const n = path.length, h = t / 2, L = [], R = [], T = [];
  for (let i = 0; i < n; i++) {
    const a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
    T.push(Math.atan2(dy, dx));
    L.push({ p: [path[i][0] + nx * h, path[i][1] + ny * h], n: [nx, ny] });
    R.push({ p: [path[i][0] - nx * h, path[i][1] - ny * h], n: [-nx, -ny] });
  }
  const cap = (c, a0) => { const o = []; for (let k = 1; k < capSeg; k++) { const a = a0 + Math.PI * k / capSeg; o.push({ p: [c[0] + h * Math.cos(a), c[1] + h * Math.sin(a)], n: [Math.cos(a), Math.sin(a)] }); } return o; };
  // out along the right side, round the far end, back along the left side, round the near end
  return [...R, ...cap(path[n - 1], T[n - 1] - Math.PI / 2), ...L.reverse(), ...cap(path[0], T[0] + Math.PI / 2)];
}

/**
 * Sweeps a closed outline (counter-clockwise in its plane) along x from x0 to x1, the ends rounded over `bevel`.
 * Local axes: x along the sweep, y and z the outline's a and b. UVs in metres: u along the sweep, v round the outline.
 */
export function sweep(outline, x0, x1, { bevel = 0, bevelSeg = 2, steps = 1, uvo = [0, 0] } = {}) {
  const n = outline.length, pos = [], nor = [], uv = [], idx = [], per = [0];
  for (let i = 0; i < n; i++) { const a = outline[i].p, b = outline[(i + 1) % n].p; per.push(per[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  // rings: [x, inset, normal along x, normal share of the outline's]
  const rings = [];
  if (bevel > 0) for (let k = 0; k < bevelSeg; k++) { const th = Math.PI / 2 * (1 - k / bevelSeg); rings.push([x0 + bevel * (1 - Math.sin(th)), bevel * (1 - Math.cos(th)), -Math.sin(th), Math.cos(th)]); }
  for (let k = 0; k <= steps; k++) rings.push([mix(x0 + bevel, x1 - bevel, k / steps), 0, 0, 1]);
  if (bevel > 0) for (let k = 1; k <= bevelSeg; k++) { const th = Math.PI / 2 * k / bevelSeg; rings.push([x1 - bevel * (1 - Math.sin(th)), bevel * (1 - Math.cos(th)), Math.sin(th), Math.cos(th)]); }
  let u = 0;
  rings.forEach(([x, ins, nx, nr], r) => {
    if (r) u += Math.hypot(x - rings[r - 1][0], ins - rings[r - 1][1]);
    for (let i = 0; i <= n; i++) {
      const o = outline[i % n];
      pos.push(x, o.p[0] - o.n[0] * ins, o.p[1] - o.n[1] * ins); nor.push(nx, o.n[0] * nr, o.n[1] * nr); uv.push(u + uvo[0], per[i] + uvo[1]);
    }
  });
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < n; i++) { const a = r * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  // the two end faces
  for (const [r, sx] of [[0, -1], [rings.length - 1, 1]]) {
    const ins = rings[r][1], x = rings[r][0], base = pos.length / 3, P = [], keep = [];
    for (let i = 0; i < n; i++) {
      const o = outline[i], a = o.p[0] - o.n[0] * ins, b = o.p[1] - o.n[1] * ins, q = P[P.length - 1];
      if (q && Math.hypot(a - q.x, b - q.y) < 1e-7) continue;
      P.push(new THREE.Vector2(a, b)); keep.push(i);
    }
    if (P.length > 1 && P[0].distanceTo(P[P.length - 1]) < 1e-7) P.pop();
    if (P.length < 3) continue;
    for (const q of P) { pos.push(x, q.x, q.y); nor.push(sx, 0, 0); uv.push(q.x + uvo[0], q.y + uvo[1]); }
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(P, [])) {
      const ar = (P[j].x - P[i].x) * (P[k].y - P[i].y) - (P[k].x - P[i].x) * (P[j].y - P[i].y);
      if (ar * sx > 0) idx.push(base + i, base + j, base + k); else idx.push(base + i, base + k, base + j);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}

// local sweep axes (x, a, b) for a sweep along world x, y or z
const AXES = { x: new THREE.Matrix4(), y: new THREE.Matrix4().makeBasis(V3(0, 1, 0), V3(0, 0, 1), V3(1, 0, 0)), z: new THREE.Matrix4().makeBasis(V3(0, 0, 1), V3(1, 0, 0), V3(0, 1, 0)) };
/** The matrix that lays a sweep along world x, y or z; its outline's (a, b) are then (y, z), (z, x) or (x, y). */
export const sweepAxis = axis => AXES[axis];

/**
 * A box with eased edges, as sawn timber or a stone slab, drawn into a Builder from its bounds.
 * The grain (u of its UVs) runs along `axis`: by default the longest side. Each board starts somewhere else in the texture.
 */
export function board(B, key, x0, x1, y0, y1, z0, z1, { r = 0.003, axis, seg = 2 } = {}) {
  const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, h = Math.sin(x0 * 12.9898 + y0 * 78.233 + z0 * 37.719 + dx * 3.1) * 43758.5453, uvo = [frac(h) * 1.2, frac(h * 7.3) * 0.3];
  axis ||= dx >= dy && dx >= dz ? 'x' : dz >= dy ? 'z' : 'y';
  const o = { bevel: r, bevelSeg: seg, uvo };
  const g = axis === 'x' ? sweep(roundedRect(y0, y1, z0, z1, r, seg), x0, x1, o) : axis === 'y' ? sweep(roundedRect(z0, z1, x0, x1, r, seg), y0, y1, o) : sweep(roundedRect(x0, x1, y0, y1, r, seg), z0, z1, o);
  B.geo(key, g, AXES[axis]); g.dispose();
}

/**
 * A scatter cushion: two puffed faces that meet in a seam, the corners drawn out a little. It lies in the plane z = 0,
 * w wide (x), h high (y), t thick. `seam` is the closed line of the seam, for piping.
 */
export function pillow(w, h, t, { n = 20, ears = 0.13, seed = 1 } = {}) {
  const pos = [], uv = [], idx = [], N = n + 1;
  const at = (u, v) => [u * w / 2 * (1 - ears * (1 - v * v) * u * u), v * h / 2 * (1 - ears * (1 - u * u) * v * v)];
  for (const sg of [1, -1]) {
    const base = pos.length / 3;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const u = Math.sin((i / n * 2 - 1) * Math.PI / 2), v = Math.sin((j / n * 2 - 1) * Math.PI / 2), [x, y] = at(u, v);
      const puff = Math.pow(Math.max(0, (1 - u * u) * (1 - v * v)), 0.36), lump = 1 + 0.16 * (vnoise(x * 9 + seed * 3.7 + sg, y * 9 + seed) - 0.5) - 0.1 * (1 - puff) * Math.sin(Math.atan2(v, u) * 8 + seed);
      pos.push(x, y, sg * t / 2 * puff * lump); uv.push(x + (sg > 0 ? 0 : w) + seed * 0.37, y + seed * 0.11);
    }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const a = base + j * N + i, b = a + 1, c = a + N, d = c + 1;
      if (sg > 0) idx.push(a, b, d, a, d, c); else idx.push(a, d, b, a, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g.computeVertexNormals();
  const seam = [], m = 10;
  for (let k = 0; k < m; k++) seam.push(at(1, -1 + 2 * k / m)); for (let k = 0; k < m; k++) seam.push(at(1 - 2 * k / m, 1));
  for (let k = 0; k < m; k++) seam.push(at(-1, 1 - 2 * k / m)); for (let k = 0; k < m; k++) seam.push(at(-1 + 2 * k / m, -1));
  return { geometry: g, seam: seam.map(([x, y]) => [x, y, 0]) };
}

/**
 * A tube whose radius changes along a smooth curve through pts ([x, y, z]); radii are spread evenly along it.
 * per: pieces between two points; closed: a ring (keep it in one plane, so its ends meet without a twist).
 */
export function tube(pts, radii, { radial = 8, per = 4, closed = false } = {}) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => V3(p[0], p[1], p[2])), closed, 'centripetal'), S = (closed ? pts.length : pts.length - 1) * per, P = [];
  for (let s = 0; s <= S; s++) P.push(curve.getPoint(s / S));
  const rAt = t => { if (radii.length < 2) return radii[0]; const f = t * (radii.length - 1), i = Math.min(radii.length - 2, Math.floor(f)); return mix(radii[i], radii[i + 1], f - i); };
  const pos = [], nor = [], uv = [], idx = [], T = V3(), N = V3(), Bn = V3(), rm = radii.reduce((a, b) => a + b, 0) / radii.length; let len = 0;
  for (let s = 0; s <= S; s++) {
    T.subVectors(P[closed ? (s + 1) % S : Math.min(S, s + 1)], P[closed ? (s - 1 + S) % S : Math.max(0, s - 1)]).normalize();
    if (s === 0) N.set(0, 0, 1).addScaledVector(T, -T.z).lengthSq() < 0.01 && N.set(1, 0, 0);
    N.addScaledVector(T, -N.dot(T)).normalize(); Bn.crossVectors(T, N);                  // carry the frame along the curve
    if (s) len += P[s].distanceTo(P[s - 1]);
    const p = P[s], r = rAt(s / S);
    for (let k = 0; k <= radial; k++) {
      const a = k / radial * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a), nx = c * N.x + sn * Bn.x, ny = c * N.y + sn * Bn.y, nz = c * N.z + sn * Bn.z;
      pos.push(p.x + nx * r, p.y + ny * r, p.z + nz * r); nor.push(nx, ny, nz); uv.push(k / radial * 2 * Math.PI * rm, len);
    }
  }
  for (let s = 0; s < S; s++) for (let k = 0; k < radial; k++) { const a = s * (radial + 1) + k, b = a + 1, c = a + radial + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}

/**
 * Pushes a geometry's vertices about and works its normals out again. fn(x, y, z) says how far a vertex moves:
 * a number moves it along its normal (a body that swells and dips), [dx, dy, dz] moves it bodily (a sheet that waves).
 * Vertices that share a place and faced the same way stay smooth across their join; real edges stay sharp.
 */
export function soften(g, fn) {
  const p = g.attributes.position, n = g.attributes.normal, old = n.array.slice(), groups = new Map();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = fn(x, y, z), key = Math.round(x * 2e4) + ',' + Math.round(y * 2e4) + ',' + Math.round(z * 2e4);
    (groups.get(key) || groups.set(key, []).get(key)).push(i);
    if (typeof d === 'number') p.setXYZ(i, x + old[i * 3] * d, y + old[i * 3 + 1] * d, z + old[i * 3 + 2] * d); else p.setXYZ(i, x + d[0], y + d[1], z + d[2]);
  }
  g.computeVertexNormals();
  const N = n.array.slice();
  for (const ids of groups.values()) {
    if (ids.length < 2) continue;
    for (const i of ids) {
      let x = 0, y = 0, z = 0;
      for (const j of ids) if (old[i * 3] * old[j * 3] + old[i * 3 + 1] * old[j * 3 + 1] + old[i * 3 + 2] * old[j * 3 + 2] > 0.9) { x += N[j * 3]; y += N[j * 3 + 1]; z += N[j * 3 + 2]; }
      const l = Math.hypot(x, y, z) || 1; n.setXYZ(i, x / l, y / l, z / l);
    }
  }
  p.needsUpdate = n.needsUpdate = true;
  return g;
}

/**
 * A leaf blade: a sheet that bends over, folds along its midrib and waves at the edges.
 * It grows from the origin; lean0 and lean1 are its angles from upright at the stalk and at the tip, leaning toward +z.
 * Its upper face looks toward −z while upright and upward once bent over. UVs map a leaf once: u across, v from stalk to tip.
 * geometry.userData.spine: the midrib, one [x, y, z, nx, ny, nz] per row (n: the upper face's direction there).
 */
export function leafBlade({ length = 0.4, width = 0.17, lean0 = 0.2, lean1 = 1.2, fold = 0.3, wave = 0.04, waves = 3, twist = 0, phase = 0, ns = 26, nt = 5 } = {}) {
  const pos = [], uv = [], idx = [], spine = [], W = 2 * nt + 1, c = V3(0, 0, 0), T = V3(), X = V3(), Nn = V3(), X2 = V3(), N2 = V3();
  for (let i = 0; i <= ns; i++) {
    const s = i / ns, th = mix(lean0, lean1, Math.pow(s, 1.3));
    T.set(0, Math.cos(th), Math.sin(th)); X.set(1, 0, 0); Nn.set(0, Math.sin(th), -Math.cos(th)); spine.push([c.x, c.y, c.z, Nn.x, Nn.y, Nn.z]);
    const tw = twist * s; X2.copy(X).multiplyScalar(Math.cos(tw)).addScaledVector(Nn, Math.sin(tw)); N2.copy(Nn).multiplyScalar(Math.cos(tw)).addScaledVector(X, -Math.sin(tw));
    const half = width / 2 * Math.pow(Math.sin(Math.PI * Math.pow(s, 0.82)), 0.72) * (1 - 0.22 * s ** 4), fo = fold * (1 - 0.4 * s);
    for (let j = -nt; j <= nt; j++) {
      const tt = j / nt, a = Math.abs(tt), lat = tt * half * Math.cos(fo);
      const lift = a * half * Math.sin(fo) + wave * width * a * a * Math.sin(2 * Math.PI * waves * s + phase + (tt < 0 ? 1.9 : 0)) * Math.sin(Math.PI * s);
      pos.push(c.x + X2.x * lat + N2.x * lift, c.y + X2.y * lat + N2.y * lift, c.z + X2.z * lat + N2.z * lift); uv.push(0.5 + 0.5 * tt, s);
    }
    c.addScaledVector(T, length / ns);
  }
  for (let i = 0; i < ns; i++) for (let j = 0; j < W - 1; j++) { const a = i * W + j, b = a + 1, d = a + W, e = d + 1; idx.push(a, d, b, b, d, e); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g.computeVertexNormals(); g.userData.spine = spine;
  return g;
}
