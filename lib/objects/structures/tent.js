import * as THREE from 'three';
import { Builder } from '../../core/builder.js';

export default {
  id: 'tent',
  name: 'Tent',
  category: 'Structures',
  description: 'The four-sided pyramid tents on the meadow, in their four colours.',
  params: {
    colour: { value: 'tentA', options: ['tentA', 'tentB', 'tentC', 'tentD'], label: 'Colour' },
    size: { value: 1.8, min: 0.8, max: 4, step: 0.05, label: 'Base radius (m)' },
    height: { value: 1.85, min: 1, max: 4, step: 0.05, label: 'Height (m)' },
  },
  create(p, { mats }) {
    const grp = new THREE.Group(), B = new Builder();
    B.geo(p.colour, new THREE.ConeGeometry(p.size, p.height, 4), new THREE.Matrix4().setPosition(0, p.height / 2 - 0.045, 0));
    B.build(grp, mats);
    return grp;
  },
};
