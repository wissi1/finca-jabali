import * as THREE from 'three';
import { Builder } from '../../core/builder.js';
import { vnoise } from '../../core/random.js';

/**
 * Builds a dry-stone wall along a path of [x, z] points (y = 0 ground) into Builder B.
 * Battered sides, a flat top, cap stones, and loose face stones sticking out of both sides.
 */
export function dryStoneWall(B, path, { height = 0.78, base = 0.34, top = 0.22, seed = 0, caps = true, faceStones = true } = {}) {
  const S = [];
  for (let k = 0; k < path.length - 1; k++) {
    const a = path[k], b = path[k + 1], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.4));
    for (let i = 0; i < n; i++) S.push([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]);
  }
  S.push(path[path.length - 1]);
  const P = S.map((p, i) => {
    const q = S[Math.min(i + 1, S.length - 1)], o = S[Math.max(i - 1, 0)], dx = q[0] - o[0], dz = q[1] - o[1], l = Math.hypot(dx, dz) || 1;
    return { x: p[0], z: p[1], nx: -dz / l, nz: dx / l, g: 0, h: height + 0.25 * vnoise(i * 0.05 + seed, 7.3) + 0.06 * vnoise(i * 0.5 + seed, 2.1), a: Math.atan2(dx, dz) };
  });
  const W0 = base, W1 = top;
  for (let i = 0; i < P.length - 1; i++) {
    const p = P[i], q = P[i + 1];
    for (const sd of [-1, 1]) B.poly('stone', [[p.x + p.nx * W0 * sd, p.g - 0.3, p.z + p.nz * W0 * sd], [q.x + q.nx * W0 * sd, q.g - 0.3, q.z + q.nz * W0 * sd], [q.x + q.nx * W1 * sd, q.g + q.h, q.z + q.nz * W1 * sd], [p.x + p.nx * W1 * sd, p.g + p.h, p.z + p.nz * W1 * sd]], { n: [p.nx * sd, 0.3, p.nz * sd] });
    B.poly('stone', [[p.x - p.nx * W1, p.g + p.h, p.z - p.nz * W1], [p.x + p.nx * W1, p.g + p.h, p.z + p.nz * W1], [q.x + q.nx * W1, q.g + q.h, q.z + q.nz * W1], [q.x - q.nx * W1, q.g + q.h, q.z - q.nz * W1]], { n: [0, 1, 0] });
  }
  for (const [p, sd] of [[P[0], -1], [P[P.length - 1], 1]]) {
    const tx = -p.nz * sd, tz = p.nx * sd;
    B.poly('stone', [[p.x - p.nx * W0, p.g - 0.3, p.z - p.nz * W0], [p.x + p.nx * W0, p.g - 0.3, p.z + p.nz * W0], [p.x + p.nx * W1, p.g + p.h, p.z + p.nz * W1], [p.x - p.nx * W1, p.g + p.h, p.z - p.nz * W1]], { n: [-tx, 0, -tz] });
  }
  const m = new THREE.Matrix4(), q4 = new THREE.Quaternion(), eu = new THREE.Euler(), KEYS = ['slab', 'stone', 'slate', 'slab', 'rock'];
  const stoneAt = (key, x, y, z, w, h, l, yaw, tx, tz) => {
    eu.set(tx, yaw, tz, 'YXZ'); const g = new THREE.BoxGeometry(w, h, l);
    B.geo(key, g, m.compose(new THREE.Vector3(x, y, z), q4.setFromEuler(eu), new THREE.Vector3(1, 1, 1))); g.dispose();
  };
  P.forEach((p, i) => {
    const hs = j => vnoise(i * 0.77 + j * 13.1 + seed * 3.1, j * 3.7 + i * 0.31), off = (hs(2) - 0.5) * 0.12;
    if (caps) stoneAt(KEYS[(hs(1) * 4.99) | 0], p.x + p.nx * off, p.g + p.h + 0.035, p.z + p.nz * off, 0.42 + 0.25 * hs(3), 0.07 + 0.06 * hs(4), 0.3 + 0.25 * hs(5), p.a + (hs(6) - 0.5) * 0.5, (hs(7) - 0.5) * 0.2, (hs(8) - 0.5) * 0.25);
    if (faceStones) for (const sd of [-1, 1]) for (let r = 0; r < 3; r++) {
      if (hs(10 + r + sd * 4) < 0.42) continue;
      const t = (r + 0.25 + 0.5 * hs(20 + r)) / 3.2, w = W0 + (W1 - W0) * t;
      stoneAt(KEYS[(hs(30 + r + sd) * 4.99) | 0], p.x + p.nx * (w + 0.01) * sd, p.g - 0.05 + (p.h + 0.05) * t, p.z + p.nz * (w + 0.01) * sd, 0.1, 0.06 + 0.08 * hs(40 + r), 0.22 + 0.3 * hs(50 + r), p.a, 0, 0);
    }
  });
}

export default {
  id: 'dry-stone-wall',
  name: 'Dry-stone wall',
  category: 'Structures',
  description: 'Knee- to hip-high wall of flat slate stones with battered sides and cap stones, as along the south boundary towards the field.',
  params: {
    length: { value: 8, min: 1, max: 30, step: 0.5, label: 'Length (m)' },
    bend: { value: 0.3, min: -1.5, max: 1.5, step: 0.05, label: 'Bend' },
    height: { value: 0.78, min: 0.3, max: 2, step: 0.02, label: 'Height (m)' },
    caps: { value: true, label: 'Cap stones' },
    faceStones: { value: true, label: 'Face stones' },
    seed: { value: 1, min: 1, max: 999, step: 1, label: 'Seed' },
  },
  create(p, { mats }) {
    const g = new THREE.Group(), B = new Builder(), N = Math.max(2, Math.ceil(p.length / 1.5)), path = [];
    for (let i = 0; i <= N; i++) { const u = i / N - 0.5; path.push([u * p.length, -p.bend * p.length * 0.5 * (1 - 4 * u * u) * 0.5]); }
    dryStoneWall(B, path, { height: p.height, seed: p.seed * 17.3, caps: p.caps, faceStones: p.faceStones });
    B.build(g, mats);
    return g;
  },
};
