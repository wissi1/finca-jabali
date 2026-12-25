import * as THREE from 'three';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

/**
 * Collects geometry per palette key and merges it into one mesh per key on build().
 * Ported from the Finca Jabalí walkthrough: a whole house is a handful of draw calls.
 *
 *   const B = new Builder();
 *   B.box('wood', x0, x1, y0, y1, z0, z1);
 *   B.cyl('oldwood', [0, 0, 0], [0, 2, 0], 0.05, 0.04, 6);
 *   B.build(group, mats);
 *
 * Set B.clipY = h to cut everything drawn afterwards at height h (a section, as in an architect's model).
 * B.place({ x, y, z, yaw, s }, () => …) draws with a transform, so a part written at the origin can go anywhere.
 * Set B.fine = true and the parts that have a detailed build draw that one (an object sets it with isFine).
 */

// Sutherland–Hodgman against the half-space y <= h; vertices are arrays [x, y, z, ...attributes], interpolated linearly
function clipBelow(P, h) {
  const out = [];
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], ain = a[1] <= h, bin = b[1] <= h;
    if (ain) out.push(a);
    if (ain !== bin) { const t = (h - a[1]) / (b[1] - a[1]); out.push(a.map((v, k) => v + (b[k] - v) * t)); }
  }
  return out;
}

/**
 * Whether to draw the detailed builds: detail 'fine' or 'simple' says so; 'auto' (or nothing) follows the style, which is
 * fine in the Realistic style only. Detail and style are independent: a fine plant can be drawn in Ink, a simple one in Realistic.
 */
export const DETAILS = ['auto', 'simple', 'fine'];
export const isFine = (mats, detail = 'auto') => detail === 'fine' || (detail !== 'simple' && !!mats?.style?.fine);

export class Builder {
  constructor() { this.parts = new Map(); this.clipY = Infinity; this.m = null; this.fine = false; }

  /** Draw fn with a transform: moved to (x, y, z), turned by yaw about y, scaled by s. Nests. */
  place({ x = 0, y = 0, z = 0, yaw = 0, s = 1 } = {}, fn) {
    const prev = this.m, m = new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), yaw), V3(s, s, s));
    this.m = prev ? prev.clone().multiply(m) : m;
    try { fn(this); } finally { this.m = prev; }
    return this;
  }

  /** Draw fn with any transform m (a Matrix4) after the current one: for a part that tilts, as a lounger's raised back. Nests. */
  transform(m, fn) {
    const prev = this.m;
    this.m = prev ? prev.clone().multiply(m) : m.clone();
    try { fn(this); } finally { this.m = prev; }
    return this;
  }

  part(key) {
    let p = this.parts.get(key);
    if (!p) this.parts.set(key, p = { pos: [], nor: [], uv: [], idx: [] });
    return p;
  }

  /**
   * A flat polygon from [x, y, z] points, convex or not; opt.n flips it to face that direction, opt.uv maps a point to [u, v].
   * Without opt.uv the UVs are metres in the polygon's plane, measured from the origin, so neighbours in one plane continue
   * each other's texture; on an upright face u runs level and v up.
   */
  poly(key, pts, opt = {}) {
    const p = this.part(key); let P = pts.map(v => V3(v[0], v[1], v[2]));
    if (this.m) { P.forEach(q => q.applyMatrix4(this.m)); if (opt.n) opt = { ...opt, n: V3(opt.n[0], opt.n[1], opt.n[2]).transformDirection(this.m).toArray() }; }
    // the facing from the whole outline (Newell), not from one corner, which may point the other way where the outline turns in
    const n = V3(0, 0, 0);
    for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; n.x += (a.y - b.y) * (a.z + b.z); n.y += (a.z - b.z) * (a.x + b.x); n.z += (a.x - b.x) * (a.y + b.y); }
    if (n.lengthSq() < 1e-24) return;
    n.normalize();
    if (opt.n && n.dot(V3(opt.n[0], opt.n[1], opt.n[2])) < 0) { P = P.slice().reverse(); n.negate(); }
    const e1 = Math.abs(n.y) < 0.2 ? V3(0, 1, 0).cross(n).normalize() : P[1].clone().sub(P[0]).normalize(), e2 = n.clone().cross(e1), base = p.pos.length / 3;
    if (this.clipY < Infinity) { P = clipBelow(P.map(q => [q.x, q.y, q.z]), this.clipY).map(q => V3(q[0], q[1], q[2])); if (P.length < 3) return; }
    for (const q of P) {
      p.pos.push(q.x, q.y, q.z); p.nor.push(n.x, n.y, n.z);
      if (opt.uv) { const u = opt.uv(q); p.uv.push(u[0], u[1]); } else p.uv.push(q.dot(e1), q.dot(e2));
    }
    // a convex outline is a fan from its first corner; one that turns in is cut into triangles that stay inside it
    const at = P.map(q => new THREE.Vector2(q.dot(e1), q.dot(e2))), turn = (a, b, c) => (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
    let convex = true;
    for (let i = 0; i < at.length && convex; i++) convex = turn(at[(i + at.length - 1) % at.length], at[i], at[(i + 1) % at.length]) > -1e-9;
    if (convex) { for (let i = 1; i < P.length - 1; i++) p.idx.push(base, base + i, base + i + 1); return; }
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(at, [])) {
      if (turn(at[a], at[b], at[c]) >= 0) p.idx.push(base + a, base + b, base + c); else p.idx.push(base + a, base + c, base + b);
    }
  }

  /** An axis-aligned box from its bounds. */
  box(key, x0, x1, y0, y1, z0, z1) {
    this.poly(key, [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]]); this.poly(key, [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]]);
    this.poly(key, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]); this.poly(key, [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]]);
    this.poly(key, [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]]); this.poly(key, [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]]);
  }

  /** A slab of thickness t below a flat polygon. */
  slab(key, pts, t) {
    this.poly(key, pts, { n: [0, 1, 0] }); this.poly(key, pts.map(p => [p[0], p[1] - t, p[2]]), { n: [0, -1, 0] });
    const c = pts.reduce((a, p) => [a[0] + p[0] / pts.length, a[1] + p[1] / pts.length, a[2] + p[2] / pts.length], [0, 0, 0]);
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      this.poly(key, [a, b, [b[0], b[1] - t, b[2]], [a[0], a[1] - t, a[2]]], { n: [(a[0] + b[0]) / 2 - c[0], 0, (a[2] + b[2]) / 2 - c[2]] });
    }
  }

  /** Any three.js geometry, transformed by matrix m. */
  geo(key, g, m = new THREE.Matrix4(), us = 1, vs = 1) {
    if (this.m) m = this.m.clone().multiply(m);
    const p = this.part(key), base = p.pos.length / 3, pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv;
    const nm = new THREE.Matrix3().getNormalMatrix(m), v = V3();
    if (this.clipY < Infinity) return this.#geoClipped(p, g, m, nm, us, vs);
    for (let i = 0; i < pa.count; i++) {
      v.fromBufferAttribute(pa, i).applyMatrix4(m); p.pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(na, i).applyMatrix3(nm).normalize(); p.nor.push(v.x, v.y, v.z);
      p.uv.push(ua ? ua.getX(i) * us : 0, ua ? ua.getY(i) * vs : 0);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) p.idx.push(base + g.index.getX(i));
    else for (let i = 0; i < pa.count; i++) p.idx.push(base + i);
  }

  #geoClipped(p, g, m, nm, us, vs) {
    const pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv, v = V3(), w = V3();
    const vert = i => { v.fromBufferAttribute(pa, i).applyMatrix4(m); w.fromBufferAttribute(na, i).applyMatrix3(nm).normalize(); return [v.x, v.y, v.z, w.x, w.y, w.z, ua ? ua.getX(i) * us : 0, ua ? ua.getY(i) * vs : 0]; };
    const n = g.index ? g.index.count : pa.count, at = k => g.index ? g.index.getX(k) : k;
    for (let k = 0; k < n; k += 3) {
      const P = clipBelow([vert(at(k)), vert(at(k + 1)), vert(at(k + 2))], this.clipY); if (P.length < 3) continue;
      const base = p.pos.length / 3;
      for (const q of P) { p.pos.push(q[0], q[1], q[2]); p.nor.push(q[3], q[4], q[5]); p.uv.push(q[6], q[7]); }
      for (let i = 1; i < P.length - 1; i++) p.idx.push(base, base + i, base + i + 1);
    }
  }

  /** A tapered cylinder from point a (radius r0) to point b (radius r1). */
  cyl(key, a, b, r0, r1, seg = 8, open = true) {
    const A = V3(a[0], a[1], a[2]), Bv = V3(b[0], b[1], b[2]), d = Bv.clone().sub(A), len = d.length();
    const g = new THREE.CylinderGeometry(r1, r0, len, seg, 1, open);
    const m = new THREE.Matrix4().compose(A.clone().add(Bv).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize()), V3(1, 1, 1));
    this.geo(key, g, m, 6.283 * Math.max(r0, r1), len); g.dispose();
  }

  /** A chain of tapered cylinders through pts with radii rads. */
  tube(key, pts, rads, seg = 7) {
    for (let i = 0; i < pts.length - 1; i++) this.cyl(key, pts[i], pts[i + 1], rads[i], rads[i + 1], seg);
  }

  /** A smooth-shaded ellipsoid. */
  ball(key, c, rx, ry, rz, det = 1) {
    const g = new THREE.IcosahedronGeometry(1, det), pa = g.attributes.position, na = g.attributes.normal;
    for (let i = 0; i < pa.count; i++) na.setXYZ(i, pa.getX(i), pa.getY(i), pa.getZ(i));
    this.geo(key, g, new THREE.Matrix4().compose(V3(c[0], c[1], c[2]), new THREE.Quaternion(), V3(rx, ry, rz))); g.dispose();
  }

  /** One merged mesh per palette key, added to parent. */
  build(parent, mats, { cast = true, receive = true } = {}) {
    const out = [];
    for (const [key, p] of this.parts) {
      if (!p.idx.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(p.nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(p.uv, 2));
      g.setIndex(p.idx);
      const m = new THREE.Mesh(g, mats.get(key));
      m.name = key; m.castShadow = cast && !m.material.transparent && !(m.material.transmission > 0); m.receiveShadow = receive;   // see-through surfaces (glass in the Realistic style) let the sun in
      parent.add(m); out.push(m);
    }
    return out;
  }
}
