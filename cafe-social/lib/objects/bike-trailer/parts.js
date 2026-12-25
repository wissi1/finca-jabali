import * as THREE from 'three';
import { vnoise } from '../../core/random.js';
import { board, sweep, ribbon, tube, turned, soften } from '../../core/shapes.js';

// The parts of the bike trailer: the welded frame, the deck, a wheel, the clamp that holds it to the bicycle, the red band.
// Its measures come from two photographs of the real one, solved for both cameras and the points in space, with the deck
// (54 × 87 cm, measured) for scale. Front (the bicycle) toward −z, right toward +x, metres, the wheels on y = 0.
// Every part draws a detailed build when B.fine is set and a simple one in the same place otherwise.

const TAU = Math.PI * 2, V3 = (x, y, z) => new THREE.Vector3(x, y, z), M4 = () => new THREE.Matrix4();
const toDir = d => new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), V3(...d).normalize());

export const WHEEL = { r: 0.15, w: 0.046 };            // a 12-inch wheel
export const DECK_Y = 0.165;                           // the top of the deck: the axles sit just under it, the wheels stand up beside it
const T = 0.018;                                       // the boards' thickness

/** Where the frame's tubes run, for a deck of this length and width. Everything else is measured from here. */
export function trailerLines({ length = 0.87, width = 0.54 } = {}) {
  const hw = width / 2, hl = length / 2, y = DECK_Y, xr = hw + 0.01, k = xr / 0.286, rail = y + 0.172;
  return {
    hw, hl, xr, rail,
    foot: [xr, y - 0.012, -hl - 0.014], joint: [xr, rail, -hl - 0.038], end: [xr, rail, hl + 0.014], rearFoot: [xr, y - 0.012, hl + 0.004],
    // the bow: up from the front posts, over and together, then level to the hitch
    bow: [[0.249 * k, y + 0.369, -hl - 0.103], [0.15 * k, y + 0.553, -hl - 0.298], [0.068 * k, y + 0.581, -hl - 0.482]],
    apex: [0, y + 0.59, -hl - 0.698], handle: [0, y + 0.583, -hl - 0.786], hitch: [0, y + 0.588, -hl - 0.93],
    box: { x: hw + 0.092, z0: -Math.min(0.24, hl - 0.03), z1: Math.min(0.22, hl - 0.03) }, wheel: { x: hw + 0.047, y: WHEEL.r, z: -0.01 },
  };
}

const flip = ([x, y, z]) => [-x, y, z];

/** A round tube through pts, closed at both ends; `open` shows a dark bore there. Worn paint is laid so that it lies on top (see greenWorn). */
function pipe(B, key, pts, r, { per = 5, open = false } = {}) {
  const seg = B.fine ? 16 : 7, g = tube(pts, [r], { radial: seg, per: pts.length === 2 ? 1 : B.fine ? per : 2 });
  B.geo(key, g, M4(), key === 'greenworn' ? 0.0628 / (TAU * r) : 1, 1); g.dispose();
  for (const [p, q] of [[pts[0], pts[1]], [pts[pts.length - 1], pts[pts.length - 2]]]) {
    const d = V3(p[0] - q[0], p[1] - q[1], p[2] - q[2]).normalize(), quat = new THREE.Quaternion().setFromUnitVectors(V3(0, 0, 1), d), c = new THREE.CircleGeometry(r, seg);
    B.geo(key, c, M4().compose(V3(...p), quat, V3(1, 1, 1)), r, r); c.dispose();
    if (open && B.fine) { const h = new THREE.CircleGeometry(r - 0.0018, seg); B.geo('dark', h, M4().compose(V3(...p).addScaledVector(d, 0.0003), quat, V3(1, 1, 1))); h.dispose(); }
  }
}

/** A weld bead round a tube of radius r where it meets another of radius R at `at`, the tube leaving along dir. */
function weld(B, at, dir, r, R = 0.01) {
  if (!B.fine) return;
  const g = new THREE.LatheGeometry([[r + 0.0042, -0.002], [r + 0.004, 0.0012], [r + 0.0022, 0.0042], [r - 0.0003, 0.0062]].map(p => new THREE.Vector2(...p)), 26), s = at[0] * 91 + at[2] * 37;
  soften(g, (x, y, z) => 0.0011 * (vnoise(Math.atan2(z, x) * 5 + s, y * 300 + s) - 0.4));                // the beads of the weld
  const d = V3(...dir).normalize();
  B.geo('greenpaint', g, M4().compose(V3(...at).addScaledVector(d, R * 0.86), toDir(dir), V3(1, 1, 1))); g.dispose();
}

/** A hexagon nut or bolt head about an axis along x, from x0 to x1, at (y, z). */
function nut(B, key, x0, x1, y, z, r) {
  const g = new THREE.CylinderGeometry(r, r, Math.abs(x1 - x0), 6); B.geo(key, g, M4().makeRotationZ(Math.PI / 2).setPosition((x0 + x1) / 2, y, z)); g.dispose();
}

/**
 * The welded steel frame: angle iron round the deck, a rail of tube on three posts a side, the bow that rises from the
 * front posts and closes to the drawbar, a short handle across it, and a box of square tube outside each wheel.
 */
export function trailerFrame(B, { length = 0.87, width = 0.54 } = {}) {
  const L = trailerLines({ length, width }), { hw, hl, xr, rail } = L, y = DECK_Y, G = 'greenpaint', W = 'greenworn', rb = 0.011, rr = 0.01;
  // angle iron: a leg standing beside the boards and one lying under them
  const bar = (...a) => B.fine ? board(B, G, ...a, { r: 0.0009, seg: 1 }) : B.box(G, ...a), o = hw + 0.003, u = hl + 0.003, lo = y - T - 0.003;
  for (const s of [-1, 1]) {
    const X = (a, b) => s > 0 ? [a, b] : [-b, -a];
    bar(...X(o, o + 0.003), lo - 0.001, y + 0.001, -u - 0.003, u + 0.003); bar(...X(o - 0.021, o), lo - 0.001, lo + 0.002, -u, u);
    bar(-o, o, lo - 0.001, y - (s > 0 ? 0.004 : 0.012), ...X(u, u + 0.003)); bar(-o, o, lo - 0.001, lo + 0.002, ...X(u - 0.021, u));
  }
  bar(-o, o, lo - 0.018, lo - 0.001, L.wheel.z - 0.012, L.wheel.z + 0.012);                                  // the crossmember between the axles
  // the bow: the right tube runs on as the drawbar, the left one closes into it
  const side = s => [L.foot, [xr, (L.foot[1] + rail) / 2, (L.foot[2] + L.joint[2]) / 2], L.joint, ...L.bow].map(p => s > 0 ? p : flip(p));
  pipe(B, G, [...side(1), L.apex, L.hitch], rb); pipe(B, G, [...side(-1), [0, L.apex[1], L.apex[2] + 0.004]], rb);
  // rails run front to back, bars from right to left: that way the worn paint lies on top
  for (const s of [-1, 1]) {
    const at = p => s > 0 ? p : flip(p), J = at(L.joint), E = at(L.end), F = at(L.rearFoot), m = [s * xr, 0, 0.002];
    pipe(B, W, [J, [J[0], rail, (J[2] + E[2]) / 2], [E[0], E[1], E[2] + 0.011]], rr, { open: true, per: 2 }); weld(B, J, [0, 0, 1], rr, rb);
    pipe(B, G, [F, [E[0], rail, E[2]]], rr); weld(B, E, [0, -1, 0], rr, rr);
    pipe(B, G, [[m[0], y - 0.012, m[2]], [m[0], rail, m[2]]], 0.009); weld(B, [m[0], rail, m[2]], [0, -1, 0], 0.009, rr); weld(B, [m[0], y - 0.006, m[2]], [0, 1, 0], 0.009, 0.006);
    weld(B, at(L.foot), [0, 1, 0], rb, 0.012); weld(B, F, [0, 1, 0], rr, 0.012);
  }
  const bars = [[L.end, W, 0.008], [[xr, rail - 0.062, L.joint[2] + 0.009], W, 0], [L.bow[2], G, 0]];       // the rear one has bowed out a little
  for (const [p, key, out] of bars) { pipe(B, key, out ? [p, [p[0] * 0.5, p[1], p[2] + out * 0.8], [0, p[1], p[2] + out], [-p[0] * 0.5, p[1], p[2] + out * 0.8], flip(p)] : [p, flip(p)], rr); weld(B, p, [-1, 0, 0], rr, rb); weld(B, flip(p), [1, 0, 0], rr, rb); }
  const H = L.handle; pipe(B, G, [[0.116, H[1], H[2]], [-0.116, H[1], H[2]]], 0.008, { open: true }); weld(B, [0, H[1], H[2]], [1, 0, 0], 0.008, 0.008); weld(B, [0, H[1], H[2]], [-1, 0, 0], 0.008, 0.008);
  // the wheel boxes and the axles through them: a bolt from the outer bar into the frame, its end standing out
  const { x: bx, z0, z1 } = L.box, A = L.wheel, q = 0.01, sq = (...a) => B.fine ? board(B, G, ...a, { r: 0.0022, seg: 2 }) : B.box(G, ...a);
  for (const s of [-1, 1]) {
    const X = (a, b) => s > 0 ? [a, b] : [-b, -a];
    sq(...X(bx - q, bx + q), A.y - q, A.y + q, z0 - q, z1 + q); for (const z of [z0, z1]) sq(...X(o + 0.002, bx - q), A.y - q, A.y + q, z - q, z + q);
    if (!B.fine) { B.cyl('dark', [s * (hw - 0.01), A.y, A.z], [s * (hw + 0.114), A.y, A.z], 0.007, 0.007, 6, false); continue; }
    B.cyl('black', [s * (hw - 0.024), A.y, A.z], [s * (hw + 0.116), A.y, A.z], 0.006, 0.006, 14, false);
    nut(B, 'black', s * (bx + q), s * (bx + q + 0.008), A.y, A.z, 0.0105); nut(B, 'black', s * (hw - 0.006), s * (hw - 0.014), A.y, A.z, 0.0105);
    B.cyl('metal', [s * (bx + q - 0.0002), A.y, A.z], [s * (bx + q + 0.0015), A.y, A.z], 0.0135, 0.0135, 20, false);
  }
}

/** The deck: two softwood boards, a wide and a narrow one, laid in the frame with a joint between them, and a screw in each corner. */
export function trailerDeck(B, { length = 0.87, width = 0.54 } = {}) {
  const hw = width / 2, hl = length / 2, y = DECK_Y, s = -hw + width * 0.735, k = 'deckwood';
  if (!B.fine) { B.box(k, -hw, s - 0.0015, y - T, y, -hl, hl); B.box(k, s + 0.0015, hw, y - T, y, -hl, hl); return; }
  board(B, k, -hw, s - 0.0011, y - T, y, -hl, hl, { r: 0.003, seg: 3, axis: 'z' }); board(B, k, s + 0.0011, hw, y - T, y - 0.0006, -hl, hl, { r: 0.0045, seg: 3, axis: 'z' });
  for (const x of [-hw + 0.013, hw - 0.013]) for (const z of [-hl + 0.013, hl - 0.013]) {
    B.cyl('black', [x, y - 0.004, z], [x, y + 0.0005, z], 0.0042, 0.0046, 14, false); B.box('metal', x - 0.003, x + 0.003, y + 0.0004, y + 0.0008, z - 0.0005, z + 0.0005);
  }
}

/** A wheel about the x axis, its middle at the origin, its outer side toward +x: a pneumatic tyre on a pressed disc. tape: yellow tape wound round the hub. */
export function trailerWheel(B, { tape = false } = {}) {
  const { r, w } = WHEEL, t = w / 2, c = r - t, spin = M4().makeRotationZ(-Math.PI / 2), n = B.fine ? 22 : 8, seg = B.fine ? 72 : 20, end = 2.5;
  // the tyre: its section from bead to bead, a little flatter where it runs; UVs across it and round it, to the tread's pitch
  const P = Array.from({ length: n + 1 }, (_, i) => { const a = -end + 2 * end * i / n; return new THREE.Vector2(c + t * Math.cos(a) - 0.0012 * Math.max(0, Math.cos(a)) ** 6, t * Math.sin(a)); });
  const g = new THREE.LatheGeometry(P, seg), uv = g.attributes.uv;
  for (let i = 0; i <= seg; i++) for (let j = 0; j <= n; j++) uv.setXY(i * (n + 1) + j, j / n * 0.115, i / seg * 26 * 0.03625);
  B.geo('biketyre', g, spin); g.dispose();
  // the disc: a rolled lip that holds the tyre, dished in toward the hub, the same on both sides
  const face = B.fine ? [[0.1085, 0.012], [0.1135, 0.0145], [0.1135, 0.0168], [0.1105, 0.0178], [0.107, 0.0165], [0.1045, 0.012], [0.102, 0.0075], [0.097, 0.005], [0.084, 0.0035], [0.06, 0.003], [0.046, 0.0042], [0.04, 0.0055], [0.0165, 0.0055]]
    : [[0.112, 0.015], [0.1, 0.007], [0.03, 0.012], [0.001, 0.012]];
  const d = new THREE.LatheGeometry([...face.slice().reverse().map(([a, b]) => new THREE.Vector2(a, -b)), ...face.map(([a, b]) => new THREE.Vector2(a, b))], seg); B.geo('wheeldisc', d, spin); d.dispose();
  if (!B.fine) { B.cyl('dark', [-0.03, 0, 0], [0.03, 0, 0], 0.016, 0.016, 8, false); if (tape) B.cyl('yellowtape', [0.01, 0, 0], [0.025, 0, 0], 0.025, 0.025, 10, false); return; }
  // the hub: a drum either side, collars on the axle, five bolts round it; the valve
  for (const s of [-1, 1]) {
    turned(B, 'black', [[0.0245, 0.003], [0.0245, 0.0198], [0.0232, 0.021], [0.0125, 0.0214], [0.0115, 0.028], [0.001, 0.0284]], { seg: 32, m: M4().makeRotationZ(-s * Math.PI / 2) });
    B.cyl('metal', [s * 0.028, 0, 0], [s * 0.034, 0, 0], 0.0095, 0.0095, 20, false);
    for (let i = 0; i < 5; i++) { const a = TAU * i / 5 + 0.3; nut(B, 'metal', s * 0.0045, s * 0.0098, 0.036 * Math.cos(a), 0.036 * Math.sin(a), 0.0042); }
  }
  const va = 2.2, v = (rad, x) => [x, rad * Math.cos(va), rad * Math.sin(va)];
  B.cyl('black', v(0.1025, 0.007), v(0.088, 0.017), 0.0042, 0.0034, 12, false); B.cyl('metal', v(0.088, 0.017), v(0.0815, 0.0215), 0.0026, 0.0026, 10, false); B.cyl('black', v(0.0835, 0.0201), v(0.076, 0.0253), 0.0036, 0.0033, 10, false);
  if (tape) {                                                                                             // two turns and a bit, its end lifting off
    const path = Array.from({ length: 61 }, (_, i) => { const a = i / 60 * TAU * 1.12, R = 0.025 + 0.0009 * i / 60 + (i > 56 ? (i - 56) * 0.0005 : 0); return [R * Math.sin(a), R * Math.cos(a)]; });
    const f = sweep(ribbon(path, 0.0005, 2), 0.0062, 0.0202); B.geo('yellowtape', f); f.dispose();
  }
}

/**
 * The clamp on the end of the drawbar, which is at the origin; it reaches toward −z. Two aluminium jaws hold a ball on the
 * drawbar, closed by a black star knob on a bolt against a spring; the long lower jaw ends in the toothed block for the seat post.
 */
export function trailerHitch(B) {
  const A = 'metal';
  if (!B.fine) {
    B.ball('dark', [0, 0, 0], 0.013, 0.013, 0.013, 1); B.box(A, -0.014, 0.014, 0.012, 0.02, -0.07, 0.014); B.box(A, -0.014, 0.014, -0.02, -0.012, -0.13, 0.014);
    B.cyl('dark', [0, -0.02, -0.032], [0, 0.034, -0.032], 0.004, 0.004, 6); B.cyl('dark', [0, 0.03, -0.032], [0, 0.044, -0.032], 0.022, 0.022, 8, false); B.box(A, -0.016, 0.016, -0.04, 0.004, -0.175, -0.13); return;
  }
  const jaw = (path, t, x) => { const g = sweep(ribbon(path, t, 4), -x, x, { bevel: 0.0022, bevelSeg: 3 }); B.geo(A, g); g.dispose(); };   // a cast plate bent along a path of (y, z)
  B.ball('dark', [0, 0, 0], 0.0125, 0.0125, 0.0125, 3); B.cyl('dark', [0, 0, 0], [0, 0, 0.012], 0.0085, 0.0095, 18, false);
  jaw([[0.002, 0.0175], [0.0095, 0.0165], [0.0145, 0.011], [0.0165, 0], [0.018, -0.015], [0.0185, -0.035], [0.0165, -0.05], [0.011, -0.062]], 0.0065, 0.0145);
  jaw([[-0.004, 0.0175], [-0.0105, 0.0155], [-0.0145, 0.009], [-0.0165, -0.002], [-0.018, -0.02], [-0.0185, -0.05], [-0.02, -0.08], [-0.0255, -0.108], [-0.034, -0.134]], 0.0075, 0.0145);
  // the hinge the jaws turn on, a barrel with a bolt through it
  B.cyl(A, [-0.0165, -0.004, -0.0655], [0.0165, -0.004, -0.0655], 0.0135, 0.0135, 30, false); B.cyl('dark', [-0.0185, -0.004, -0.0655], [0.0185, -0.004, -0.0655], 0.0072, 0.0072, 20, false);
  for (const s of [-1, 1]) nut(B, A, s * 0.0185, s * 0.0215, -0.004, -0.0655, 0.0058);
  // the bolt, its spring between the jaws, washer and star knob
  const z = -0.03, coil = Array.from({ length: 56 }, (_, i) => { const a = i / 55 * TAU * 4.5; return [0.0088 * Math.cos(a), -0.0125 + 0.025 * i / 55, z + 0.0088 * Math.sin(a)]; });
  const sp = tube(coil, [0.0014], { radial: 7, per: 1 }); B.geo(A, sp); sp.dispose();
  B.cyl(A, [0, -0.028, z], [0, 0.046, z], 0.0036, 0.0036, 14, false); B.cyl(A, [0, 0.0215, z], [0, 0.0232, z], 0.0095, 0.0095, 24, false);
  const hex = new THREE.CylinderGeometry(0.0072, 0.0072, 0.005, 6); B.geo(A, hex, M4().makeTranslation(0, -0.0245, z)); hex.dispose();
  const star = new THREE.Shape(Array.from({ length: 84 }, (_, i) => { const a = i / 84 * TAU, q = 0.0178 + 0.0046 * Math.tanh(2.2 * Math.cos(7 * a)); return new THREE.Vector2(q * Math.cos(a), q * Math.sin(a)); }));
  const kn = new THREE.ExtrudeGeometry(star, { depth: 0.0085, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.0016, bevelSegments: 3, curveSegments: 1 });
  B.geo('black', kn, M4().makeRotationX(-Math.PI / 2).setPosition(0, 0.0305, z)); kn.dispose();
  B.cyl('black', [0, 0.023, z], [0, 0.031, z], 0.0085, 0.0115, 24, false); B.cyl('black', [0, 0.0405, z], [0, 0.045, z], 0.0085, 0.0072, 24, false);
  // the block for the seat post: a V of upright teeth, two bolts through its cheeks
  B.transform(M4().makeTranslation(0, -0.035, -0.136), () => {
    board(B, A, -0.021, 0.021, -0.017, 0.017, -0.012, 0.002, { r: 0.0022 });
    for (const s of [-1, 1]) {
      board(B, A, Math.min(s * 0.013, s * 0.021), Math.max(s * 0.013, s * 0.021), -0.017, 0.017, -0.04, -0.011, { r: 0.0018 });
      for (let i = 0; i < 5; i++) {                                                                        // teeth, stepping out along the V
        const f = i / 4, x = s * (0.0115 - 0.0085 * (1 - f)), zc = -0.015 - 0.021 * f, tooth = new THREE.CylinderGeometry(0.0038, 0.0038, 0.032, 3);
        B.geo(A, tooth, M4().makeRotationY(s * 0.9).setPosition(x, 0, zc)); tooth.dispose();
      }
      for (const yy of [-0.0095, 0.0095]) nut(B, 'dark', s * 0.021, s * 0.0245, yy, -0.027, 0.0044);
    }
  });
}

/** A strip of red plastic tied round a bar along x at the origin: once round it, one end up and curling over, the other torn off short. */
export function redBand(B, { r = 0.01 } = {}) {
  if (!B.fine) { B.box('redband', -0.012, 0.012, -r - 0.003, r + 0.003, -r - 0.003, r + 0.003); B.box('redband', -0.011, 0.011, r, r + 0.055, -0.03, -0.026); return; }
  const path = [[-0.032, r + 0.008], [-0.021, r + 0.0045], [-0.01, r + 0.0025]], n = 34;
  for (let i = 0; i <= n; i++) { const f = i / n, a = f * TAU * 1.32, R = r + 0.0016 + 0.0026 * f; path.push([R * Math.sin(a), R * Math.cos(a)]); }
  const [y0, z0] = path[path.length - 1];
  for (const [dy, dz] of [[0.006, -0.005], [0.014, -0.008], [0.023, -0.0105], [0.031, -0.0145], [0.0365, -0.0205], [0.039, -0.028]]) path.push([y0 + dy, z0 + dz]);
  const g = sweep(ribbon(path, 0.0013, 3), -0.011, 0.011, { steps: 6 });
  soften(g, (x, y, z) => { const k = Math.max(0, y - r) / 0.05; return [k * (0.016 + 0.25 * x), 0, 22 * k * x * x]; });      // it leans to the right, widens and cups
  B.geo('redband', g); g.dispose();
}
