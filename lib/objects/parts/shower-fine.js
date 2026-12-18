import * as THREE from 'three';
import { board, tube, rod, turned } from '../../core/shapes.js';

// The rain shower in fine detail: a thermostatic mixer bar on two wall unions, a riser that bends over into the arm,
// a slim round head with rings of nozzles, a hand shower in its holder with a hose, a stone tray with a linear drain,
// and the glass screen in a wall channel.

const along = (dir, at) => new THREE.Matrix4().makeRotationZ(dir > 0 ? -Math.PI / 2 : Math.PI / 2).setPosition(...at);   // a turned body's axis laid along ±x

/**
 * The rain shower of bath.js, built in detail: on a wall at z = 0, the room toward +z; the same measures and screen.
 * wall(y): how far the wall stands into the room at height y, for a wall that leans in (a vault): the mixer sits on it,
 * the riser follows it up, and the head keeps clear of it.
 */
export function fineRainShower(B, { head = 1.48, screen = true, screenTop = () => 2.0, depth = 0.95, wall = () => 0 } = {}) {
  const tray = 0.03, mx = 1.05, zr = 0.065, arm = head + 0.075, w0 = wall(mx);       // tray top, the mixer's height, the riser's distance from the wall
  const zR = y => wall(y) + zr;                                                       // the riser's line, a hand off the wall
  // the mixer bar on two unions, each with a cover plate on the wall, and its two knobs
  for (const s of [-1, 1]) {
    turned(B, 'metal', [[0, 0], [0.03, 0], [0.032, 0.002], [0.03, 0.006], [0, 0.007]], { seg: 32, m: new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(s * 0.075, mx, w0) });
    rod(B, 'metal', [s * 0.075, mx, w0 + 0.005], [s * 0.075, mx, w0 + zr], 0.011, 0.011, 16);
    rod(B, 'metal', [s * 0.075, mx, w0 + 0.026], [s * 0.075, mx, w0 + 0.042], 0.016, 0.016, 6);                               // the union nut
  }
  const zm = w0 + zr;
  rod(B, 'metal', [-0.15, mx, zm], [0.15, mx, zm], 0.026, 0.026, 32);
  for (const s of [-1, 1]) turned(B, 'metal', [[0, 0], [0.026, 0], [0.029, 0.003], [0.029, 0.03], [0.027, 0.034], [0.018, 0.037], [0, 0.038]], { seg: 36, m: along(s, [s * 0.15, mx, zm]) });
  for (const s of [-1, 1]) for (let k = 0; k < 18; k++) {                                                          // the knobs' grip ribs
    const a = 2 * Math.PI * k / 18; B.box('metal', s * 0.158 - 0.006, s * 0.158 + 0.006, mx + 0.0285 * Math.cos(a) - 0.0012, mx + 0.0285 * Math.cos(a) + 0.0012, zm + 0.0285 * Math.sin(a) - 0.0012, zm + 0.0285 * Math.sin(a) + 0.0012);
  }
  // the riser out of the bar's top, up along the wall, bending over into the arm; the head far enough out to clear the wall
  const pts = [], yt = arm - 0.06;
  for (let i = 0; i <= 6; i++) { const y = mx + (yt - mx) * i / 6; pts.push([0, y, i ? zR(y) : zm]); }
  const zl = zR(yt); let zh = Math.max(0.45, wall(head + 0.02) + 0.2);
  pts.push([0, arm - 0.015, zl + 0.04], [0, arm, zl + 0.1]);
  if (zh > zl + 0.13) pts.push([0, arm, zh]); else zh = zl + 0.1;
  const riser = tube(pts, [0.011], { radial: 16, per: 6 });
  B.geo('metal', riser); riser.dispose();
  const yb = (mx + arm) / 2 + 0.05, wb = wall(yb);
  turned(B, 'metal', [[0, 0], [0.022, 0], [0.023, 0.002], [0.02, 0.005], [0, 0.006]], { seg: 28, m: new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, yb, wb) });
  rod(B, 'metal', [0, yb, wb + 0.004], [0, yb, zR(yb) - 0.012], 0.007, 0.007, 12); rod(B, 'metal', [0, yb - 0.012, zR(yb - 0.012)], [0, yb + 0.012, zR(yb + 0.012)], 0.016, 0.016, 20);
  // the head under the arm's end: a joint, then a slim disc with rings of nozzles on its face
  rod(B, 'metal', [0, arm, zh], [0, head + 0.016, zh], 0.012, 0.012, 16); B.ball('metal', [0, head + 0.024, zh], 0.017, 0.017, 0.017, 2);
  const yf = head - 0.012;
  turned(B, 'metal', [[0, 0], [0.148, 0], [0.153, 0.003], [0.155, 0.008], [0.152, 0.014], [0.14, 0.018], [0.04, 0.022], [0, 0.023]], { seg: 72, at: [0, yf, zh] });
  for (let rr = 0.02; rr < 0.135; rr += 0.0225) {
    const n = Math.round(2 * Math.PI * rr / 0.017);
    for (let k = 0; k < n; k++) { const a = 2 * Math.PI * (k + (rr * 50 % 1)) / n; B.cyl('black', [rr * Math.cos(a), yf - 0.003, zh + rr * Math.sin(a)], [rr * Math.cos(a), yf + 0.001, zh + rr * Math.sin(a)], 0.0026, 0.0028, 6, false); }
  }
  // a hand shower in its holder on the riser, the hose looping down to the mixer
  if (arm - mx > 0.38) {
    const yh = mx + 0.22, bot = [0.0, yh - 0.11, zR(yh - 0.11) + 0.03], top = [0.0, yh + 0.1, zR(yh + 0.1) + 0.068];
    rod(B, 'metal', [0, yh - 0.014, zR(yh - 0.014)], [0, yh + 0.014, zR(yh + 0.014)], 0.016, 0.016, 20); board(B, 'metal', -0.008, 0.008, yh - 0.012, yh + 0.012, zR(yh) + 0.01, zR(yh) + 0.042, { r: 0.002, seg: 1 });
    rod(B, 'metal', bot, top, 0.012, 0.016, 20);
    turned(B, 'metal', [[0, 0], [0.04, 0], [0.045, 0.004], [0.045, 0.012], [0.04, 0.018], [0, 0.02]], { seg: 40, m: new THREE.Matrix4().compose(new THREE.Vector3(...top), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2 - 0.18, 0, 0)), new THREE.Vector3(1, 1, 1)) });
    const hose = tube([bot, [0.01, yh - 0.3, zm + 0.1], [0.05, mx - 0.24, zm + 0.11], [0.1, mx - 0.19, zm + 0.06], [0.085, mx - 0.07, zm + 0.002], [0.08, mx - 0.026, zm]], [0.0065], { radial: 10, per: 8 });
    B.geo('metal', hose); hose.dispose();
  }
  // the tray: a stone slab with a linear drain along the wall
  board(B, 'slab', -0.45, 0.45, 0, tray, 0, depth, { r: 0.005 });
  B.box('black', -0.39, 0.39, tray, tray + 0.0006, 0.045, 0.105);
  for (let i = 0; i < 5; i++) { const z = 0.05 + i * 0.0125; B.box('metal', -0.385, 0.385, tray, tray + 0.0025, z, z + 0.004); }
  for (const [z0, z1] of [[0.042, 0.046], [0.104, 0.108]]) B.box('metal', -0.392, 0.392, tray, tray + 0.0028, z0, z1);
  for (const x of [-0.392, 0.388]) B.box('metal', x, x + 0.004, tray, tray + 0.0028, 0.042, 0.108);
  if (!screen) return;
  // the screen in a wall channel, on a seal along the tray; its top follows screenTop
  for (let k = 0; k < 5; k++) {
    const za = 0.01 + (depth - 0.01) * k / 5, zb = 0.01 + (depth - 0.01) * (k + 1) / 5, ta = screenTop(za), tb = screenTop(zb);
    for (const s of [1, -1]) B.poly('glass', [[0.45, tray + 0.006, za], [0.45, tray + 0.006, zb], [0.45, tb, zb], [0.45, ta, za]], { n: [s, 0, 0] });
  }
  board(B, 'metal', 0.438, 0.462, tray, screenTop(0) - 0.01, 0, 0.028, { r: 0.002, seg: 1 });
  B.box('black', 0.446, 0.454, tray, tray + 0.007, 0.028, depth - 0.002);
}
