import * as THREE from 'three';
import { board, sweep, sweepAxis, roundedPoly, roundedRect } from '../../core/shapes.js';

// The cold tub in fine detail: a coopered tub of staves with eased edges that meet in fine V-joints, flat steel hoops
// drawn tight by a bolted lug each, a raised bottom, water that stands below the rim, and a slatted step.

const frac = x => x - Math.floor(x), rnd = (i, s) => frac(Math.sin(i * 127.1 + s * 311.7) * 43758.5453);

/**
 * A flat hoop round a coopered vessel at height y, R the vessel's radius there: a band `tall` high and `thick` thick that
 * leans out with the vessel's `flare`; with `lug`, drawn tight by a lug and bolt at angle `at`.
 */
export function hoop(B, key, R, y, { tall = 0.034, thick = 0.003, at = 2.3, flare = 0, lug = true, seg = 72 } = {}) {
  const prof = roundedRect(R, R + thick, y - tall / 2, y + tall / 2, 0.001, 1).map(o => new THREE.Vector2(o.p[0] + flare * (o.p[1] - y), o.p[1])); prof.push(prof[0].clone());
  const g = new THREE.LatheGeometry(prof, seg); B.geo(key, g); g.dispose();
  if (!lug) return;
  // the lug: an ear on each end of the band, a bolt through both, a nut either side
  B.place({ x: (R + thick) * Math.sin(at), y, z: (R + thick) * Math.cos(at), yaw: at }, () => {
    for (const s of [-1, 1]) {
      board(B, key, s * 0.021 - 0.003, s * 0.021 + 0.003, -tall / 2, tall / 2, -0.001, 0.02, { r: 0.001, seg: 1 });
      const nut = new THREE.CylinderGeometry(0.0075, 0.0075, 0.006, 6); B.geo(key, nut, new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(s * 0.028, 0, 0.011)); nut.dispose();
    }
    B.cyl(key, [-0.038, 0, 0.011], [0.038, 0, 0.011], 0.0035, 0.0035, 8, false);
  });
}

/**
 * The staves of a coopered vessel round the y axis, from y = 0 to h: n staves `wall` thick with eased edges, meeting in
 * fine V-joints, radius r at the foot and opening out by `flare` (metres of radius per metre up). Stave 0 lies toward +x.
 * ears: staves drawn `earH` taller, as the lugs a bucket's handle goes through.
 */
export function staves(B, key, { r, h, wall, n, flare = 0, ears = [], earH = 0 }) {
  const da = Math.PI / n, gap = 0.0004, ri = r - wall, m = new THREE.Matrix4(), e = Math.min(0.005, wall * 0.25);
  for (let k = 0; k < n; k++) {
    // the stave seen from above, its middle line toward +x: (across, outward). Its sides run toward the centre.
    const out = r + (rnd(k, 1) - 0.5) * 0.0016, tin = ri * Math.sin(da) - gap, tout = out * Math.sin(da) - gap, a = ri * Math.cos(da), b = out * Math.cos(da);
    const sec = roundedPoly([[-tin, a], [tin, a], [tout, b], [-tout, b]], [e * 0.3, e * 0.3, e * 0.6, e * 0.6], 2);
    const top = h + (ears.includes(k) ? earH : 0) + (rnd(k, 2) - 0.5) * 0.003, g = sweep(sec, 0, top, { bevel: e, bevelSeg: 2, uvo: [rnd(k, 3) * 1.2, rnd(k, 4) * 0.3] });
    g.applyMatrix4(m.makeRotationY(2 * da * k).multiply(sweepAxis('y')));
    if (flare) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const f = 1 + flare * p.getY(i) / r; p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); } }
    B.geo(key, g); g.dispose();
  }
}

/** Cold tub in fine detail: radius r, height h, centred on the origin, a step in front (−z). The same measures as the simple coldTub. */
export function fineColdTub(B, { r = 0.62, h = 1.1, step = true } = {}) {
  const wall = 0.04, N = Math.max(12, Math.round(2 * Math.PI * r / 0.1)), ri = r - wall;
  staves(B, 'oldwood', { r, h, wall, n: N });
  // the bottom, let into the staves a hand above the floor
  const circle = (R, y) => Array.from({ length: 48 }, (_, i) => [R * Math.sin(-2 * Math.PI * i / 48), y, R * Math.cos(-2 * Math.PI * i / 48)]);
  B.poly('oldwood', circle(ri - 0.0005, 0.1), { n: [0, 1, 0] });
  // the water, a hand below the rim: it reaches a hair into the staves, so no gap shows at its edge
  const level = h - Math.min(0.09, h * 0.1), w = new THREE.CircleGeometry(ri - 0.0005, 64);
  B.geo('water', w, new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(0, level, 0), 2 * ri, 2 * ri); w.dispose();
  const bands = h >= 0.85 ? [0.13, h * 0.52, h - 0.17] : [0.13, h - 0.17];
  bands.forEach((y, i) => hoop(B, 'metal', r + 0.0008, y, { at: 2.3 + i * 0.09 }));
  if (step) {
    // a step of three slats on two cheeks, a rail between them front and back
    const z0 = -r - 0.45, z1 = -r - 0.05, top = 0.35, t = 0.03;
    for (const s of [-1, 1]) board(B, 'oldwood', s * 0.2 - 0.0175, s * 0.2 + 0.0175, 0, top - t, z0 + 0.025, z1 - 0.025, { axis: 'z' });
    for (const z of [z0 + 0.05, z1 - 0.08]) board(B, 'oldwood', -0.1825, 0.1825, top - t - 0.07, top - t, z, z + 0.03);
    const n = 3, sg = 0.008, sw = (z1 - z0 - sg * (n - 1)) / n;
    for (let i = 0; i < n; i++) board(B, 'oldwood', -0.26, 0.26, top - t, top, z0 + i * (sw + sg), z0 + i * (sw + sg) + sw, { r: 0.004 });
  }
}
