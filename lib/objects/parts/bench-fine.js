import * as THREE from 'three';
import { vnoise } from '../../core/random.js';
import { board, sweep, sweepAxis, roundedRect, ribbon, pillow, tube, soften } from '../../core/shapes.js';

// The bench of the cool room in fine detail: planked oak on block legs, a linen seat pad with piping and scatter cushions,
// terry towels folded and rolled, and (as an option) towels hung over pegs on the wall.

const T = 0.012, GAP = 0.0015;   // a towel's thickness, and the air between its layers

/** A towel folded flat, standing on y = 0 about the origin: w along x, d deep, its folds toward −z. */
export function foldedTowel(B, key, { w = 0.36, d = 0.26, layers = 4, seed = 1 } = {}) {
  const R = (T + GAP) / 2, path = [], jit = k => (vnoise(k * 3.3 + seed * 5.1, seed * 1.7) - 0.5) * 0.012;
  const front = j => -d / 2 + R + jit(j), back = j => d / 2 - R + jit(j + 9);          // where the j-th fold at the front and at the back turns
  for (let k = 0; k < layers; k++) {
    const y = T / 2 + k * (T + GAP), fwd = k % 2 === 0, j = k >> 1, z0 = fwd ? back(j - 1) : front(j), z1 = fwd ? front(j) : back(j), m = 6;
    for (let i = 0; i <= m; i++) path.push([y, z0 + (z1 - z0) * i / m]);
    if (k === layers - 1) break;
    for (let i = 1; i < 6; i++) { const a = Math.PI * i / 6; path.push([y + R - R * Math.cos(a), z1 + (fwd ? -1 : 1) * R * Math.sin(a)]); }   // the fold up to the next layer
  }
  const g = sweep(ribbon(path, T, 4), -w / 2, w / 2, { bevel: 0.004, bevelSeg: 2, steps: 3, uvo: [seed * 0.13, seed * 0.07] });
  B.geo(key, g); g.dispose();
  return layers * (T + GAP);
}

/** A towel rolled up, lying on y = 0 about the origin, its axis along x. Returns its diameter. */
export function rolledTowel(B, key, { w = 0.34, turns = 3.3, seed = 1 } = {}) {
  const r0 = 0.011, pitch = T + GAP, ro = r0 + pitch * turns + T / 2, path = [], n = Math.ceil(turns * 26);
  for (let i = 0; i <= n; i++) { const a = turns * 2 * Math.PI * i / n, r = r0 + pitch * a / (2 * Math.PI), b = a - turns * 2 * Math.PI - Math.PI / 2; path.push([ro + r * Math.sin(b), r * Math.cos(b)]); }   // the loose end comes out underneath
  const g = sweep(ribbon(path, T, 4), -w / 2, w / 2, { bevel: 0.004, bevelSeg: 2, steps: 3, uvo: [seed * 0.17, seed * 0.05] });
  B.geo(key, g); g.dispose();
  return ro * 2;
}

/** A towel hung over a peg at (x, y, z = 0): the front falls lower than the back. */
function hungTowel(B, key, x, y, { w = 0.34, front = 0.36, back = 0.22 } = {}) {
  const r = 0.016, zc = -0.036, path = [], m = 8;
  for (let i = 0; i <= m; i++) path.push([y - front + front * i / m, zc - r]);
  for (let i = 1; i < 6; i++) { const a = Math.PI * i / 6; path.push([y + r * Math.sin(a), zc - r * Math.cos(a)]); }
  for (let i = 0; i <= m; i++) path.push([y - back * i / m, zc + r]);
  const g = sweep(ribbon(path, 0.009, 4), x - w / 2, x + w / 2, { bevel: 0.003, bevelSeg: 2, steps: 8, uvo: [x * 0.31, 0] });
  soften(g, (px, py) => [0, 0, 0.004 * Math.sin(px * 46 + x * 9) * Math.max(0, Math.min(1, (y - py) / 0.2))]);   // it hangs in shallow folds
  B.geo(key, g); g.dispose();
}

/** A seat pad from its bounds: soft edges, a slightly uneven top, piping round the top and the bottom edge. */
export function seatPad(B, key, x0, x1, y0, y1, z0, z1, { r = 0.036, seed = 1 } = {}) {
  const g = sweep(roundedRect(y0, y1, z0, z1, r, 5, 6), x0, x1, { bevel: r, bevelSeg: 5, steps: Math.max(4, Math.round((x1 - x0) / 0.09)), uvo: [seed * 0.21, 0] });
  soften(g, (x, y, z) => 0.0045 * (vnoise(x * 6 + seed, z * 9 + y * 5) - 0.45) + 0.003 * (vnoise(x * 19 + 4, z * 23 + y * 17 + seed) - 0.5));
  B.geo(key, g); g.dispose();
  const k = 0.29 * r;
  for (const y of [y1 - k, y0 + k]) {
    const pts = roundedRect(x0 + k, x1 - k, z0 + k, z1 - k, r - k, 4).map(o => [o.p[0], y, o.p[1]]), p = tube(pts, [0.0045], { radial: 6, per: 1, closed: true });
    B.geo(key, p); p.dispose();
  }
}

/** A scatter cushion with piping, leaning back by `lean` on a seat at height y, its middle at (x, z). */
export function cushion(B, key, x, y, z, { w = 0.44, h = 0.44, t = 0.18, lean = 0.32, yaw = 0, roll = 0, seed = 1 } = {}) {
  const { geometry, seam } = pillow(w, h, t, { seed }), e = new THREE.Euler(lean, yaw, roll, 'YXZ');
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y + h / 2 * Math.cos(lean) - 0.012, z), new THREE.Quaternion().setFromEuler(e), new THREE.Vector3(1, 1, 1));
  B.geo(key, geometry, m); geometry.dispose();
  const p = tube(seam, [0.004], { radial: 6, per: 2, closed: true }); B.geo(key, p, m); p.dispose();
}

/**
 * The bench of furniture.js's towelBench, built in detail: along a wall at z = 0 (the room towards −z), from x = 0 to length.
 * cushions: a seat pad with scatter cushions, the towel end left bare. hooks: pegs on the wall with towels hung over them.
 */
export function fineTowelBench(B, { length = 2, towels = true, cushions = false, hooks = true, seed = 1 } = {}) {
  const L = length, top = 0.47;
  // three planks on two aprons and block legs
  [[-0.45, -0.302], [-0.3, -0.152], [-0.15, 0]].forEach(([z0, z1]) => board(B, 'oldwood', 0, L, top - 0.05, top, z0, z1, { r: 0.004 }));
  const inset = Math.min(0.1, L * 0.08);
  board(B, 'oldwood', inset, L - inset, 0.33, top - 0.05, -0.425, -0.385); board(B, 'oldwood', inset, L - inset, 0.33, top - 0.05, -0.065, -0.025);
  const legs = L > 2.4 ? [inset - 0.04, L / 2 - 0.045, L - inset - 0.05] : [inset - 0.04, L - inset - 0.05];
  legs.forEach(x => board(B, 'oldwood', x, x + 0.09, 0, top - 0.05, -0.43, -0.02, { r: 0.004, axis: 'y' }));

  const bare = cushions && L >= 1.5 ? 0.5 : 0;                                         // the end kept free for towels
  if (cushions) {
    const x0 = bare ? bare + 0.02 : 0.015, x1 = L - 0.015, pad = top + 0.11, len = x1 - x0;
    seatPad(B, 'linen', x0, x1, top, pad, -0.44, -0.01, { seed });
    const n = len > 1.3 ? 3 : len > 0.75 ? 2 : len > 0.42 ? 1 : 0, c = x0 + len * (towels && bare ? 0.6 : 0.5);
    if (n >= 2) { cushion(B, 'olive', c - 0.3, pad, -0.095, { lean: 0.3, roll: 0.05, seed: seed + 1 }); cushion(B, 'olive', c + 0.14, pad, -0.1, { lean: 0.34, yaw: -0.08, roll: -0.04, seed: seed + 2 }); }
    if (n === 1) cushion(B, 'olive', c, pad, -0.095, { seed: seed + 1 });
    if (n >= 3) cushion(B, 'sand', c + 0.36, pad, -0.26, { w: 0.4, h: 0.4, t: 0.16, lean: 0.5, yaw: -0.28, roll: 0.07, seed: seed + 3 });
    if (towels && len > 1.0) B.place({ x: x0 + 0.22, y: pad - 0.004, z: -0.27, yaw: 0.06 }, () => { const h = foldedTowel(B, 'towel', { seed }); B.place({ y: h, yaw: -0.11 }, () => foldedTowel(B, 'towel', { w: 0.35, d: 0.25, seed: seed + 4 })); });
  }
  if (towels && bare) {                                                                // two rolled towels on the bare end
    B.place({ x: 0.245, y: top, z: -0.125, yaw: 0.03 }, () => rolledTowel(B, 'towel', { seed }));
    B.place({ x: 0.235, y: top, z: -0.305, yaw: -0.05 }, () => rolledTowel(B, 'towel', { w: 0.33, turns: 3.1, seed: seed + 2 }));
  } else if (towels && !cushions) {                                                    // a folded pair on the wood
    B.place({ x: Math.min(0.6, L / 2), y: top, z: -0.22, yaw: 0.04 }, () => { const h = foldedTowel(B, 'towel', { seed }); B.place({ y: h, yaw: -0.1 }, () => foldedTowel(B, 'sand', { w: 0.35, d: 0.25, seed: seed + 4 })); });
  }
  if (hooks) [0.3, 0.8, 1.3, 1.8].forEach((x, i) => {
    if (x > L) return;
    B.cyl('metal', [x, 0.86, 0], [x, 0.872, -0.05], 0.007, 0.007, 10); B.ball('metal', [x, 0.8735, -0.054], 0.0105, 0.0105, 0.0105, 1);
    if (towels && i < 3) hungTowel(B, ['towel', 'olive', 'sand'][i], x, 0.865, { front: 0.36 - 0.05 * (i % 2), back: 0.2 + 0.04 * i });
  });
}
