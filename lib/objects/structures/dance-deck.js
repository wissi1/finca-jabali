import * as THREE from 'three';
import { Builder } from '../../core/builder.js';

export default {
  id: 'dance-deck',
  name: 'Dance deck with sail',
  category: 'Structures',
  description: 'Raised board deck on posts with a twisted shade sail on four poles of different heights, and a picnic bench.',
  params: {
    width: { value: 6, min: 3, max: 10, step: 0.25, label: 'Width (m)' },
    depth: { value: 4, min: 2, max: 8, step: 0.25, label: 'Depth (m)' },
    lift: { value: 0.12, min: 0, max: 1, step: 0.02, label: 'Lift (m)' },
    sail: { value: true, label: 'Sail' },
    bench: { value: true, label: 'Picnic bench' },
  },
  create(p, { mats }) {
    const grp = new THREE.Group(), B = new Builder();
    const dx0 = -p.width / 2, dx1 = p.width / 2, dz0 = -p.depth / 2, dz1 = p.depth / 2, dg = p.lift;
    for (let x = dx0; x < dx1 - 0.01; x += 0.25) B.box('wood', x + 0.008, Math.min(x + 0.242, dx1), dg - 0.06, dg, dz0, dz1);
    B.box('oldwood', dx0 + 0.05, dx1 - 0.05, dg - 0.22, dg - 0.06, dz0 + 0.05, dz0 + 0.17);
    B.box('oldwood', dx0 + 0.05, dx1 - 0.05, dg - 0.22, dg - 0.06, dz1 - 0.17, dz1 - 0.05);
    const posts = [[dx0 + 0.15, dz0 + 0.15], [dx1 - 0.15, dz0 + 0.15], [dx1 - 0.15, dz1 - 0.15], [dx0 + 0.15, dz1 - 0.15]], ph = [2.6, 2.3, 2.6, 2.2];
    if (p.sail) posts.forEach((q, i) => B.cyl('oldwood', [q[0], -0.3, q[1]], [q[0], dg + ph[i], q[1]], 0.06, 0.05, 6));
    else posts.forEach(q => B.cyl('oldwood', [q[0], -0.3, q[1]], [q[0], dg - 0.06, q[1]], 0.06, 0.06, 6));
    for (const [x, z] of [[dx0 + 0.15, dz0 + 1], [dx1 - 0.15, dz0 + 1], [dx0 + 0.15, dz1 - 1], [dx1 - 0.15, dz1 - 1], [0, dz0 + 0.3], [0, dz1 - 0.3]]) B.cyl('oldwood', [x, -0.3, z], [x, dg - 0.06, z], 0.06, 0.06, 6);
    if (p.sail) { const c = posts.map((q, i) => [q[0], dg + ph[i], q[1]]); B.poly('canvas', [c[0], c[1], c[2]], { n: [0, 1, 0] }); B.poly('canvas', [c[0], c[2], c[3]], { n: [0, 1, 0] }); }
    if (p.bench) {
      const bx = dx0 + Math.min(2.2, p.width * 0.2), bz = dz0 + Math.min(0.95, p.depth * 0.15);
      B.box('wood', bx, bx + 1.8, dg + 0.7, dg + 0.76, bz + 0.55, bz + 1.35);
      for (const z of [bz, bz + 1.6]) B.box('wood', bx, bx + 1.8, dg + 0.38, dg + 0.44, z, z + 0.3);
      for (const x of [bx + 0.1, bx + 1.64]) {
        B.box('oldwood', x, x + 0.06, dg, dg + 0.7, bz + 0.6, bz + 1.3);
        for (const z of [bz + 0.03, bz + 1.63]) B.box('oldwood', x, x + 0.06, dg, dg + 0.38, z, z + 0.24);
      }
    }
    B.build(grp, mats);
    return grp;
  },
};
