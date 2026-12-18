import * as THREE from 'three';
import { Builder, isFine } from '../../core/builder.js';

// Barrel vaults as the walkthrough's double vault builds them. A vault runs along x; its section is a segmental arch
// over walls: floor at `floor`, walls up to `spring`, the arch rising to `crown`, half width `half`. All in absolute heights.

/** The arch of a vault: radius r, centre height cy, springing angle a0, ring angles ang(i), arch height arcH(zc, z). */
export function vaultProfile({ floor = 0, spring = 1.0, crown = 2.05, half = 1.6, seg = 18 } = {}) {
  const sp = floor + spring, cr = floor + crown, rise = crown - spring;
  const r = (half * half + rise * rise) / (2 * rise), cy = cr - r, a0 = Math.asin((sp - cy) / r);
  return {
    floor, sp, cr, half, r, cy, a0, seg,
    ang: i => a0 + (Math.PI - 2 * a0) * i / seg,
    arcH: (zc, z) => cy + Math.sqrt(Math.max(0, r * r - (z - zc) * (z - zc))),
  };
}

/**
 * The inner face of the arch from x0 to x1 over the vault centred at zc, ring by ring; skip(xa, xb, ring, za, zb) leaves a cell out.
 * UVs in metres: u along the vault, v round the arch from its crown, so a texture runs on unbroken from ring to ring.
 */
export function vaultCeiling(B, key, P, zc, x0, x1, r = P.r, skip = null, outward = false) {
  const nx = skip ? Math.max(1, Math.round((x1 - x0) / 0.0625)) : 1, arcUV = arcUVOf(B, P, zc, r);
  for (let i = 0; i < P.seg; i++) {
    const a = P.ang(i), b = P.ang(i + 1), am = (a + b) / 2, za = zc + r * Math.cos(a), ya = P.cy + r * Math.sin(a), zb = zc + r * Math.cos(b), yb = P.cy + r * Math.sin(b), s = outward ? -1 : 1;
    for (let k = 0; k < nx; k++) {
      const xa = x0 + (x1 - x0) * k / nx, xb = x0 + (x1 - x0) * (k + 1) / nx; if (skip && skip(xa, xb, i, za, zb)) continue;
      B.poly(key, [[xa, ya, za], [xb, ya, za], [xb, yb, zb], [xa, yb, zb]], { n: [0, -Math.sin(am) * s, -Math.cos(am) * s], uv: arcUV });
    }
  }
}

// UVs round a vault's arch: u along it, v the length round the arch from its crown (in the Builder's frame, placed or not)
function arcUVOf(B, P, zc, r) {
  const inv = B.m ? B.m.clone().invert() : null, q0 = new THREE.Vector3();
  return q => { if (inv) q = q0.copy(q).applyMatrix4(inv); return [q.x, r * (Math.atan2(q.y - P.cy, q.z - zc) - Math.PI / 2)]; };
}

/**
 * An arched passage through the wall under a vault (P): `width` wide round x, straight jambs up to `spring`, then a
 * segmental arch up to `crown` (heights above the floor). half(y): its half width at height y; top(x): the arch's height
 * at x; outline(): the edge from the foot of one jamb over the arch to the foot of the other, as [x, y, length along it],
 * with extra points on the jambs above the vault's springing, where the passage starts to cut into the vault.
 */
export function passageArch(P, { x, width, spring, crown }) {
  const h = width / 2, rise = crown - spring, R = (h * h + rise * rise) / (2 * rise), sp = P.floor + spring, cr = P.floor + crown, cy = cr - R;
  const a0 = Math.asin(Math.max(-1, Math.min(1, (sp - cy) / R))), sq = v => Math.sqrt(Math.max(0, v));
  return {
    x, h, R, sp, cr, cy, a0, floor: P.floor,
    rings: Array.from({ length: P.seg + 1 }, (_, i) => P.cy + P.r * Math.sin(P.ang(i))),      // the heights of the vault's ring edges
    half: y => y <= sp ? h : y >= cr ? 0 : sq(R * R - (y - cy) * (y - cy)),
    top: u => cy + sq(R * R - (u - x) * (u - x)),
    outline(steps = 16) {
      const jamb = [P.floor]; for (let y = Math.max(P.floor, P.sp); y < sp - 1e-6; y += 0.1) jamb.push(y);
      const pts = jamb.map(y => [x - h, y]);
      for (let k = 0; k <= steps; k++) { const a = Math.PI - a0 - (Math.PI - 2 * a0) * k / steps; pts.push([x + R * Math.cos(a), cy + R * Math.sin(a)]); }
      for (let k = jamb.length - 1; k >= 0; k--) pts.push([x + h, jamb[k]]);
      let s = 0; return pts.map((p, i) => { if (i) s += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]); return [p[0], p[1], s]; });
    },
  };
}

/**
 * vaultCeiling from x0 to x1 with a passage (passageArch) cut into it on one side of the vault (side +1: toward +z of
 * its centre, −1: toward −z): there the arch is left out below the passage's arch, in thin slices so the edge follows it.
 * outward: the faces look outward, as a shell's do (with a passageBack as the passage).
 */
export function vaultCeilingCut(B, key, P, zc, x0, x1, pass, side, r = P.r, outward = false) {
  const arcUV = arcUVOf(B, P, zc, r), lap = 0.004;          // the vault reaches a few millimetres over the passage's edge: no crack between them
  for (let i = 0; i < P.seg; i++) {
    const A = P.ang(i), C = P.ang(i + 1), am = (A + C) / 2, s = outward ? -1 : 1, n = [0, -Math.sin(am) * s, -Math.cos(am) * s];
    const cut = side * Math.cos(am) > 0 && P.cy + r * Math.min(Math.sin(A), Math.sin(C)) < pass.cr, m = cut ? 8 : 1;
    const z0 = zc + r * Math.cos(A), y0 = P.cy + r * Math.sin(A), z1 = zc + r * Math.cos(C), y1 = P.cy + r * Math.sin(C);
    // slices of the flat strip itself, so it meets the uncut strips beside it edge to edge; one edge exactly at the passage's
    // crown and springing, or the cut, straight between its edges, would reach past the top of the arch
    const ts = Array.from({ length: m + 1 }, (_, j) => j / m);
    if (cut) for (const y of [pass.sp, pass.cr]) { const t = (y - y0) / (y1 - y0); if (t > 1e-6 && t < 1 - 1e-6) ts.push(t); }
    ts.sort((p, q) => p - q);
    for (let j = 0; j < ts.length - 1; j++) {
      const ta = ts[j], tb = ts[j + 1], za = z0 + (z1 - z0) * ta, ya = y0 + (y1 - y0) * ta, zb = z0 + (z1 - z0) * tb, yb = y0 + (y1 - y0) * tb;
      const ha = cut ? Math.max(0, pass.half(ya) - lap) : 0, hb = cut ? Math.max(0, pass.half(yb) - lap) : 0;
      if (ha <= 0 && hb <= 0) { B.poly(key, [[x0, ya, za], [x1, ya, za], [x1, yb, zb], [x0, yb, zb]], { n, uv: arcUV }); continue; }
      const l0 = Math.max(x0, pass.x - ha), l1 = Math.max(x0, pass.x - hb), r0 = Math.min(x1, pass.x + ha), r1 = Math.min(x1, pass.x + hb);
      if (l0 > x0 + 1e-6 || l1 > x0 + 1e-6) B.poly(key, [[x0, ya, za], [l0, ya, za], [l1, yb, zb], [x0, yb, zb]], { n, uv: arcUV });
      if (r0 < x1 - 1e-6 || r1 < x1 - 1e-6) B.poly(key, [[r0, ya, za], [x1, ya, za], [x1, yb, zb], [r1, yb, zb]], { n, uv: arcUV });
    }
  }
}

/**
 * The inside of a passage (passageArch): its jambs and arch, running at height y from z = zA(y) to z = zB(y), which should
 * be where it meets the vaults' flat strips (vaultSurfaceZ). Broken at the strips' edges, so it meets them without a crack.
 * UVs: u along it, v round it.
 */
export function passageFaces(B, key, pass, zA, zB) {
  const o = pass.outline(), inv = B.m ? B.m.clone().invert() : null, q0 = new THREE.Vector3();
  for (let k = 0; k < o.length - 1; k++) {
    const [xa, ya, sa] = o[k], [xb, yb, sb] = o[k + 1], mx = (xa + xb) / 2, my = (ya + yb) / 2, dx = xb - xa, dy = yb - ya, dd = dx * dx + dy * dy || 1;
    const uv = q => { if (inv) q = q0.copy(q).applyMatrix4(inv); const t = ((q.x - xa) * dx + (q.y - ya) * dy) / dd; return [q.z, sa + (sb - sa) * t]; };
    const n = [pass.x - mx, my > pass.sp ? pass.cy - my : 0, 0], ts = [0, ...pass.rings.filter(y => (y - ya) * (y - yb) < 0).map(y => (y - ya) / dy), 1].sort((p, q) => p - q);
    for (let j = 0; j < ts.length - 1; j++) {
      const x0 = xa + dx * ts[j], y0 = ya + dy * ts[j], x1 = xa + dx * ts[j + 1], y1 = ya + dy * ts[j + 1];
      B.poly(key, [[x0, y0, zA(y0)], [x1, y1, zA(y1)], [x1, y1, zB(y1)], [x0, y0, zB(y0)]], { n, uv });
    }
  }
}

/**
 * The outer arch of a passage (passageArch), `wall` beyond it: the outline its covering follows (passageExtrados) and the
 * vaults' shells are cut to (vaultShell's cuts). Shaped like a passageArch: an arch on straight sides.
 */
export function passageBack(pass, wall = 0.15) {
  const R = pass.R + wall, cy = pass.cy;
  return { x: pass.x, h: R, R, cy, sp: cy, cr: cy + R, floor: pass.floor, half: y => y <= cy ? R : y >= cy + R ? 0 : Math.sqrt(R * R - (y - cy) * (y - cy)) };
}

/**
 * The covering of a passage where it rises out of a vault's shell, or out of the groove between two: the arch of its
 * passageBack, running at height y from z = zA(y) to zB(y), the shells' outer faces (vaultSurfaceZ at the shell's radius,
 * shellRadius). Left out where the two meet; broken at the shells' strip edges (rings: their heights), so it meets them
 * without a crack. down: a height its sides run straight down to.
 */
export function passageExtrados(B, key, pass, zA, zB, { steps = 24, rings = [], down = null } = {}) {
  const Ro = pass.R, at = a => [pass.x + Ro * Math.cos(a), pass.cy + Ro * Math.sin(a)];
  const span = y => { const a = zA(y), b = zB(y); return a < b ? [a, b] : [(a + b) / 2, (a + b) / 2]; };
  if (down !== null && down < pass.cy) for (const s of [-1, 1]) {
    const ys = [down, ...rings.filter(y => y > down && y < pass.cy), pass.cy].sort((p, q) => p - q), x = pass.x + s * Ro;
    for (let j = 0; j < ys.length - 1; j++) { const [a0, b0] = span(ys[j]), [a1, b1] = span(ys[j + 1]); if (b0 - a0 > 1e-5 || b1 - a1 > 1e-5) B.poly(key, [[x, ys[j], a0], [x, ys[j + 1], a1], [x, ys[j + 1], b1], [x, ys[j], b0]], { n: [s, 0, 0] }); }
  }
  for (let k = 0; k < steps; k++) {
    const [xa, ya] = at(Math.PI * k / steps), [xb, yb] = at(Math.PI * (k + 1) / steps), dx = xb - xa, dy = yb - ya;
    const n = [(xa + xb) / 2 - pass.x, (ya + yb) / 2 - pass.cy, 0], s0 = Ro * Math.PI * k / steps, ds = Ro * Math.PI / steps;
    const ts = [0, ...rings.filter(y => (y - ya) * (y - yb) < 0).map(y => (y - ya) / dy), 1].sort((p, q) => p - q);
    for (let j = 0; j < ts.length - 1; j++) {
      const x0 = xa + dx * ts[j], y0 = ya + dy * ts[j], x1 = xa + dx * ts[j + 1], y1 = ya + dy * ts[j + 1], [a0, b0] = span(y0), [a1, b1] = span(y1);
      if (b0 - a0 < 1e-5 && b1 - a1 < 1e-5) continue;
      B.poly(key, [[x0, y0, a0], [x1, y1, a1], [x1, y1, b1], [x0, y0, b0]], { n, uv: q => [q.z, s0 + ds * (ts[j] + (ts[j + 1] - ts[j]) * 0.5)] });
    }
  }
}

/** The wall face round a passage's mouth at z, facing nz: between the passage (passageArch) and its passageBack, down to `base`. */
export function passageMouth(B, key, pass, back, z, nz, base = pass.floor) {
  const o = pass.outline(), F = pass.floor, pts = [[back.x - back.R, F], [back.x - back.R, back.cy]], n = 16;
  for (let k = 1; k < n; k++) { const a = Math.PI - Math.PI * k / n; pts.push([back.x + back.R * Math.cos(a), back.cy + back.R * Math.sin(a)]); }
  pts.push([back.x + back.R, back.cy], [back.x + back.R, F]);
  for (let k = o.length - 1; k >= 0; k--) pts.push([o[k][0], o[k][1]]);
  B.poly(key, pts.map(([x, y]) => [x, y, z]), { n: [0, 0, nz] });
  if (base < F) B.poly(key, [[back.x - back.R, base, z], [back.x + back.R, base, z], [back.x + back.R, F, z], [back.x - back.R, F, z]], { n: [0, 0, nz] });
}

/** The radius of the outer face of a vault's shell `wall` thick (vaultShell); rings: the heights of its strips' edges. */
export const shellRadius = (P, wall = 0.5) => (P.half + wall) / Math.cos(P.a0);
export const shellRings = (P, wall = 0.5) => Array.from({ length: P.seg + 1 }, (_, i) => P.cy + shellRadius(P, wall) * Math.sin(P.ang(i)));

/** Where a vault (P, centred at zc) is at height y on its side (+1: toward +z, −1: toward −z): on its flat strips, as vaultCeiling draws it. */
export function vaultSurfaceZ(P, zc, side, y, r = P.r) {
  for (let i = 0; i < P.seg; i++) {
    const a = P.ang(i), b = P.ang(i + 1); if (side * Math.cos((a + b) / 2) <= 0) continue;
    const ya = P.cy + r * Math.sin(a), yb = P.cy + r * Math.sin(b);
    if (ya !== yb && (y - ya) * (y - yb) <= 0) return zc + r * (Math.cos(a) + (Math.cos(b) - Math.cos(a)) * (y - ya) / (yb - ya));
  }
  return zc + side * Math.sqrt(Math.max(0, r * r - (y - P.cy) ** 2));
}

/** A timber rib under a passage's arch (passageArch), t square, `inset` in from the arch, from z0 to z1: short straight pieces. */
export function archRib(B, key, pass, z0, z1, { inset = 0.03, t = 0.06, steps = 12 } = {}) {
  const r = pass.R - inset;
  for (let k = 0; k < steps; k++) {
    const a = pass.a0 + (Math.PI - 2 * pass.a0) * k / steps, b = pass.a0 + (Math.PI - 2 * pass.a0) * (k + 1) / steps;
    const p = [pass.x + r * Math.cos(a), pass.cy + r * Math.sin(a)], q = [pass.x + r * Math.cos(b), pass.cy + r * Math.sin(b)];
    const g = new THREE.BoxGeometry(Math.hypot(q[0] - p[0], q[1] - p[1]) + t * 0.3, t, z1 - z0);
    B.geo(key, g, new THREE.Matrix4().makeRotationZ(Math.atan2(q[1] - p[1], q[0] - p[0])).setPosition((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (z0 + z1) / 2)); g.dispose();
  }
}

/**
 * What a vault is made of: its masonry and its floor. Drawn, stone and stone slabs; in a fine build (the Realistic style)
 * concrete cast in panels on polished tiles, as the vault is finished inside.
 */
export const vaultKeys = B => B.fine ? { wall: 'concrete', floor: 'floortile' } : { wall: 'masonry', floor: 'paving' };

/** The end wall closing a vault at x, facing nx (+1 or −1). */
export function vaultEndWall(B, key, P, x, zc, nx, r = P.r) {
  const p = [[x, P.floor, zc - P.half], [x, P.floor, zc + P.half]];
  for (let i = 0; i <= P.seg; i++) { const a = P.ang(i); p.push([x, P.cy + r * Math.sin(a), zc + r * Math.cos(a)]); }
  B.poly(key, p, { n: [nx, 0, 0] });
}

/** A wall face at z from the floor to the springing, along the x ranges in segs, facing nz. */
export function vaultWall(B, key, P, z, nz, segs) {
  for (const [a, b] of segs) B.poly(key, [[a, P.floor, z], [b, P.floor, z], [b, P.sp, z], [a, P.sp, z]], { n: [0, 0, nz] });
}

/**
 * The outside of the masonry round one vault, `wall` thick: the back of the arch, the side walls, and the back end at x0 − wall.
 * Leaves the front (x1) open for an arch face. sides: which side walls to draw ([north, south]).
 * back: true closes the end at x0 − wall; 'ring' only closes the masonry round the vault's opening at x0; false leaves it open.
 */
export function vaultShell(B, key, P, zc, x0, x1, { wall = 0.5, sides = [true, true], back = true, skip = null, cuts = [] } = {}) {
  const R = shellRadius(P, wall), hs = P.cy + R * Math.sin(P.a0), xb = x0 - (back === true ? wall : 0), base = P.floor - 0.3;
  // cuts: [{ pass: a passageBack, side }] leaves the shell open where a passage runs through it, on that side of the vault
  const gaps = side => cuts.filter(c => c.side === side).map(c => [c.pass.x - c.pass.h, c.pass.x + c.pass.h, c]).sort((p, q) => p[0] - q[0]);
  const runs = (list, solid, open) => { let x = xb; for (const [a, b, c] of list) { if (a > x + 1e-6) solid(x, a); open?.(a, b, c); x = b; } if (x1 > x + 1e-6) solid(x, x1); };
  runs([...gaps(-1), ...gaps(1)].sort((p, q) => p[0] - q[0]), (a, b) => vaultCeiling(B, key, P, zc, a, b, R, skip, true), (a, b, c) => vaultCeilingCut(B, key, P, zc, a, b, c.pass, c.side, R, true));
  [-1, 1].forEach((s, i) => { if (sides[i]) { const z = zc + s * (P.half + wall); runs(gaps(s), (a, b) => B.poly(key, [[a, base, z], [b, base, z], [b, hs, z], [a, hs, z]], { n: [0, 0, s] })); } });
  if (back === 'ring') {                 // only the masonry's own end, round an opening the size of the vault (for a timber front)
    for (let i = 0; i < P.seg; i++) { const a = P.ang(i), b = P.ang(i + 1), at = (rr, q) => [x0, P.cy + rr * Math.sin(q), zc + rr * Math.cos(q)]; B.poly(key, [at(P.r, a), at(R, a), at(R, b), at(P.r, b)], { n: [-1, 0, 0] }); }
    for (const s of [-1, 1]) B.poly(key, [[x0, base, zc + s * P.half], [x0, base, zc + s * (P.half + wall)], [x0, hs, zc + s * (P.half + wall)], [x0, P.sp, zc + s * P.half]], { n: [-1, 0, 0] });
  } else if (back) {
    const p = [[xb, base, zc - P.half - wall], [xb, base, zc + P.half + wall]];
    for (let i = 0; i <= P.seg; i++) { const a = P.ang(i); p.push([xb, P.cy + R * Math.sin(a), zc + R * Math.cos(a)]); }
    B.poly(key, p, { n: [-1, 0, 0] });
  }
}

const BAS_IN = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-1, 0, 0));

/**
 * The end face of one or more vaults: an ashlar wall from x0 to x1 (outside) with an arched opening per centre in zs,
 * voussoir rings round each arch and a coping on top. z0..z1 is the wall's width, top its top.
 */
export function archFace(B, P, { x0, x1, zs, z0, z1, top, key = 'stone', ring = 'slab', voussoirs = 13 }) {
  const sh = new THREE.Shape(); [[z0, P.floor - 0.5], [z1, P.floor - 0.5], [z1, top], [z0, top]].forEach((p, i) => i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1]));
  for (const zc of zs) { const h = new THREE.Path(); h.moveTo(zc - P.half, P.floor); h.lineTo(zc + P.half, P.floor); h.lineTo(zc + P.half, P.sp); h.absarc(zc, P.cy, P.r, P.a0, Math.PI - P.a0, false); h.lineTo(zc - P.half, P.floor); sh.holes.push(h); }
  const g = new THREE.ExtrudeGeometry(sh, { depth: x1 - x0, bevelEnabled: false, curveSegments: 24 }); B.geo(key, g, BAS_IN.clone().setPosition(x1, 0, 0)); g.dispose();
  for (const zc of zs) for (let i = 0; i < voussoirs; i++) {
    const a0 = P.a0 + (Math.PI - 2 * P.a0) * i / voussoirs + 0.004, a1 = P.a0 + (Math.PI - 2 * P.a0) * (i + 1) / voussoirs - 0.004, v = new THREE.Shape(), R2 = P.r + 0.45;
    v.moveTo(zc + Math.cos(a0) * P.r, P.cy + Math.sin(a0) * P.r); v.lineTo(zc + Math.cos(a0) * R2, P.cy + Math.sin(a0) * R2); v.lineTo(zc + Math.cos(a1) * R2, P.cy + Math.sin(a1) * R2); v.lineTo(zc + Math.cos(a1) * P.r, P.cy + Math.sin(a1) * P.r);
    const d = 0.09 + (i % 2) * 0.03, gv = new THREE.ExtrudeGeometry(v, { depth: d, bevelEnabled: false }); B.geo(ring, gv, BAS_IN.clone().setPosition(x1 - 0.02 + d, 0, 0)); gv.dispose();
  }
  B.box(ring, x1 - 0.05, x1 + 0.12, top, top + 0.1, z0 - 0.05, z1 + 0.05);
}

/** Points along the arch at x from angle a0 to a1 (n steps). */
export const archPts = (P, x, zc, a0, a1, n) => { const p = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; p.push([x, P.cy + P.r * Math.sin(a), zc + P.r * Math.cos(a)]); } return p; };

/**
 * Glazing in an arch at x, both faces. glow: the pane lit warm from inside (the sauna's). mullions: z offsets of glazing bars.
 * door: [z0, z1] leaves a door opening under a transom at `transom`; its leaf hangs open outwards on the z0 hinge.
 */
export function archGlazing(B, P, x, zc, { glow = false, door = null, transom = 1.88, mullions = [] } = {}) {
  const F = P.floor, h = P.half, key = glow ? 'glow' : 'glass';
  if (!door) {
    const pts = [[x, F, zc - h], [x, F, zc + h], ...archPts(P, x, zc, P.a0, Math.PI - P.a0, 18)];
    B.poly(key, pts, { n: [1, 0, 0] }); B.poly('glass', pts.map(q => [x - 0.005, q[1], q[2]]), { n: [-1, 0, 0] });
  } else {
    const za = Math.acos((door[0] - zc) / P.r), zb = Math.acos((door[1] - zc) / P.r), T = F + transom;
    const panes = [[[x, F, zc - h], [x, F, door[0]], ...archPts(P, x, zc, za, Math.PI - P.a0, 10)], [[x, F, door[1]], [x, F, zc + h], ...archPts(P, x, zc, P.a0, zb, 10)], [[x, T, door[1]], ...archPts(P, x, zc, zb, za, 6), [x, T, door[0]]]];
    for (const pts of panes) { B.poly(key, pts, { n: [1, 0, 0] }); B.poly('glass', pts, { n: [-1, 0, 0] }); }
    for (const z of door) B.box('oldwood', x - 0.03, x + 0.04, F, P.arcH(zc, z) - 0.02, z - 0.04, z + 0.04);
    B.box('oldwood', x - 0.03, x + 0.04, T - 0.04, T + 0.02, door[0], door[1]);
    const L = door[1] - door[0] - 0.04, ph = 0.175, cx = x + 0.02 + L / 2 * Math.cos(ph), cz = door[0] - L / 2 * Math.sin(ph);
    B.place({ x: cx, y: F, z: cz, yaw: ph }, () => {
      B.box('glass', -(L - 0.06) / 2, (L - 0.06) / 2, 0.05, 1.85, -0.0075, 0.0075);
      for (const y of [0.05, 1.85]) B.box('oldwood', -L / 2, L / 2, y - 0.03, y + 0.03, -0.025, 0.025);
      for (const s of [-1, 1]) B.box('oldwood', s * (L / 2 - 0.025) - 0.025, s * (L / 2 - 0.025) + 0.025, 0.02, 1.88, -0.025, 0.025);
    });
  }
  B.box('oldwood', x - 0.03, x + 0.04, F, F + 0.06, zc - h, zc + h);
  for (const u of mullions) B.box('oldwood', x - 0.03, x + 0.04, F, P.arcH(zc, zc + u) - 0.02, zc + u - 0.04, zc + u + 0.04);
}

export default {
  id: 'barrel-vault',
  name: 'Barrel vault',
  category: 'Parts',
  description: 'One barrel vault of the double vault: stone arch over low walls, a slab floor, an ashlar end face with a voussoir ring, glazed or open.',
  params: {
    length: { value: 6, min: 1, max: 12, step: 0.1, label: 'Length (m)' },
    span: { value: 3.2, min: 1.5, max: 6, step: 0.1, label: 'Span (m)' },
    spring: { value: 1.0, min: 0, max: 2.5, step: 0.05, label: 'Wall height (m)' },
    rise: { value: 1.05, min: 0.3, max: 3, step: 0.05, label: 'Arch rise (m)' },
    front: { value: 'glazed', options: ['glazed', 'glazed with door', 'warm glow', 'open'], label: 'Front' },
    shell: { value: true, label: 'Outer masonry' },
    cut: { value: 4, min: 0.5, max: 4, step: 0.05, label: 'Cut at height (m)' },
  },
  lineup: false,
  create(p, { mats, detail }) {
    const g = new THREE.Group(), B = new Builder(), half = p.span / 2;
    B.fine = isFine(mats, detail);
    const { wall, floor } = vaultKeys(B);
    const P = vaultProfile({ spring: p.spring, crown: p.spring + Math.min(p.rise, half - 0.01), half });
    const x0 = -p.length / 2, x1 = p.length / 2;
    if (p.cut < 4) B.clipY = p.cut;
    vaultCeiling(B, wall, P, 0, x0, x1);
    vaultWall(B, wall, P, -half, 1, [[x0, x1]]); vaultWall(B, wall, P, half, -1, [[x0, x1]]);
    vaultEndWall(B, wall, P, x0, 0, 1);
    B.poly(floor, [[x0, 0, -half], [x1, 0, -half], [x1, 0, half], [x0, 0, half]], { n: [0, 1, 0], uv: q => [x1 - q.x, q.z + half] });
    if (p.shell) vaultShell(B, wall, P, 0, x0, x1);
    const R = (half + 0.5) / Math.cos(P.a0);
    archFace(B, P, { x0: x1, x1: x1 + 0.5, zs: [0], z0: -half - 0.9, z1: half + 0.9, top: Math.max(P.cy + R, P.cr + 0.55), key: wall });
    if (p.front !== 'open') archGlazing(B, P, x1 + 0.05, 0, { glow: p.front === 'warm glow', door: p.front === 'glazed with door' ? [-0.45, 0.45] : null, mullions: p.front === 'warm glow' ? [-0.6, 0.6] : [] });
    B.build(g, mats);
    g.rotation.y = Math.PI / 2;              // the arch faces −z, the library's front
    return g;
  },
};
