import * as THREE from 'three';
import { Builder } from '../../core/builder.js';

/**
 * Spiral stair round a pole at the origin, from y = 0 up `height`: wedge treads, a baluster on each, a handrail.
 * turn: how many full turns; start: angle of the first tread (radians, 0 = +x, π/2 = +z). As the vault stair: 2.62 m, 0.8 m, 15 treads.
 */
export function spiralStair(B, { height = 2.62, radius = 0.8, treads = 15, turn = 1, start = Math.PI / 2, rail = true } = {}) {
  const rise = height / (treads + 1), half = 1.25 * Math.PI * turn / treads, sweep = 2 * Math.PI * turn;
  B.cyl('metal', [0, 0, 0], [0, height + 0.95, 0], 0.06, 0.06, 10, false);
  for (let i = 0; i < treads; i++) {
    const h = rise * (i + 1), am = start + sweep * (i + 0.5) / treads, a0 = am - half, a1 = am + half, pts = [[0.07 * Math.cos(am), h, 0.07 * Math.sin(am)]];
    for (let k = 0; k < 7; k++) { const a = a0 + (a1 - a0) * k / 6; pts.push([radius * Math.cos(a), h, radius * Math.sin(a)]); }
    B.slab('wood', pts, 0.045);
    if (rail) { const bx = (radius - 0.04) * Math.cos(a0 + 0.08), bz = (radius - 0.04) * Math.sin(a0 + 0.08); B.cyl('metal', [bx, h, bz], [bx, h + 0.92, bz], 0.012, 0.012, 4); }
  }
  if (!rail) return;
  let prev = null;
  for (let i = 0; i <= 48; i++) {
    const t = i / 48, a = start + sweep * t - half, p = [(radius - 0.04) * Math.cos(a), rise * (0.5 + t * treads) + 0.92, (radius - 0.04) * Math.sin(a)];
    if (prev) B.cyl('oldwood', prev, p, 0.025, 0.025, 6); prev = p;
  }
}

export default {
  id: 'spiral-stair',
  name: 'Spiral stair',
  category: 'Parts',
  description: 'The spiral stair from the cool room up into the relax room: a steel pole, oak treads, balusters and a handrail.',
  params: {
    height: { value: 2.62, min: 1, max: 6, step: 0.02, label: 'Height (m)' },
    radius: { value: 0.8, min: 0.5, max: 1.5, step: 0.05, label: 'Radius (m)' },
    treads: { value: 15, min: 6, max: 30, step: 1, label: 'Treads' },
    turn: { value: 1, min: 0.5, max: 2, step: 0.25, label: 'Turns' },
    rail: { value: true, label: 'Handrail' },
  },
  lineup: false,
  create(p, { mats }) { const g = new THREE.Group(), B = new Builder(); spiralStair(B, p); B.build(g, mats); return g; },
};
