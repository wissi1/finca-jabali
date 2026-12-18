import * as THREE from 'three';
import { foliageMesh, flowerMesh } from '../../core/foliage.js';
import { makeRng } from '../../core/random.js';

export default {
  id: 'bush',
  name: 'Bush / gorse',
  category: 'Nature',
  description: 'A clump of low leaf blobs. With flowers on it becomes gorse (yellow) or heather (purple).',
  params: {
    clumps: { value: 4, min: 1, max: 10, step: 1, label: 'Clumps' },
    size: { value: 1, min: 0.4, max: 2, step: 0.05, label: 'Size' },
    width: { value: 0.8, min: 0.2, max: 2.5, step: 0.05, label: 'Spread (m)' },
    flowers: { value: 'gorse', options: ['none', 'gorse', 'heather', 'daisy'], label: 'Flowers' },
    seed: { value: 1, min: 1, max: 999, step: 1, label: 'Seed' },
  },
  create(p, { mats }) {
    const { R } = makeRng(p.seed * 15485863);
    const g = new THREE.Group(), blobs = [], dots = [];
    for (let i = 0; i < p.clumps; i++) {
      const s = R(0.5, 1.0) * p.size, bx = R(-p.width, p.width), bz = R(-p.width, p.width), by = s * 0.45;
      blobs.push({ x: bx, y: by, z: bz, sx: s * 1.15, sy: s * 0.8, sz: s * 1.15, rot: R(0, 6), key: 'bush', tone: R(0.85, 1.12), sway: 0.05 });
      if (p.flowers !== 'none') for (let q = 0; q < 16; q++) {
        const a = R(0, 6.28), e = R(0.15, 1.3);
        dots.push({ x: bx + Math.cos(a) * Math.cos(e) * s * 1.15, y: by + Math.sin(e) * s * 0.82, z: bz + Math.sin(a) * Math.cos(e) * s * 1.15, s: R(0.05, 0.085) * Math.sqrt(p.size), key: p.flowers });
      }
    }
    const fol = foliageMesh(blobs, mats); g.add(fol);
    if (dots.length) g.add(flowerMesh(dots, mats));
    g.userData.update = t => fol.userData.sway(t);
    return g;
  },
};
