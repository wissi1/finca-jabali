import * as THREE from 'three';
import { Builder } from '../../core/builder.js';
import { hash } from '../../core/random.js';

// The rill that feeds the pond's waterfall: a wooden flume of a floor board and two side boards, cleats and ties every
// third section, on pole trestles wherever the ground falls away below it, ending in a wooden spout.

const hv = (x, z, s) => hash(x * 3.17 + s, z * 1.93 - s);
const box = (B, key, w, h, d, x, y, z, yaw, oz = 0) => B.place({ x, y, z, yaw }, () => B.box(key, -w / 2, w / 2, -h / 2, h / 2, oz - d / 2, oz + d / 2));

/** A point on polyline P at distance s: [x, z, dx, dz]. */
export function along(P, S, s) {
  let i = 1; while (i < P.length - 1 && S[i] < s) i++;
  const a = P[i - 1], b = P[i], l = S[i] - S[i - 1], t = Math.min(1, Math.max(0, (s - S[i - 1]) / l));
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (b[0] - a[0]) / l, (b[1] - a[1]) / l];
}
export const lengths = P => { const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return S; };

/**
 * A flume along polyline `path` ([x, z] points) from distance s0 to s1, its water at top(s) (rim about 0.15 m above),
 * on trestles down to ground(x, z). Returns the water line ([x, y, z] points) and the end { x, z, dx, dz, y } for a waterfall.
 */
export function flume(B, { path, s0 = 0, s1 = null, top, ground = () => -10, spout = true, step = 0.35 }) {
  const S = lengths(path), L = s1 ?? S[S.length - 1], water = [];
  const trestle = (x, z, dx, dz, hr, kk) => {
    const g = ground(x, z), t = hr - 0.24; if (g > hr - 0.34) return; const lx = -dz, lz = dx;
    for (const sd of [-1, 1]) { const o = 0.44 + 0.08 * hv(kk, sd, 42), bx = x + lx * sd * o, bz = z + lz * sd * o; B.cyl('oldwood', [bx, ground(bx, bz) - 0.3, bz], [x + lx * sd * 0.3, t + 0.12, z + lz * sd * 0.3], 0.065, 0.05, 6); }
    B.cyl('oldwood', [x - lx * 0.46, t - 0.03, z - lz * 0.46], [x + lx * 0.46, t - 0.03, z + lz * 0.46], 0.05, 0.05, 6);
    if (hr - g > 1.0) B.cyl('oldwood', [x - lx * 0.4, g + 0.3, z - lz * 0.4], [x + lx * 0.3, t - 0.2, z + lz * 0.3], 0.035, 0.035, 5);
  };
  let prev = null, lastK = 0;
  for (let s = s0; s <= L + 0.001; s += step) {
    const [x, z, dx, dz] = along(path, S, Math.min(s, L)), hr = top(Math.min(s, L)), phi = Math.atan2(-dz, dx), kk = Math.round((s - s0) / step);
    box(B, 'oldwood', 0.37, 0.05, 0.5, x, hr - 0.15, z, phi);
    for (const sd of [-1, 1]) box(B, 'wood', 0.37, 0.3 + 0.03 * hv(kk, sd, 41), 0.045, x, hr - 0.02 + 0.015 * hv(kk, sd, 43), z, phi, sd * 0.255);
    if (kk % 3 === 0) { for (const sd of [-1, 1]) box(B, 'oldwood', 0.07, 0.38, 0.03, x, hr - 0.03, z, phi, sd * 0.292); box(B, 'oldwood', 0.06, 0.05, 0.64, x, hr + 0.16, z, phi); }
    if (kk % 4 === 0) trestle(x, z, dx, dz, hr, kk); lastK = kk;
    if (prev) for (const sd of [-1, 1]) B.cyl('oldwood', [prev[0] - prev[3] * sd * 0.17, prev[2] - 0.22, prev[1] + prev[4] * sd * 0.17], [x - dz * sd * 0.17, hr - 0.22, z + dx * sd * 0.17], 0.04, 0.04, 5);
    prev = [x, z, hr, dz, dx];
    water.push([x, hr - 0.07, z]);
  }
  const [ex, ez, edx, edz] = along(path, S, L), eh = top(L), ephi = Math.atan2(-edz, edx);
  if (lastK % 4) trestle(ex, ez, edx, edz, eh, 99);
  if (spout) { box(B, 'oldwood', 0.42, 0.05, 0.44, ex + edx * 0.13, eh - 0.15, ez + edz * 0.13, ephi); for (const sd of [-1, 1]) box(B, 'wood', 0.42, 0.22, 0.04, ex + edx * 0.13, eh - 0.06, ez + edz * 0.13, ephi, sd * 0.22); }
  return { water, end: { x: ex, z: ez, dx: edx, dz: edz, y: eh } };
}

export default {
  id: 'flume',
  name: 'Flume on trestles',
  category: 'Parts',
  description: 'The wooden rill that carries water from the stream to the pond\'s waterfall: boards, cleats and ties, pole trestles where the ground falls away, a spout at the end.',
  params: {
    length: { value: 6, min: 1, max: 20, step: 0.1, label: 'Length (m)' },
    height: { value: 1.3, min: 0.2, max: 3, step: 0.05, label: 'Height at the start (m)' },
    fall: { value: 0.1, min: 0, max: 1, step: 0.02, label: 'Fall over its length (m)' },
    spout: { value: true, label: 'Spout' },
  },
  lineup: false,
  create(p, { mats }) {
    const g = new THREE.Group(), B = new Builder(), L = p.length;
    flume(B, { path: [[-L / 2, 0], [L / 2, 0]], top: s => p.height - p.fall * s / L, ground: () => 0, spout: p.spout });
    B.build(g, mats); return g;
  },
};
