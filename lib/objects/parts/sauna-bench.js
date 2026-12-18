import * as THREE from 'three';
import { Builder } from '../../core/builder.js';

/**
 * Sauna benches in two tiers against a wall: slatted seats on boarded fronts. The wall is at z = 0, the room towards −z,
 * the benches run from x = 0 to x = length. Upper tier 1.05 m high and 0.8 m deep, lower 0.55 m and 0.6 m, as in the vault sauna.
 */
export function saunaBenches(B, { length = 4.25, upper = 1.05, lower = 0.55, depthUpper = 0.8, depthLower = 0.6, tiers = 2 } = {}) {
  const T = [[-depthUpper, 0, upper]]; if (tiers > 1) T.push([-depthUpper - depthLower, -depthUpper, lower]);
  for (const [z0, z1, t] of T) {
    for (let z = z0; z < z1 - 0.02; z += 0.1) B.box('wood', 0, length, t - 0.035, t, z, Math.min(z + 0.085, z1));
    B.box('oldwood', 0, length, 0, t - 0.035, z0, z0 + 0.025);
  }
}

export default {
  id: 'sauna-bench',
  name: 'Sauna benches',
  category: 'Parts',
  description: 'Two tiers of slatted benches against the sauna wall.',
  params: {
    length: { value: 4.25, min: 0.8, max: 6, step: 0.05, label: 'Length (m)' },
    tiers: { value: 2, min: 1, max: 2, step: 1, label: 'Tiers' },
    upper: { value: 1.05, min: 0.6, max: 1.4, step: 0.05, label: 'Upper tier height (m)' },
  },
  lineup: false,
  create(p, { mats }) { const g = new THREE.Group(), B = new Builder(); B.place({ x: -p.length / 2, z: 0.7 }, () => saunaBenches(B, p)); B.build(g, mats); return g; },
};
