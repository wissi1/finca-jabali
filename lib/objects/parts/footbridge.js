import * as THREE from 'three';
import { Builder } from '../../core/builder.js';

/**
 * The pond's wooden footbridge along +x from 0 to `length`, `width` wide, centred on z = 0: planks on two beams over a gentle
 * arch rising `rise` from `y0` at the ends, posts with a handrail and a middle rail, piers at the x positions in `piers`
 * standing on ground(x, z). As in the walkthrough: 8.35 m long, 1 m wide, rising 0.32 m.
 */
export function footbridge(B, { length = 8.35, width = 1.0, rise = 0.32, y0 = 0, piers = [3.75, 5.95], ground = () => y0 - 0.6, planks = 42, posts = 10 } = {}) {
  const Y = x => y0 + rise * Math.sin(Math.PI * Math.min(1, Math.max(0, x / length))), hw = width / 2, bz = hw - 0.1;
  for (let i = 0; i < planks; i++) { const a = length * i / planks, b = length * (i + 1) / planks, y = Y((a + b) / 2); B.box('wood', a + 0.01, b - 0.01, y - 0.06, y, -hw, hw); }
  for (const z of [-bz, bz]) for (let i = 0; i < planks; i += 2) { const a = length * i / planks, b = length * Math.min(planks, i + 2) / planks; B.cyl('oldwood', [a, Y(a) - 0.12, z], [b, Y(b) - 0.12, z], 0.07, 0.07, 6); }
  const xs = []; for (let i = 0; i < posts; i++) xs.push(0.1 + (length - 0.2) * i / (posts - 1));
  for (const z of [-hw + 0.03, hw - 0.03]) {
    xs.forEach(x => B.cyl('oldwood', [x, Y(x) - 0.06, z], [x, Y(x) + 0.95, z], 0.045, 0.04, 6));
    for (let i = 0; i < xs.length - 1; i++) { const a = xs[i], b = xs[i + 1]; B.cyl('oldwood', [a, Y(a) + 0.95, z], [b, Y(b) + 0.95, z], 0.035, 0.035, 6); B.cyl('oldwood', [a, Y(a) + 0.5, z], [b, Y(b) + 0.5, z], 0.02, 0.02, 5); }
  }
  for (const x of piers) for (const z of [-bz, bz]) B.cyl('oldwood', [x, ground(x, z) - 0.2, z], [x, Y(x) - 0.12, z], 0.08, 0.08, 7);
  return Y;
}

export default {
  id: 'footbridge',
  name: 'Footbridge',
  category: 'Parts',
  description: 'The wooden footbridge across the pond: planks on two beams over a gentle arch, posts, handrail, two piers.',
  params: {
    length: { value: 8.35, min: 2, max: 16, step: 0.05, label: 'Length (m)' },
    width: { value: 1.0, min: 0.6, max: 2.5, step: 0.05, label: 'Width (m)' },
    rise: { value: 0.32, min: 0, max: 1.5, step: 0.02, label: 'Arch rise (m)' },
    height: { value: 0.5, min: 0.1, max: 3, step: 0.05, label: 'Height over the ground (m)' },
  },
  lineup: false,
  create(p, { mats }) {
    const g = new THREE.Group(), B = new Builder();
    B.place({ x: -p.length / 2 }, () => footbridge(B, { ...p, y0: p.height, piers: [p.length * 0.45, p.length * 0.71], ground: () => 0.2 }));
    B.build(g, mats); return g;
  },
};
