import * as THREE from 'three';
import { makeBoar, poseBoar } from './boar.js';

// The small jabalí: a striped piglet with a bigger head, built by the same rig as the adult.
// Several trot behind each other the way they follow their mother in the walkthrough.

export default {
  id: 'piglet',
  name: 'Piglet (small jabalí)',
  category: 'Animals',
  description: 'The striped piglets that follow the jabalí around. One or a few, standing, trotting or sitting, and the mother with them if you like.',
  params: {
    count: { value: 3, min: 1, max: 6, step: 1, label: 'Piglets' },
    scale: { value: 0.46, min: 0.25, max: 0.8, step: 0.01, label: 'Scale' },
    action: { value: 'walk', options: ['stand', 'walk', 'run', 'sit'], label: 'Action' },
    mother: { value: false, label: 'With the mother' },
  },
  create(p, { mats }) {
    const g = new THREE.Group(), rigs = [];
    const speed = { stand: 0, walk: 1.4, run: 3.2, sit: 0 }[p.action], sitT = p.action === 'sit' ? 1 : 0;
    if (p.mother) {
      const b = makeBoar(mats); b.root.scale.setScalar(1.15); g.add(b.root);
      rigs.push({ b, scale: 1.15, sitT });
    }
    for (let i = 0; i < p.count; i++) {
      const b = makeBoar(mats, { piglet: true }); b.root.scale.setScalar(p.scale);
      // in the walkthrough each piglet keeps its own place behind the mother: a little to the side, further back each
      const side = (i % 3 - 1) * 0.55, back = (p.mother ? 1.0 : 0) + i * 0.55;
      b.root.position.set(side, 0, back); b.root.rotation.y = (i % 2 ? 1 : -1) * 0.12;
      b.phase = i * 1.7;
      g.add(b.root); rigs.push({ b, scale: p.scale, sitT });
    }
    for (const r of rigs) poseBoar(r.b, 0, 0, { scale: r.scale });
    g.userData.update = (t, dt) => { for (const r of rigs) poseBoar(r.b, t + r.b.phase, Math.min(dt, 0.1), { speed, sitT: r.sitT, scale: r.scale }); };
    return g;
  },
};
