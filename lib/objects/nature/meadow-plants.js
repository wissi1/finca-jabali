import * as THREE from 'three';
import { makeRng } from '../../core/random.js';
import { PLANT_KINDS, PLANT_SIZE } from './plant-shapes.js';
import { plantMaterial, plantInstances } from '../terrain/meadow.js';

export default {
  id: 'meadow-plants',
  name: 'Meadow & pond plants',
  category: 'Nature',
  description: 'The plants of the detailed meadow and pond: buttercup, daisy, umbel, knapweed, dock, fern, reed, cattail, water lily, shrub and sapling. One of each in a row, or a patch of one kind. They sway in the wind.',
  params: {
    kind: { value: 'samples', options: ['samples', ...PLANT_KINDS], label: 'Kind (samples: one of each)' },
    count: { value: 12, min: 1, max: 80, step: 1, label: 'Count (a patch of one kind)' },
    size: { value: 1, min: 0.5, max: 2, step: 0.05, label: 'Size' },
    seed: { value: 1, min: 1, max: 999, step: 1, label: 'Seed' },
  },
  lineup: false,
  create(p, { mats }) {
    const g = new THREE.Group(), { rnd, R } = makeRng(p.seed * 613), uTime = { value: 0 }, mat = plantMaterial(mats, uTime);
    const woody = k => k === 'shrub' || k === 'sapling', grow = (kind, places) => g.add(plantInstances(mats, kind, places, { uTime, mat, cast: woody(kind) }));
    if (p.kind === 'samples') {
      const total = PLANT_KINDS.reduce((a, k) => a + PLANT_SIZE[k], 0) * p.size; let x = -total / 2;
      for (const k of PLANT_KINDS) { const w = PLANT_SIZE[k] * p.size; grow(k, [{ x: x + w / 2, y: 0, z: 0, s: p.size, yaw: rnd() * 6.283 }]); x += w; }
    } else {
      const sp = PLANT_SIZE[p.kind] * p.size * 0.55, places = [];
      for (let i = 0; i < p.count; i++) { const a = rnd() * 6.283, d = Math.sqrt(rnd()) * sp * Math.sqrt(p.count); places.push({ x: Math.cos(a) * d, y: 0, z: Math.sin(a) * d, s: p.size * R(0.8, 1.25), yaw: rnd() * 6.283, tone: R(0.85, 1.15) }); }
      grow(p.kind, places);
    }
    g.userData.update = t => { uTime.value = t; };
    return g;
  },
};
