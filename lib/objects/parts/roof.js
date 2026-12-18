import * as THREE from 'three';
import { Builder } from '../../core/builder.js';
import { gableZ, hipZ } from '../../core/roofs.js';

// The roofs of the finca's buildings as one part: a gable roof (house wings, granary, outbuilding) or a hip roof (the front block),
// over walls of the given size so you can see how it sits.

export default {
  id: 'roof',
  name: 'Roof',
  category: 'Parts',
  description: 'The finca\'s roofs: gable or hip, tiles or fibre-cement, with overhang, ridge cap and plastered gables, optionally on walls.',
  params: {
    type: { value: 'gable', options: ['gable', 'hip'], label: 'Type' },
    width: { value: 6, min: 2, max: 14, step: 0.1, label: 'Width (m)' },
    depth: { value: 9, min: 2, max: 20, step: 0.1, label: 'Depth (m)' },
    eave: { value: 2.8, min: 1.8, max: 8, step: 0.05, label: 'Eave height (m)' },
    pitch: { value: 1.6, min: 0.3, max: 5, step: 0.05, label: 'Ridge above the eaves (m)' },
    overhang: { value: 0.35, min: 0, max: 1, step: 0.05, label: 'Overhang (m)' },
    cover: { value: 'roof', options: ['roof', 'fibre', 'slate'], label: 'Covering' },
    walls: { value: true, label: 'Walls under it' },
  },
  lineup: false,
  create(p, { mats }) {
    const g = new THREE.Group(), B = new Builder(), x0 = -p.width / 2, x1 = p.width / 2, z0 = -p.depth / 2, z1 = p.depth / 2, ridge = p.eave + p.pitch;
    if (p.type === 'gable') gableZ(B, x0, x1, z0, z1, p.eave, ridge, p.overhang, { key: p.cover, wall: p.walls ? 'plaster' : null });
    else hipZ(B, x0, x1, z0, z1, p.eave, ridge, p.overhang, { key: p.cover });
    if (p.walls) B.box('plaster', x0, x1, 0, p.eave, z0, z1);
    B.build(g, mats);
    return g;
  },
};
