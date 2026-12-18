import * as THREE from 'three';
import { Builder } from '../../core/builder.js';
import { foliageMesh } from '../../core/foliage.js';
import { makeRng } from '../../core/random.js';

export default {
  id: 'pine',
  name: 'Pine',
  category: 'Nature',
  description: 'Dark trunk with a slight kink and flat, spiralling tiers of needles towards the top.',
  params: {
    height: { value: 8, min: 4, max: 16, step: 0.25, label: 'Height (m)' },
    tiers: { value: 6, min: 2, max: 12, step: 1, label: 'Tiers' },
    spread: { value: 3.2, min: 1, max: 6, step: 0.1, label: 'Spread' },
    seed: { value: 1, min: 1, max: 999, step: 1, label: 'Seed' },
  },
  create(p, { mats }) {
    const { R } = makeRng(p.seed * 104729);
    const g = new THREE.Group(), B = new Builder(), blobs = [], H = p.height, r0 = 0.2 * H / 8;
    B.tube('trunkPine', [[0, -0.3, 0], [0.15, H * 0.5, 0], [0.3, H * 0.86, 0.1]], [r0, r0 * 0.7, r0 * 0.35]);
    const n = p.tiers, kStep = 0.51 / n;
    for (let i = 0; i < n; i++) {
      const k = 0.55 + i * kStep, an = i * 2.4, rad = (1.05 - k) * p.spread, s = R(1.2, 1.7) * (1.25 - k * 0.5) * H / 8;
      blobs.push({ x: 0.3 * k + Math.cos(an) * rad, y: H * k, z: Math.sin(an) * rad, sx: s * 1.25, sy: s * 0.62, sz: s * 1.25, rot: R(0, 6), key: 'leafPine', tone: R(0.9, 1.1), sway: k * 0.5 });
    }
    const st = H / 8;
    blobs.push({ x: 0.3, y: H * 0.98, z: 0.1, sx: 1.5 * st, sy: 1.1 * st, sz: 1.5 * st, rot: 0, key: 'leafPine', tone: 1.08, sway: 0.5 });
    B.build(g, mats);
    const fol = foliageMesh(blobs, mats); g.add(fol);
    g.userData.update = t => fol.userData.sway(t);
    return g;
  },
};
