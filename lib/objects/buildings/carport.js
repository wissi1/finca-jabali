import * as THREE from 'three';
import { Builder } from '../../core/builder.js';
import { vnoise } from '../../core/random.js';

export default {
  id: 'carport',
  name: 'Timber carport',
  category: 'Buildings',
  description: 'The carport at the forest edge west of the house: posts with knee braces, tie beams, rafters and a tarp over it that hangs down on the weather side.',
  params: {
    width: { value: 5, min: 2.5, max: 8, step: 0.1, label: 'Width (m)' },
    length: { value: 10, min: 3, max: 16, step: 0.25, label: 'Length (m)' },
    frames: { value: 5, min: 2, max: 9, step: 1, label: 'Frames' },
    low: { value: 2.2, min: 1.6, max: 3.5, step: 0.05, label: 'Low side height (m)' },
    high: { value: 2.65, min: 1.6, max: 4, step: 0.05, label: 'High side height (m)' },
    tarp: { value: true, label: 'Tarp' },
  },
  create(p, { mats }) {
    const grp = new THREE.Group(), B = new Builder();
    const x0 = -p.width / 2, x1 = p.width / 2, z0 = -p.length / 2, z1 = p.length / 2, yW = p.low, yE = p.high, yr = x => yW + (yE - yW) * (x - x0) / (x1 - x0), NF = p.frames;
    for (let i = 0; i < NF; i++) {
      const z = z0 + 0.15 + (z1 - z0 - 0.3) * i / (NF - 1);
      for (const x of [x0 + 0.15, x1 - 0.15]) {
        B.box('oldwood', x - 0.07, x + 0.07, -0.3, yr(x) - 0.28, z - 0.07, z + 0.07);
        const dx = x < 0 ? 1 : -1; B.cyl('oldwood', [x, yr(x) - 1.0, z], [x + dx * 0.7, yr(x + dx * 0.7) - 0.26, z], 0.04, 0.04, 5);
      }
      B.cyl('oldwood', [x0 + 0.1, yr(x0 + 0.1) - 0.2, z], [x1 - 0.1, yr(x1 - 0.1) - 0.2, z], 0.075, 0.075, 6);
    }
    for (const x of [x0 + 0.15, x1 - 0.15]) B.box('oldwood', x - 0.08, x + 0.08, yr(x) - 0.3, yr(x) - 0.1, z0, z1);
    for (let z = z0 + 0.04; z < z1 - 0.05; z += 0.62) B.slab('wood', [[x0 - 0.25, yr(x0 - 0.25), z], [x1 + 0.3, yr(x1 + 0.3), z], [x1 + 0.3, yr(x1 + 0.3), z + 0.08], [x0 - 0.25, yr(x0 - 0.25), z + 0.08]], 0.1);
    if (p.tarp) {
      const xa = x0 - 0.32, xb = x1 + 0.36, tY = (x, z) => yr(x) + 0.05 + 0.03 * Math.sin(z * 2.3), n = Math.max(4, Math.round(p.length)), fl = (z, k) => k + 0.5 * vnoise(z * 1.3, k * 7 + 2);
      const ZS = Array.from({ length: n + 1 }, (_, i) => z0 - 0.3 + (z1 - z0 + 0.6) * i / n);
      for (let i = 0; i < n; i++) {
        const a = ZS[i], b = ZS[i + 1];
        B.poly('canvas', [[xa, tY(xa, a), a], [xb, tY(xb, a), a], [xb, tY(xb, b), b], [xa, tY(xa, b), b]], { n: [0, 1, 0] });
        B.poly('canvas', [[xa, tY(xa, a), a], [xa, tY(xa, b), b], [xa - 0.14, tY(xa, b) - fl(b, 0.9), b], [xa - 0.14, tY(xa, a) - fl(a, 0.9), a]], { n: [-1, 0, 0] });
        B.poly('canvas', [[xb, tY(xb, a), a], [xb, tY(xb, b), b], [xb + 0.06, tY(xb, b) - fl(b, 0.12) * 0.5, b], [xb + 0.06, tY(xb, a) - fl(a, 0.12) * 0.5, a]], { n: [1, 0, 0] });
      }
    }
    B.build(grp, mats);
    return grp;
  },
};
