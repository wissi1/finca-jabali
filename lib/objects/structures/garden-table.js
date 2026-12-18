import * as THREE from 'three';
import { Builder } from '../../core/builder.js';

/** A rough timber chair at (cx, cz); dir ±1 says which side the backrest is on. */
export function chair(B, cx, cz, dir, g = 0) {
  B.box('oldwood', cx - 0.21, cx + 0.21, g + 0.43, g + 0.47, cz - 0.21, cz + 0.21);
  for (const sx of [-0.18, 0.18]) for (const sz of [-0.18, 0.18]) B.box('oldwood', cx + sx - 0.02, cx + sx + 0.02, g, g + (sx * dir > 0 ? 0.92 : 0.43), cz + sz - 0.02, cz + sz + 0.02);
  B.box('oldwood', cx + dir * 0.18 - 0.02, cx + dir * 0.18 + 0.02, g + 0.68, g + 0.9, cz - 0.18, cz + 0.18);
}

export default {
  id: 'garden-table',
  name: 'Garden table & chairs',
  category: 'Structures',
  description: 'Long wooden table with rough chairs down both sides, bottles and plates — the table beside the house.',
  params: {
    length: { value: 1.9, min: 0.8, max: 4, step: 0.1, label: 'Table length (m)' },
    chairs: { value: 2, min: 0, max: 4, step: 1, label: 'Chairs per side' },
    laid: { value: true, label: 'Bottles & plates' },
  },
  create(p, { mats }) {
    const grp = new THREE.Group(), B = new Builder(), hl = p.length / 2;
    B.box('wood', -0.42, 0.42, 0.72, 0.77, -hl, hl);
    for (const sx of [-0.36, 0.36]) for (const sz of [-(hl - 0.09), hl - 0.09]) B.box('wood', sx - 0.035, sx + 0.035, 0, 0.72, sz - 0.035, sz + 0.035);
    for (let i = 0; i < p.chairs; i++) {
      const z = p.chairs === 1 ? 0 : -hl + 0.45 + (p.length - 0.9) * i / (p.chairs - 1);
      chair(B, -0.78, z, -1); chair(B, 0.78, z + 0.05, 1);
    }
    if (p.laid) {
      B.cyl('bottle', [0.1, 0.77, -0.2], [0.1, 1.02, -0.2], 0.04, 0.018, 8, false);
      B.cyl('bottle', [-0.12, 0.77, 0.35], [-0.12, 0.98, 0.35], 0.035, 0.016, 8, false);
      const n = Math.max(2, Math.round(p.length * 2.5));
      for (let i = 0; i < n; i++) { const z = -hl + 0.3 + (p.length - 0.6) * i / (n - 1), x = i % 2 ? 0.2 : -0.2; B.cyl('frame', [x, 0.77, z], [x, 0.785, z], 0.11, 0.12, 12, false); }
    }
    B.build(grp, mats);
    return grp;
  },
};
