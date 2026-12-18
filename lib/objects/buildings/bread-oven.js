import * as THREE from 'three';
import { Builder } from '../../core/builder.js';
import { foliageMesh } from '../../core/foliage.js';

/**
 * The bread oven: a round rubble-stone body standing against a wall (the wall runs along x at z = z0, the body
 * bulges towards +z), under a roof whose top surface is at roofY(z); a stone chimney with a brick top, ivy over it.
 * Draws into Builder B and pushes ivy blobs into `blobs`. Used by the house and by the stand-alone oven.
 */
export function breadOven(B, blobs, { cx, z0, r = 1.2, roofY, chimney = true, ivy = true }) {
  const cz = z0 + 0.21 * r / 1.2, k = r / 1.2;
  const a0 = Math.asin((z0 - cz) / r), N = 18, fp = [];
  for (let i = 0; i <= N; i++) { const a = a0 + (Math.PI - 2 * a0) * i / N; fp.push([cx + r * Math.cos(a), cz + r * Math.sin(a)]); }
  for (let i = 0; i < N; i++) {
    const a = fp[i], b = fp[i + 1];
    B.poly('stone', [[a[0], -0.3, a[1]], [b[0], -0.3, b[1]], [b[0], roofY(b[1]) - 0.1, b[1]], [a[0], roofY(a[1]) - 0.1, a[1]]], { n: [b[1] - a[1], 0, a[0] - b[0]] });
  }
  const hx = cx - 0.325 * k, hz = cz + 0.45 * k, ct = roofY(hz) + 0.95;
  if (chimney) {
    B.box('stone', hx - 0.27, hx + 0.27, 0.6, ct - 0.2, hz - 0.27, hz + 0.27);
    B.box('roofcap', hx - 0.29, hx + 0.29, ct - 0.2, ct, hz - 0.29, hz + 0.29);
    B.box('dark', hx - 0.12, hx + 0.12, ct - 0.1, ct + 0.005, hz - 0.12, hz + 0.12);
  }
  if (!ivy) return;
  // ivy: mats on the roof, round the chimney, hanging over the round wall
  const mats = [[-0.775, 0.65, 0.5, 0], [0.125, 0.95, 0.42, 0], [0.675, 0.45, 0.4, 0], [-1.175, 1.0, 0.4, 0]].map(([dx, dz, s]) => [cx + dx * k, cz + dz * k, s, 0]);
  if (chimney) mats.push([hx, hz, 0.42, 1]);
  mats.forEach(([x, z, s, ch], i) => blobs.push({ x, y: roofY(z) + 0.05 + (ch ? 0.55 : 0), z, sx: s, sy: s * (ch ? 0.8 : 0.28), sz: s * 0.75, rot: i * 1.7, key: 'bush', tone: 0.82 + 0.03 * i, sway: 0.02 }));
  for (let i = 0; i < 5; i++) {
    const a = 0.3 + i * 0.42, x = cx + (r + 0.1) * Math.cos(a), z = cz + (r + 0.1) * Math.sin(a);
    blobs.push({ x, y: roofY(z) - 0.3 - 0.2 * (i % 2), z, sx: 0.2, sy: 0.34, sz: 0.2, rot: i * 2.3, key: 'bush', tone: 0.85, sway: 0.03 });
  }
}

export default {
  id: 'bread-oven',
  name: 'Bread oven',
  category: 'Buildings',
  description: 'The round rubble-stone oven on the storage\'s south wall: its own lean-to of fibre cement, a stone chimney with a brick top, and ivy.',
  params: {
    radius: { value: 1.2, min: 0.6, max: 2.2, step: 0.05, label: 'Radius (m)' },
    roofHeight: { value: 2.09, min: 1.4, max: 3.5, step: 0.01, label: 'Roof at the wall (m)' },
    pitch: { value: 0.3, min: 0, max: 0.8, step: 0.01, label: 'Roof fall (m per m)' },
    chimney: { value: true, label: 'Chimney' },
    ivy: { value: true, label: 'Ivy' },
    wall: { value: true, label: 'Back wall' },
  },
  create(p, { mats }) {
    const g = new THREE.Group(), inner = new THREE.Group(), B = new Builder(), blobs = [];
    const r = p.radius, cz = 0.21 * r / 1.2, roofY = z => p.roofHeight - p.pitch * z, RT = 0.09;
    breadOven(B, blobs, { cx: 0, z0: 0, r, roofY, chimney: p.chimney, ivy: p.ivy });
    // lean-to: a fibre-cement slab from the wall over the oven, as on the storage roof
    const xw = r + 0.43, ze = cz + r + 0.35, top = roofY;
    B.slab('fibre', [[-xw, top(-0.25), -0.25], [xw, top(-0.25), -0.25], [xw, top(ze), ze], [-xw, top(ze), ze]], RT);
    if (p.wall) {
      const wx = xw + 0.25;
      B.box('plaster', -wx, wx, -0.3, roofY(-0.3) + 0.15, -0.3, 0);
    }
    B.build(inner, mats);
    if (blobs.length) { const fol = foliageMesh(blobs, mats); inner.add(fol); g.userData.update = t => fol.userData.sway(t); }
    inner.rotation.y = Math.PI;          // the round side to the front (-z)
    g.add(inner);
    return g;
  },
};
