import * as THREE from 'three';
import { vnoise } from '../../core/random.js';
import { board, sweep, roundedRect, tube, soften, rod, turned } from '../../core/shapes.js';
import { seatPad, foldedTowel } from './bench-fine.js';

// The lounger and the side table of the rest room in fine detail: an oak spa lounger with a reclined back, a piped
// mattress, a neck roll and a towel; a turned oak side table with a lower shelf, a glazed teapot and a cup of tea.

/**
 * The lounger of furniture.js, built in detail: 2 m along x, centred, 0.7 m wide, the head at −x. An oak frame on block
 * legs with slats across, the back raised on two struts; a piped canvas mattress in two parts, a neck roll, a folded towel.
 */
export function fineLounger(B, { seed = 1, recline = 0.5, towel = true } = {}) {
  const top = 0.3, hinge = -0.4, slat = 0.022;
  // the frame: side rails, end rails, legs with a stretcher between each pair
  for (const s of [-1, 1]) board(B, 'oldwood', -1, 1, 0.2, top, s > 0 ? 0.318 : -0.35, s > 0 ? 0.35 : -0.318, { r: 0.004 });
  for (const x of [-1, 0.968]) board(B, 'oldwood', x, x + 0.032, 0.21, top - 0.005, -0.318, 0.318, { r: 0.003 });
  for (const x of [-0.9, 0.9]) {
    for (const s of [-1, 1]) board(B, 'oldwood', x - 0.032, x + 0.032, 0, 0.2, s > 0 ? 0.29 : -0.35, s > 0 ? 0.35 : -0.29, { r: 0.004, axis: 'y' });
    board(B, 'oldwood', x - 0.02, x + 0.02, 0.06, 0.1, -0.29, 0.29, { r: 0.003 });
  }
  // slats across the flat part, with air between them
  const n = 15, x0 = hinge + 0.01, x1 = 0.96, w = (x1 - x0 - 0.018 * (n - 1)) / n;
  for (let i = 0; i < n; i++) board(B, 'oldwood', x0 + i * (w + 0.018), x0 + i * (w + 0.018) + w, top, top + slat, -0.34, 0.34, { r: 0.003, axis: 'z' });
  B.place({ x: (x0 + x1) / 2 + 0.01, y: top + slat }, () => seatPad(B, 'canvas', -(x1 - x0) / 2, (x1 - x0) / 2, 0, 0.075, -0.325, 0.325, { r: 0.03, seed }));
  if (towel) B.place({ x: 0.66, y: top + slat + 0.075, z: 0.02, yaw: Math.PI / 2 + 0.05 }, () => foldedTowel(B, 'towel', { w: 0.42, d: 0.3, layers: 4, seed: seed + 3 }));

  // the back, raised about the hinge: drawn lying along −x from it, then tilted up by `recline`
  const L = 0.6, back = new THREE.Matrix4().makeTranslation(hinge, top, 0).multiply(new THREE.Matrix4().makeRotationZ(-recline));
  B.transform(back, () => {
    for (const s of [-1, 1]) board(B, 'oldwood', -L, 0, -0.045, 0, s > 0 ? 0.295 : -0.325, s > 0 ? 0.325 : -0.295, { r: 0.003 });
    const m = 7, sw = (L - 0.018 * (m - 1)) / m;
    for (let i = 0; i < m; i++) board(B, 'oldwood', -L + i * (sw + 0.018), -L + i * (sw + 0.018) + sw, 0, slat, -0.335, 0.335, { r: 0.003, axis: 'z' });
    seatPad(B, 'canvas', -L + 0.01, -0.005, slat, slat + 0.075, -0.325, 0.325, { r: 0.03, seed: seed + 1 });
    // a neck roll near the top of the back
    const r = 0.068, roll = sweep(roundedRect(-r, r, -r, r, r, 8), -0.29, 0.29, { bevel: 0.035, bevelSeg: 4, steps: 8, uvo: [seed * 0.3, 0] });
    soften(roll, (x, y, z) => -0.006 * Math.pow(Math.abs(x) / 0.29, 6) + 0.002 * (vnoise(x * 12 + seed, y * 9 + z * 7) - 0.5));
    B.geo('sand', roll, new THREE.Matrix4().makeTranslation(-L + 0.17, slat + 0.075 + r - 0.012, 0).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2))); roll.dispose();
  });
  // two struts from a cross bar on the rails up under the back
  const xs = -0.85, t = (hinge - xs) / Math.cos(recline), yb = top + t * Math.sin(recline) - 0.045 / Math.cos(recline);
  board(B, 'oldwood', xs - 0.03, xs + 0.03, top - 0.03, top, -0.318, 0.318, { r: 0.003 });
  for (const s of [-1, 1]) board(B, 'oldwood', xs - 0.018, xs + 0.018, top, yb + 0.01, s > 0 ? 0.25 : -0.29, s > 0 ? 0.29 : -0.25, { r: 0.003, axis: 'y' });
}

/** The side table of furniture.js, built in detail: r the top's radius, h its height; tea: a teapot, a cup on its saucer. */
export function fineSideTable(B, { r = 0.22, h = 0.42, tea = true } = {}) {
  const t = 0.028;
  turned(B, 'oldwood', [[0, h - t], [r - 0.012, h - t], [r - 0.004, h - t + 0.003], [r, h - t + 0.01], [r, h - 0.007], [r - 0.003, h - 0.002], [r - 0.009, h], [0, h]], { seg: 64, planar: true });
  // three legs, splayed a little, and a round shelf low between them
  const rt = r * 0.68, rf = r * 0.86, ys = 0.12, rs = rf - (rf - rt) * ys / (h - t) + 0.004;
  for (let k = 0; k < 3; k++) { const a = 2 * Math.PI * k / 3 + 0.5; rod(B, 'oldwood', [rf * Math.cos(a), 0, rf * Math.sin(a)], [rt * Math.cos(a), h - t + 0.002, rt * Math.sin(a)], 0.013, 0.019); }
  turned(B, 'oldwood', [[0, ys - 0.009], [rs - 0.004, ys - 0.009], [rs, ys - 0.005], [rs, ys + 0.005], [rs - 0.004, ys + 0.009], [0, ys + 0.009]], { seg: 48, planar: true });
  if (!tea) return;
  // the teapot: a bellied body, a lid with a knob, a spout and a handle
  const px = -0.05 * r / 0.22, pz = -0.05 * r / 0.22;
  B.place({ x: px, y: h, z: pz, yaw: 0.5 }, () => {
    turned(B, 'glaze', [[0, 0], [0.042, 0], [0.047, 0.004], [0.06, 0.022], [0.069, 0.048], [0.07, 0.068], [0.064, 0.09], [0.052, 0.106], [0.042, 0.112],
      [0.043, 0.115], [0.036, 0.124], [0.022, 0.13], [0.01, 0.132], [0.009, 0.137], [0.013, 0.143], [0.01, 0.149], [0, 0.15]], { seg: 48 });
    const sp = tube([[0.058, 0.04, 0], [0.085, 0.06, 0], [0.1, 0.09, 0], [0.118, 0.118, 0]], [0.016, 0.0065], { radial: 12, per: 6 }); B.geo('glaze', sp); sp.dispose();
    const ha = tube([[-0.062, 0.098, 0], [-0.098, 0.1, 0], [-0.113, 0.07, 0], [-0.097, 0.04, 0], [-0.066, 0.034, 0]], [0.0075], { radial: 10, per: 6 }); B.geo('glaze', ha); ha.dispose();
  });
  // the cup on its saucer, tea in it
  B.place({ x: 0.1 * r / 0.22, y: h, z: 0.08 * r / 0.22, yaw: -0.7 }, () => {
    turned(B, 'glaze', [[0, 0], [0.04, 0], [0.043, 0.003], [0.068, 0.011], [0.07, 0.014], [0.066, 0.015], [0.045, 0.009], [0, 0.008]], { seg: 48 });
    turned(B, 'glaze', [[0, 0.009], [0.024, 0.009], [0.027, 0.013], [0.035, 0.035], [0.041, 0.062], [0.041, 0.065], [0.038, 0.065], [0.034, 0.04], [0.026, 0.017], [0, 0.015]], { seg: 48 });
    const tea = new THREE.CircleGeometry(0.0362, 32); B.geo('tea', tea, new THREE.Matrix4().makeTranslation(0, 0.052, 0).multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2))); tea.dispose();
    const ha = tube([[0.038, 0.054, 0], [0.058, 0.056, 0], [0.064, 0.038, 0], [0.05, 0.024, 0], [0.034, 0.026, 0]], [0.0045], { radial: 8, per: 6 }); B.geo('glaze', ha); ha.dispose();
  });
}
