import * as THREE from 'three';
import { Builder } from '../../core/builder.js';

export default {
  id: 'washing-line',
  name: 'Washing line with wetsuits',
  category: 'Structures',
  description: 'Two timber T-posts with a line between them and wetsuits hanging off it.',
  params: {
    length: { value: 6, min: 2, max: 12, step: 0.25, label: 'Length (m)' },
    height: { value: 2.1, min: 1.5, max: 3, step: 0.05, label: 'Height (m)' },
    suits: { value: 3, min: 0, max: 8, step: 1, label: 'Wetsuits' },
  },
  create(p, { mats }) {
    const grp = new THREE.Group(), B = new Builder(), hl = p.length / 2, top = p.height;
    for (const x of [-hl, hl]) {
      B.cyl('oldwood', [x, -0.2, 0], [x, top + 0.05, 0], 0.045, 0.04, 6);
      B.cyl('oldwood', [x, top, -0.35], [x, top, 0.35], 0.03, 0.03, 5);
    }
    B.cyl('dark', [-hl, top + 0.02, 0], [hl, top + 0.02, 0], 0.008, 0.008, 4);
    // wetsuits: torso, arms out, legs down, hung on the line by the shoulders
    const keys = ['suitA', 'suitB', 'suitC'];
    for (let i = 0; i < p.suits; i++) {
      const x = -hl + p.length * (i + 1) / (p.suits + 1), k = keys[i % 3], y = top - 0.02, sag = 0.06 * Math.sin(Math.PI * (i + 1) / (p.suits + 1));
      const yt = y - sag;
      B.box(k, x - 0.19, x + 0.19, yt - 0.62, yt, -0.035, 0.035);
      for (const s of [-1, 1]) {
        B.box(k, x + s * 0.19 - (s > 0 ? 0 : 0.42), x + s * 0.19 + (s > 0 ? 0.42 : 0), yt - 0.12, yt - 0.02, -0.03, 0.03);
        B.box(k, x + s * 0.1 - 0.075, x + s * 0.1 + 0.075, yt - 1.42, yt - 0.62, -0.03, 0.03);
      }
    }
    B.build(grp, mats);
    return grp;
  },
};
