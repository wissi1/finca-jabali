import * as THREE from 'three';
import { makeRng } from '../../core/random.js';
import { board, tube, rod, turned } from '../../core/shapes.js';
import { staves, hoop } from './tub-fine.js';
import { fineStone } from './stones-fine.js';

// The sauna's stove and its water bucket in fine detail. The stove: a steel body on short legs with a cast door whose
// window shows the fire, an ash drawer, ribs down the sides, a basket of sauna stones on top (split diabase, see stones-fine.js), the flue from the back
// with a damper, and a slatted timber guard. The bucket: coopered staves bound in copper, two staves standing up as ears
// for a rope handle, water in it, and a wooden ladle leaning on the rim.

/** The sauna stove of sauna-stove.js, built in detail: stands on y = 0, centred, the door toward −z; the same flue, guard and stones. */
export function fineSaunaStove(B, { flue = 4.5, guard = true, stones = true, seed = 51 } = {}) {
  const top = 0.62, fz = 0.15;                                                     // the body's top, and the flue's place toward the back
  for (const x of [-0.2, 0.2]) for (const z of [-0.2, 0.2]) board(B, 'black', x - 0.022, x + 0.022, 0, 0.09, z - 0.022, z + 0.022, { r: 0.004, axis: 'y' });
  board(B, 'black', -0.25, 0.25, 0.08, top, -0.25, 0.25, { r: 0.012, seg: 3 });
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const z = -0.16 + i * 0.08; board(B, 'black', s > 0 ? 0.249 : -0.262, s > 0 ? 0.262 : -0.249, 0.13, top - 0.05, z - 0.006, z + 0.006, { r: 0.002, seg: 1, axis: 'y' }); }
  // the door: a cast frame round a window, the fire behind it, hinges on the left and a wooden grip on the right
  const [wx0, wx1, wy0, wy1] = [-0.1, 0.1, 0.3, 0.46];
  board(B, 'black', -0.15, wx0, 0.25, 0.51, -0.27, -0.248, { r: 0.004 }); board(B, 'black', wx1, 0.15, 0.25, 0.51, -0.27, -0.248, { r: 0.004 });
  board(B, 'black', wx0, wx1, 0.25, wy0, -0.27, -0.248, { r: 0.004 }); board(B, 'black', wx0, wx1, wy1, 0.51, -0.27, -0.248, { r: 0.004 });
  B.box('glow', wx0, wx1, wy0, wy1, -0.2515, -0.2495);
  rod(B, 'black', [-0.085, wy0 + 0.02, -0.25], [0.08, wy0 + 0.028, -0.25], 0.015, 0.013, 10); rod(B, 'black', [-0.07, wy0 + 0.05, -0.25], [0.065, wy0 + 0.026, -0.25], 0.011, 0.012, 10);
  for (const sg of [1, -1]) B.poly('glass', [[wx0, wy0, -0.264], [wx1, wy0, -0.264], [wx1, wy1, -0.264], [wx0, wy1, -0.264]], { n: [0, 0, sg] });
  for (const y of [0.29, 0.47]) rod(B, 'black', [-0.157, y - 0.025, -0.262], [-0.157, y + 0.025, -0.262], 0.008, 0.008, 10);
  for (const y of [0.33, 0.43]) rod(B, 'metal', [0.125, y, -0.27], [0.125, y, -0.302], 0.005, 0.005, 8);
  rod(B, 'oldwood', [0.125, 0.315, -0.306], [0.125, 0.445, -0.306], 0.011, 0.011, 14);
  // the ash drawer under it
  board(B, 'black', -0.12, 0.12, 0.12, 0.2, -0.258, -0.248, { r: 0.003 });
  rod(B, 'metal', [-0.04, 0.16, -0.272], [0.04, 0.16, -0.272], 0.005, 0.005, 8); for (const x of [-0.035, 0.035]) rod(B, 'metal', [x, 0.16, -0.258], [x, 0.16, -0.272], 0.004, 0.004, 6);
  // the stone basket: bars round it at two heights, rods between them
  const c = 0.245;
  for (const y of [top + 0.12, top + 0.24]) { B.box('black', -c, c, y - 0.01, y + 0.01, -c - 0.004, -c); B.box('black', -c, c, y - 0.01, y + 0.01, c, c + 0.004); B.box('black', -c - 0.004, -c, y - 0.01, y + 0.01, -c, c); B.box('black', c, c + 0.004, y - 0.01, y + 0.01, -c, c); }
  for (let i = 0; i <= 8; i++) { const t = -c + 2 * c * i / 8; for (const [x, z] of [[t, -c], [t, c], [-c, t], [c, t]]) B.cyl('black', [x, top, z], [x, top + 0.25, z], 0.0035, 0.0035, 6, false); }
  if (stones) {
    const rng = makeRng(seed);
    const layer = (y, inner, lim = 0.2, step = 0.072) => {
      for (let x = -lim; x <= lim + 1e-6; x += step) for (let z = -lim; z <= lim + 1e-6; z += step) {
        if (!inner && Math.max(Math.abs(x), Math.abs(z)) < lim - 0.01) continue;           // hidden inside: only the outside of a lower layer shows
        const px = x + rng.R(-0.014, 0.014), pz = z + rng.R(-0.014, 0.014);
        if (flue > 0.9 && Math.hypot(px, pz - fz) < 0.1) continue;
        const s = rng.R(0.036, 0.048);
        fineStone(B, 'sauna', [px, y + rng.R(-0.008, 0.008), pz], [s * rng.R(0.95, 1.2), s * rng.R(0.62, 0.8), s * rng.R(0.82, 1.05)], { rng, tilt: 0.35, res: 2 });
      }
    };
    layer(top + 0.04, false); layer(top + 0.1, false); layer(top + 0.16, false); layer(top + 0.22, true); layer(top + 0.27, true, 0.1, 0.07);
  }
  // the flue from the back of the top, a collar, a damper with its handle, and the cap
  if (flue > 0.9) {
    rod(B, 'black', [0, top, fz], [0, flue - 0.16, fz], 0.065, 0.065, 28);
    rod(B, 'black', [0, 1.06, fz], [0, 1.1, fz], 0.071, 0.071, 28);
    rod(B, 'metal', [-0.1, 1.32, fz], [0.08, 1.32, fz], 0.005, 0.005, 8); rod(B, 'oldwood', [-0.1, 1.32, fz], [-0.16, 1.32, fz], 0.011, 0.011, 12);
    B.cyl('dark', [0, flue - 0.16, fz], [0, flue, fz], 0.16, 0.05, 16, false);
  }
  if (!guard) return;
  // the guard: slats on two rails, along the front and the left side
  const slats = (n, put) => { for (let i = 0; i < n; i++) put(-0.42 + 0.01 + i * (0.84 - 0.02) / (n - 1)); };
  slats(9, x => board(B, 'wood', x - 0.03, x + 0.03, 0, 0.9, -0.42, -0.4, { r: 0.005, axis: 'y' }));
  slats(9, z => board(B, 'wood', -0.42, -0.4, 0, 0.9, z - 0.03, z + 0.03, { r: 0.005, axis: 'y' }));
  for (const y of [0.16, 0.78]) { board(B, 'wood', -0.4, 0.42, y - 0.03, y + 0.03, -0.4, -0.378, { r: 0.003 }); board(B, 'wood', -0.4, -0.378, y - 0.03, y + 0.03, -0.378, 0.42, { r: 0.003 }); }
}

/** The sauna bucket of sauna-stove.js, built in detail: on y = 0, r at the foot, h high; ladle: a ladle in it, leaning toward −z. */
export function fineSaunaBucket(B, { r = 0.13, h = 0.23, ladle = true } = {}) {
  const flare = 0.02 / 0.23, wall = 0.013, n = 20, R = y => r + flare * y, ri = y => R(y) - wall;
  staves(B, 'oldwood', { r, h, wall, n, flare, ears: [0, n / 2], earH: 0.05 });
  const circle = (rad, y) => Array.from({ length: 40 }, (_, i) => [rad * Math.sin(-2 * Math.PI * i / 40), y, rad * Math.cos(-2 * Math.PI * i / 40)]);
  B.poly('oldwood', circle(ri(0.015), 0.015), { n: [0, 1, 0] });
  for (const y of [0.045, h - 0.05]) hoop(B, 'copper', R(y) + 0.0006, y, { tall: 0.018, thick: 0.0025, flare, lug: false, seg: 56 });
  const level = h - 0.055, w = new THREE.CircleGeometry(ri(level) - 0.0002, 48);
  B.geo('water', w, new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(0, level, 0), 2 * r, 2 * r); w.dispose();
  // a rope through the two ears, knotted outside them
  const yh = h + 0.028, xe = R(yh) - wall / 2, rope = tube([[-xe - 0.025, yh, 0], [-xe + 0.02, yh + 0.006, 0], [-0.07, h + 0.12, 0], [0, h + 0.14, 0], [0.07, h + 0.12, 0], [xe - 0.02, yh + 0.006, 0], [xe + 0.025, yh, 0]], [0.0055], { radial: 8, per: 6 });
  B.geo('sand', rope); rope.dispose();
  for (const s of [-1, 1]) B.ball('sand', [s * (xe + 0.028), yh, 0], 0.011, 0.012, 0.011, 1);
  if (!ladle) return;
  // the ladle: a turned bowl in the water and a long handle that rests on the rim
  const dir = new THREE.Vector3(0.45, 0, -0.89).normalize(), tilt = 0.62, d = new THREE.Vector3(dir.x * Math.cos(tilt), Math.sin(tilt), dir.z * Math.cos(tilt));
  const rim = new THREE.Vector3(dir.x * (ri(h) - 0.004), h + 0.011, dir.z * (ri(h) - 0.004)), S = rim.clone().addScaledVector(d, -0.2), E = rim.clone().addScaledVector(d, 0.21);
  const bowl = S.clone().addScaledVector(dir, -0.04); bowl.y -= 0.028;
  turned(B, 'oldwood', [[0, 0], [0.028, 0], [0.04, 0.01], [0.045, 0.027], [0.045, 0.032], [0.041, 0.032], [0.04, 0.027], [0.035, 0.013], [0.025, 0.005], [0, 0.005]], { seg: 36, at: bowl.toArray() });
  rod(B, 'oldwood', [bowl.x + dir.x * 0.04, bowl.y + 0.03, bowl.z + dir.z * 0.04], S.toArray(), 0.008, 0.009, 12);
  rod(B, 'oldwood', S.toArray(), E.toArray(), 0.009, 0.011, 12);
}
