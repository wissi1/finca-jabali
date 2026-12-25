import * as THREE from 'three';
import { board, turned, tube } from '../../core/shapes.js';

// Loose pieces for a mobile café on the bike trailer, at the sizes of things that can be bought (the 904 gas bottle, the
// two-flame cooker, the stacking stools) or built from 12 mm plywood. Each stands on y = 0 at the origin unless it says
// otherwise. A first version: the shapes and the measures are right, the small things are left out.

const M4 = () => new THREE.Matrix4(), TAU = Math.PI * 2;

/** A box by its middle on the ground plane, its underside at y; its edges eased in the detailed build. */
export const block = (B, key, x, y, z, w, h, d, r = 0.002) => {
  const b = [x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2];
  if (B.fine && Math.min(w, h, d) > 2.5 * r) board(B, key, ...b, { r, seg: 2 }); else B.box(key, ...b);
};
const bent = (B, key, pts, r) => { const g = tube(pts, [r], { radial: B.fine ? 10 : 6, per: B.fine ? 5 : 2 }); B.geo(key, g); g.dispose(); };

export const STOOL = { h: 0.45, r: 0.16, foot: 0.19, pitch: 0.038 };   // 45 cm high, 40 cm across the feet; stacked, each adds about 38 mm
/** A stacking stool: a round plastic seat on four bent legs. */
export function stool(B, key = 'redband') {
  const { h, r, foot } = STOOL, seg = B.fine ? 40 : 20;
  turned(B, key, [[0.001, h - 0.016], [r - 0.01, h - 0.018], [r, h - 0.011], [r, h - 0.004], [r - 0.006, h], [0.001, h - 0.002]], { seg });
  for (let i = 0; i < 8; i++) { const a = TAU * i / 8; B.cyl('dark', [0.095 * Math.cos(a), h - 0.004, 0.095 * Math.sin(a)], [0.095 * Math.cos(a), h + 0.0004, 0.095 * Math.sin(a)], 0.0125, 0.0125, 10, false); }
  for (let i = 0; i < 4; i++) { const a = TAU * (i + 0.5) / 4, at = (q, y) => [q * Math.cos(a), y, q * Math.sin(a)]; bent(B, key, [at(0.1, h - 0.026), at(r - 0.02, h - 0.03), at(r + 0.002, h - 0.06), at(foot, 0)], 0.0095); }
}

export const LEAF = { w: 0.6, l: 0.88, t: 0.012, pitch: 0.031, leg: 0.82 };   // pitch: from one to the next when stacked with their legs folded in
/** A table leaf: its upper side at y = 0, from the hooked edge at z = 0 back to z = LEAF.l. hook: with the strip that hangs on the one before. */
export function leaf(B, { hook = true } = {}) {
  const { w, l, t } = LEAF; block(B, 'deckwood', 0, -t, l / 2, w, t, l - 0.002, 0.0015);
  block(B, 'wood', 0, -t - 0.017, l - 0.012, w - 0.12, 0.017, 0.045); if (hook) block(B, 'wood', 0, -t - 0.012, 0.032, w - 0.12, 0.012, 0.018);
}
/** A leaf's two legs with the bar between them, hanging from their hinge at the origin; h: from the hinge to the ground. */
export function leafLegs(B, h) {
  const x = LEAF.w / 2 - 0.05; for (const s of [-1, 1]) { B.cyl('greenpaint', [s * x, 0, 0], [s * x, -h, 0], 0.008, 0.008, 10, false); B.cyl('dark', [s * x, -h, 0], [s * x, -h + 0.02, 0], 0.0095, 0.0095, 10, false); }
  B.cyl('greenpaint', [-x, -h * 0.72, 0], [x, -h * 0.72, 0], 0.006, 0.006, 8, false);
}

/** The wooden frame that stands on the trailer's rails and carries the table's first top: rail and top: heights, x: the rails' distance from the middle. */
export function tableFrame(B, { rail = 0.347, top = 0.708, x = 0.2825, z = 0.4025 } = {}) {
  for (const s of [-1, 1]) for (const e of [-1, 1]) { block(B, 'wood', s * x, rail, e * z, 0.035, top - 0.036 - rail, 0.035); block(B, 'metal', s * x, rail - 0.022, e * z, 0.05, 0.03, 0.022, 0.001); }
  for (const s of [-1, 1]) { block(B, 'wood', s * 0.291, top - 0.036, 0, 0.018, 0.036, 0.88); block(B, 'wood', 0, top - 0.036, s * 0.431, 0.564, 0.036, 0.018); }
}

/** The outline of what the objects cut out of a plane at z: every point where one of their triangles crosses it, as [x, y]. */
export function sliceAt(objects, z) {
  const out = [], P = [0, 1, 2].map(() => new THREE.Vector3());
  for (const top of objects) top.traverse(m => {
    if (!m.isMesh) return; const { index, attributes: { position } } = m.geometry, n = index ? index.count : position.count;
    for (let i = 0; i < n; i += 3) {
      for (let k = 0; k < 3; k++) P[k].fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(m.matrixWorld);
      for (let k = 0; k < 3; k++) { const a = P[k], b = P[(k + 1) % 3], f = (z - a.z) / (b.z - a.z); if (f >= 0 && f <= 1) out.push([a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f]); }
    }
  });
  return out;
}
export const STRAP = { w: 0.028, t: 0.0028 };
/**
 * The way of a strap pulled tight over points ([x, y]) from the hook at `from` (right) to its mirror image: the points' convex
 * hull, in `n` equal steps. Returns { at(f) → { p, n } (0..1 along it: a point and the direction away from the load), length }.
 */
export function strapWay(points, from, n = 80) {
  const to = [-from[0], from[1]], cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = list => { const h = []; for (const q of list) { while (h.length > 1 && cross(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop(); h.push(q); } h.pop(); return h; };
  const all = [from, to, ...points.filter(q => q[1] > from[1])].sort((a, b) => a[0] - b[0] || a[1] - b[1]), hull = [...half(all), ...half([...all].reverse())], i = hull.indexOf(from), ring = [...hull.slice(i), ...hull.slice(0, i)], line = ring.slice(0, ring.indexOf(to) + 1);
  const run = [0]; for (let k = 1; k < line.length; k++) run.push(run[k - 1] + Math.hypot(line[k][0] - line[k - 1][0], line[k][1] - line[k - 1][1])); const length = run[run.length - 1];
  const on = s => { let k = 1; while (k < line.length - 1 && run[k] < s) k++; const f = (s - run[k - 1]) / (run[k] - run[k - 1] || 1), a = line[k - 1], b = line[k]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; };
  const at = f => { const s = f * length, p = on(s), a = on(Math.max(0, s - 0.012)), b = on(Math.min(length, s + 0.012)), l = Math.hypot(b[0] - a[0], b[1] - a[1]); return { p, n: [(b[1] - a[1]) / l, -(b[0] - a[0]) / l] }; };
  return { at, length, steps: n };
}
/** The band of a strap along its way, its middle at z = 0. Its faces lie in order along it, 24 indices to a step, so that it can be drawn in part. */
export function strapBand({ at, steps }) {
  const pos = [], nor = [], uv = [], idx = [], { w, t } = STRAP;
  for (let i = 0; i <= steps; i++) {
    const { p, n } = at(i / steps), o = [p[0] + n[0] * t, p[1] + n[1] * t];
    for (const [q, z, N] of [[o, -1, [...n, 0]], [o, 1, [...n, 0]], [p, -1, [-n[0], -n[1], 0]], [p, 1, [-n[0], -n[1], 0]], [p, 1, [0, 0, 1]], [o, 1, [0, 0, 1]], [p, -1, [0, 0, -1]], [o, -1, [0, 0, -1]]]) { pos.push(q[0], q[1], z * w / 2); nor.push(...N); uv.push(z * w / 2, i / steps); }
    if (i < steps) { const a = i * 8, b = a + 8; idx.push(a, b, b + 1, a, b + 1, a + 1, a + 2, a + 3, b + 3, a + 2, b + 3, b + 2, a + 4, a + 5, b + 5, a + 4, b + 5, b + 4, a + 6, b + 7, a + 7, a + 6, b + 6, b + 7); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
/** The strap's hook round a rail at the origin, seen from the right-hand side (+x); its ratchet, standing on the band at the origin, away from the load toward +x. */
export const strapHook = B => bent(B, 'metal', [[0.013, 0.03, 0], [0.0145, 0.004, 0], [0.006, -0.0135, 0], [-0.008, -0.0125, 0], [-0.0145, 0.002, 0]], 0.0034);
export function strapRatchet(B) { for (const s of [-1, 1]) block(B, 'metal', 0.012, -0.034, s * 0.0185, 0.02, 0.068, 0.003, 0.001); B.cyl('dark', [0.014, 0, -0.0185], [0.014, 0, 0.0185], 0.0085, 0.0085, 14, false); block(B, 'metal', 0.024, 0.004, 0, 0.004, 0.05, 0.036, 0.001); }
/** A rolled-up strap of radius 1 round the z axis; scale it in x and y. */
export function strapRoll(B) { const { w } = STRAP; B.cyl('tentA', [0, 0, -w / 2], [0, 0, w / 2], 1, 1, B.fine ? 28 : 16, false); for (const s of [-1, 1]) for (const r of [0.72, 0.42]) B.cyl(r < 0.5 ? 'dark' : 'tentA', [0, 0, s * w / 2], [0, 0, s * (w / 2 + 0.0008 * (r < 0.5 ? 2 : 1))], r, r, 20, false); }

/** The small blue gas bottle (904: 1.8 kg of butane, 20 cm wide, 19 cm high) with its regulator. */
export function gasBottle(B) {
  turned(B, 'pickup', [[0.001, 0.006], [0.07, 0.004], [0.088, 0.012], [0.1, 0.035], [0.1, 0.12], [0.092, 0.15], [0.066, 0.172], [0.036, 0.18], [0.001, 0.181]], { seg: B.fine ? 44 : 20 });
  turned(B, 'pickup', [[0.044, 0.172], [0.046, 0.196], [0.042, 0.196], [0.04, 0.172]], { seg: 24 });
  B.cyl('metal', [0, 0.178, 0], [0, 0.218, 0], 0.013, 0.013, 12, false); B.cyl('metal', [0, 0.226, 0], [0, 0.248, 0], 0.027, 0.027, 18, false); B.cyl('dark', [0, 0.248, 0], [0, 0.262, 0], 0.014, 0.012, 12, false); B.cyl('metal', [0, 0.236, 0], [0, 0.236, -0.045], 0.008, 0.008, 8, false);
}

/** A water canister with its cap and tap, 28 × 23 × 36 cm; the tap toward −x. */
export function waterTank(B) {
  block(B, 'van', 0, 0, 0, 0.28, 0.32, 0.23, 0.014); block(B, 'van', 0, 0.32, 0.03, 0.15, 0.012, 0.03); for (const s of [-0.066, 0.066]) block(B, 'van', s, 0.318, 0.03, 0.018, 0.03, 0.03); block(B, 'van', 0, 0.342, 0.03, 0.15, 0.018, 0.03);
  B.cyl('pickup', [0.08, 0.318, -0.06], [0.08, 0.35, -0.06], 0.028, 0.028, 18, false);
  B.cyl('pickup', [-0.138, 0.24, 0], [-0.165, 0.24, 0], 0.013, 0.013, 12, false); B.cyl('pickup', [-0.16, 0.245, 0], [-0.16, 0.212, 0], 0.009, 0.009, 10, false); block(B, 'redband', -0.16, 0.253, 0, 0.012, 0.008, 0.04);
}

export const COOKER = { x: 0.32, z: 0.49, h: 0.062, flames: 0.12 };   // the closed cooker is 49 × 32 × 10 cm
/** The cooker's body with two burners along z, its knobs toward the cook at +x. The lid is a piece of its own (cookerLid). */
export function cooker(B) {
  const { x, z, h, flames } = COOKER; block(B, 'pickup', 0, 0.008, 0, x, h - 0.008, z, 0.006); block(B, 'dark', 0, h - 0.004, 0, x - 0.03, 0.006, z - 0.03);
  for (const s of [-1, 1]) {
    for (const e of [-1, 1]) B.cyl('dark', [s * 0.13, 0, e * 0.21], [s * 0.13, 0.01, e * 0.21], 0.012, 0.012, 10, false);
    B.cyl('metal', [-0.01, h, s * flames], [-0.01, h + 0.014, s * flames], 0.036, 0.03, 22, false); B.cyl('black', [x / 2 - 0.002, 0.034, s * 0.1], [x / 2 + 0.018, 0.034, s * 0.1], 0.016, 0.014, 16, false);
    for (let i = 0; i < 4; i++) { const a = TAU * (i + 0.5) / 4, q = r => [-0.01 + r * Math.cos(a), h + 0.024, s * flames + r * Math.sin(a)]; B.cyl('metal', q(0.03), q(0.1), 0.0035, 0.0035, 6); }
  }
}
/** The cooker's lid, its hinge along z at the origin; closed it lies toward +x, open it stands up as the wind guard. */
export const cookerLid = B => { block(B, 'pickup', 0.155, 0, 0, 0.31, 0.034, 0.49, 0.006); block(B, 'metal', 0.155, -0.002, 0, 0.28, 0.003, 0.45, 0.001); };
/** A ring of small gas flames. */
export const flames = B => { for (let i = 0; i < 12; i++) { const a = TAU * i / 12; B.cyl('water', [0.034 * Math.cos(a), 0, 0.034 * Math.sin(a)], [0.05 * Math.cos(a), 0.02, 0.05 * Math.sin(a)], 0.005, 0.0008, 6, false); } };

/** A stove-top coffee pot. */
export function coffeePot(B) {
  turned(B, 'metal', [[0.001, 0], [0.05, 0], [0.038, 0.062], [0.036, 0.07], [0.047, 0.13], [0.02, 0.142], [0.001, 0.144]], { seg: 8 }); B.ball('black', [0, 0.151, 0], 0.009, 0.009, 0.009, 2);
  bent(B, 'black', [[0.042, 0.12, 0], [0.078, 0.122, 0], [0.08, 0.1, 0], [0.072, 0.05, 0]], 0.0055); B.poly('metal', [[-0.045, 0.128, 0.014], [-0.066, 0.13, 0], [-0.045, 0.128, -0.014], [-0.041, 0.098, 0]], { n: [-1, 0, 0] });
}
/** An enamel cup with a blue rim; full: with coffee in it. */
export function cup(B, full = true) {
  turned(B, 'ivory', [[0.001, 0], [0.033, 0], [0.038, 0.074], [0.036, 0.074], [0.031, 0.004], [0.001, 0.004]], { seg: B.fine ? 28 : 14 }); turned(B, 'pickup', [[0.0382, 0.072], [0.0394, 0.0755], [0.0362, 0.0755]], { seg: B.fine ? 28 : 14 });
  if (full) B.cyl('tea', [0, 0.056, 0], [0, 0.058, 0], 0.0345, 0.0345, 18, false); bent(B, 'ivory', [[0.036, 0.06, 0], [0.058, 0.055, 0], [0.056, 0.027, 0], [0.034, 0.018, 0]], 0.0038);
}

/** An open crate, w × d outside and h high, with a grip in each short side. */
export function crate(B, key, w, h, d, t = 0.01) {
  block(B, key, 0, 0, 0, w, t, d); for (const s of [-1, 1]) { block(B, key, s * (w - t) / 2, t, 0, t, h - t, d); block(B, key, 0, t, s * (d - t) / 2, w - 2 * t, h - t, t); block(B, 'dark', 0, h - 0.055, s * (d / 2 + 0.0003), 0.11, 0.028, 0.0008); }
}
/** Something to cook, for a crate: tomatoes, limes and a loaf. */
export function groceries(B) { [['redband', -0.05, 0.03], ['redband', 0.02, 0.045], ['tentD', 0.06, -0.01], ['tentD', -0.01, -0.02], ['redband', -0.06, -0.03]].forEach(([k, x, z]) => B.ball(k, [x, 0.03, z], 0.03, 0.028, 0.03, 2)); }

/** A chess board 36 cm wide with its pieces on their first squares. */
export function chess(B) {
  const q = 0.042; block(B, 'oldwood', 0, 0, 0, 0.36, 0.016, 0.36);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
    const x = (i - 3.5) * q, z = (j - 3.5) * q; B.box((i + j) % 2 ? 'ivory' : 'oldwood', x - q / 2, x + q / 2, 0.016, 0.0172, z - q / 2, z + q / 2);
    if (i > 1 && i < 6) continue;
    const k = i < 4 ? 'black' : 'white', back = i === 0 || i === 7, h = back ? [0.042, 0.048, 0.054, 0.066, 0.07, 0.054, 0.048, 0.042][j] : 0.034;
    B.cyl(k, [x, 0.0172, z], [x, 0.0172 + h * 0.8, z], 0.0135, 0.006, 10, false); B.ball(k, [x, 0.0172 + h * 0.86, z], 0.0085, 0.0085, 0.0085, 2);
  }
}
export const cardPack = B => { block(B, 'suitC', 0, 0, 0, 0.063, 0.016, 0.088, 0.001); };
export const card = (B, red) => { block(B, 'white', 0, 0, 0, 0.063, 0.001, 0.088); block(B, red ? 'redband' : 'black', 0, 0.001, 0, 0.018, 0.0004, 0.022); };

/** The music box: a battery speaker 30 cm wide and 13 cm high, playing toward ±z. */
export function speaker(B) {
  block(B, 'tentA', 0, 0.006, 0, 0.3, 0.11, 0.11, 0.012);
  for (const e of [-1, 1]) { block(B, 'dark', 0, 0.018, e * 0.0545, 0.27, 0.086, 0.003); for (const s of [-0.08, 0.08]) { B.cyl('metal', [s, 0.061, e * 0.055], [s, 0.061, e * 0.0585], 0.038, 0.036, 24, false); B.cyl('black', [s, 0.061, e * 0.057], [s, 0.061, e * 0.0592], 0.031, 0.03, 24, false); } }
  bent(B, 'metal', [[-0.12, 0.112, 0], [-0.105, 0.135, 0], [0.105, 0.135, 0], [0.12, 0.112, 0]], 0.0055);
}

/** The menu board, 56 × 38 cm: chalk toward the guests at +z, sheet metal toward the cooker. */
export function menuBoard(B) {
  block(B, 'wood', 0, 0, 0, 0.56, 0.38, 0.012); block(B, 'black', 0, 0.02, 0.0065, 0.52, 0.34, 0.002, 0.0005); block(B, 'metal', 0, 0.004, -0.0068, 0.552, 0.372, 0.0012, 0.0002);
  const chalk = (x, y, w, h = 0.007, k = 'ivory') => B.box(k, x, x + w, y, y + h, 0.0076, 0.0084); chalk(-0.12, 0.305, 0.24, 0.016, 'tentC');
  [0.17, 0.13, 0.19, 0.15, 0.11].forEach((w, i) => { chalk(-0.215, 0.25 - i * 0.045, w); chalk(0.02, 0.25 - i * 0.045, 0.035); });
  chalk(0.115, 0.07, 0.075, 0.006); chalk(0.12, 0.076, 0.006, 0.06); chalk(0.178, 0.076, 0.006, 0.06); chalk(0.12, 0.13, 0.064, 0.006); for (const x of [0.135, 0.16]) chalk(x, 0.15, 0.005, 0.03);
}

/** One of the trailer's drop-down feet, hanging from its hinge at the origin. */
export function foot(B, h = 0.147) { B.cyl('metal', [0, 0, 0], [0, -h + 0.008, 0], 0.01, 0.01, 12, false); block(B, 'black', 0, -h, 0, 0.055, 0.01, 0.055); }
/** A wheel chock, its low edge toward +z. */
export function chock(B) { const w = 0.025, P = [[0, 0.03], [0.05, -0.03], [0, -0.03]]; for (const s of [-1, 1]) B.poly('yellowtape', P.map(([y, z]) => [s * w, y, z]), { n: [s, 0, 0] }); const f = (a, b, n) => B.poly('yellowtape', [[-w, ...a], [w, ...a], [w, ...b], [-w, ...b]], { n }); f(P[0], P[1], [0, 1, 1]); f(P[1], P[2], [0, 0, -1]); f(P[2], P[0], [0, -1, 0]); }

/** One bulb of a string of lights, hanging from the origin; on: lit. */
export const bulb = (B, on) => { B.cyl('dark', [0, 0.003, 0], [0, -0.032, 0], 0.01, 0.01, 10, false); B.ball(on ? 'glow' : 'ivory', [0, -0.056, 0], 0.026, 0.03, 0.026, 2); };
export const FLAGS = ['tentA', 'tentB', 'tentC', 'heather', 'tentD', 'redband'];
/** A paper flag with a cut hem (papel picado), hanging from the origin, w wide along z. */
export function paperFlag(B, key, w = 0.17, h = 0.15) {
  const hem = Array.from({ length: 9 }, (_, j) => [w / 2 - w * j / 8, -h + (j % 2 ? 0.022 : 0)]), P = [[-w / 2, 0], [w / 2, 0], ...hem];
  for (const s of [-1, 1]) B.poly(key, P.map(([u, v]) => [s * 0.0008, v, u]), { n: [s, 0, 0] });
}
