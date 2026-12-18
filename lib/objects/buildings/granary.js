import * as THREE from 'three';
import { Builder } from '../../core/builder.js';

export default {
  id: 'granary',
  name: 'Granary (hórreo)',
  category: 'Buildings',
  description: 'The raised granary beside the yard: a stone plinth, a wide slab against rats, a slatted timber chamber on corner posts and a slate gable roof.',
  params: {
    width: { value: 1.6, min: 1, max: 3, step: 0.05, label: 'Width (m)' },
    length: { value: 3.4, min: 1.5, max: 8, step: 0.1, label: 'Length (m)' },
    plinth: { value: 1.7, min: 0.6, max: 3, step: 0.05, label: 'Plinth height (m)' },
    chamber: { value: 1.55, min: 0.8, max: 2.5, step: 0.05, label: 'Chamber height (m)' },
    slat: { value: 0.105, min: 0.08, max: 0.25, step: 0.005, label: 'Slat spacing (m)' },
    mast: { value: true, label: 'Aerial mast beside it' },
  },
  create(p, { mats }) {
    const g = new THREE.Group(), B = new Builder();
    const HW = p.width / 2, HL = p.length / 2, y0 = -0.4, yb = p.plinth, x0 = -HW, x1 = HW, z0 = -HL, z1 = HL;
    B.box('stone', x0, x1, y0, yb, z0, z1); B.box('slab', x0 - 0.22, x1 + 0.22, yb, yb + 0.12, z0 - 0.22, z1 + 0.22);
    const c0 = yb + 0.12, c1 = c0 + p.chamber;
    for (const sx of [x0, x1]) for (const sz of [z0, z1]) B.box('oldwood', sx - 0.08, sx + 0.08, c0, c1, sz - 0.08, sz + 0.08);
    B.box('oldwood', x0, x1, c0, c0 + 0.1, z0, z1); B.box('oldwood', x0, x1, c1 - 0.12, c1, z0, z1); B.box('dark', x0 + 0.07, x1 - 0.07, c0 + 0.1, c1 - 0.12, z0 + 0.07, z1 - 0.07);
    const sw = p.slat * 0.65;
    for (let z = z0 + 0.1; z < z1 - 0.1; z += p.slat) for (const sx of [x0, x1]) B.box('oldwood', sx - 0.025, sx + 0.025, c0 + 0.1, c1 - 0.12, z, z + sw);
    for (let x = x0 + 0.1; x < x1 - 0.1; x += p.slat) for (const sz of [z0, z1]) B.box('oldwood', x, x + sw, c0 + 0.1, c1 - 0.12, sz - 0.025, sz + 0.025);
    const E = c1 - 0.14, Rr = c1 + 0.66 * p.width / 1.6;
    B.slab('slate', [[x0 - 0.36, E, z0 - 0.32], [x0 - 0.36, E, z1 + 0.32], [0, Rr, z1 + 0.32], [0, Rr, z0 - 0.32]], 0.07);
    B.slab('slate', [[x1 + 0.36, E, z0 - 0.32], [x1 + 0.36, E, z1 + 0.32], [0, Rr, z1 + 0.32], [0, Rr, z0 - 0.32]], 0.07);
    for (const z of [z0, z1]) B.poly('oldwood', [[x0, c1, z], [x1, c1, z], [0, Rr - 0.05, z]], { n: [0, 0, z === z0 ? -1 : 1] });
    B.cyl('slab', [0, Rr + 0.02, z0 - 0.34], [0, Rr + 0.02, z1 + 0.34], 0.07, 0.07, 6, false);
    if (p.mast) { const ax = -1.35, az = -2.1 * HL / 1.7; B.cyl('metal', [ax, -0.2, az], [ax, 6.4, az], 0.035, 0.03, 6);
      B.cyl('metal', [ax - 0.75, 6.1, az], [ax + 0.75, 6.1, az], 0.015, 0.015, 5);
      for (let i = -3; i <= 3; i++) B.cyl('metal', [ax + i * 0.22, 6.1, az - 0.28 + Math.abs(i) * 0.03], [ax + i * 0.22, 6.1, az + 0.28 - Math.abs(i) * 0.03], 0.012, 0.012, 4); }
    B.build(g, mats);
    return g;
  },
};
