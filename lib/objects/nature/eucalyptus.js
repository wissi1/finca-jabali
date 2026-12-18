import * as THREE from 'three';
import { Builder } from '../../core/builder.js';
import { foliageMesh } from '../../core/foliage.js';
import { makeRng } from '../../core/random.js';
import { isFine } from '../../core/builder.js';
import { EUC_SHAPES, eucalyptusForest } from './eucalyptus-fine.js';

export default {
  id: 'eucalyptus',
  name: 'Eucalyptus',
  category: 'Nature',
  description: 'Tall pale trunk that bends as it rises, a few bare branches and loose leaf clumps at their tips. Detailed: a blue gum with peeling bark, limbs and twigs, hanging sickle leaves that move in the wind, and leaves that fall and stay on the ground; six shapes.',
  params: {
    height: { value: 15, min: 8, max: 24, step: 0.5, label: 'Height (m)' },
    lean: { value: 1, min: 0, max: 2.5, step: 0.05, label: 'Lean (m)' },
    branches: { value: 8, min: 3, max: 16, step: 1, label: 'Leaf clumps' },
    crown: { value: 1, min: 0.5, max: 1.8, step: 0.05, label: 'Clump size' },
    dark: { value: false, label: 'Darker leaves' },
    seed: { value: 1, min: 1, max: 999, step: 1, label: 'Seed' },
    shape: { value: 'tall', options: EUC_SHAPES, label: 'Shape (detailed)' },
    falling: { value: 8, min: 0, max: 60, step: 1, label: 'Leaves falling a minute (detailed)' },
  },
  create(p, { mats, detail }) {
    if (isFine(mats, detail)) {
      // the detailed tree has its own heights (see the shapes); the height asked for scales it
      const base = { tall: 21, slender: 13.5, forked: 19, leaning: 17, coppice: 15, old: 24 }[p.shape] || 21;
      return eucalyptusForest(mats, [{ x: 0, z: 0, y: 0, shape: p.shape, seed: p.seed, yaw: 0, s: p.height === 15 ? 1 : p.height / base, dark: p.dark }], { falling: p.falling, keep: 300, litter: 260, swap: Infinity, seed: p.seed });
    }
    const { R } = makeRng(p.seed * 7919);
    const g = new THREE.Group(), B = new Builder(), blobs = [];
    const H = p.height, an0 = R(0, 6.28), bx = Math.cos(an0) * p.lean, bz = Math.sin(an0) * p.lean, r0 = 0.1 + H * 0.012;
    const at = k => [bx * k * k, -0.4 + H * k, bz * k * k];
    const ks = [0, 0.18, 0.4, 0.62, 0.82, 1];
    B.tube('trunkEuc', ks.map(at), ks.map(k => r0 * (1 - 0.8 * k)));
    const leaf = p.dark ? 'leafEuc2' : 'leafEuc';
    for (let i = 0; i < p.branches; i++) {
      const k = R(0.5, 1), b = at(k), an = R(0, 6.28), ln = R(1.0, 3.4) * (1.2 - 0.6 * k) * (H / 15);
      const tip = [b[0] + Math.cos(an) * ln, b[1] + ln * R(0.2, 0.7), b[2] + Math.sin(an) * ln];
      if (i < 4) B.cyl('trunkEuc', b, tip, 0.07, 0.03, 5);
      const s = R(0.95, 1.7) * p.crown;
      blobs.push({ x: tip[0], y: tip[1] + 0.3, z: tip[2], sx: s, sy: s * R(0.7, 0.95), sz: s * R(0.8, 1.1), rot: R(0, 6), key: leaf, tone: R(0.9, 1.1), sway: H * k / 19 });
    }
    const s = R(1.1, 1.6) * p.crown, t = at(1);
    blobs.push({ x: t[0], y: t[1] + 0.6, z: t[2], sx: s, sy: s, sz: s, rot: 0, key: leaf, tone: 1.05, sway: 1 });
    B.build(g, mats);
    const fol = foliageMesh(blobs, mats); g.add(fol);
    g.userData.update = t => fol.userData.sway(t);
    return g;
  },
};
