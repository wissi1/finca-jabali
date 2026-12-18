import * as THREE from 'three';
import { Builder, isFine } from '../../core/builder.js';
import { fineColdTub } from './tub-fine.js';
import { fineRainShower } from './shower-fine.js';

// The cool room's fittings: a wooden cold tub with iron hoops and a step, and a rain shower with a glass screen.
// Both also have a detailed build (tub-fine.js, shower-fine.js), drawn when `fine` is set: by default from the Builder (B.fine).

/** Cold tub: a wooden barrel of radius r and height h, centred, water just below the rim, a step in front (−z). */
export function coldTub(B, { r = 0.62, h = 1.1, step = true, fine = B.fine } = {}) {
  if (fine) return fineColdTub(B, { r, h, step });
  B.cyl('oldwood', [0, 0, 0], [0, h, 0], r, r, 28, false);
  B.cyl('water', [0, h, 0], [0, h + 0.012, 0], r - 0.06, r - 0.06, 28, false);
  for (const y of [0.18, h - 0.22]) B.geo('metal', new THREE.TorusGeometry(r + 0.012, 0.015, 4, 36), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, y, 0));
  if (step) B.box('oldwood', -0.25, 0.25, 0, 0.35, -r - 0.45, -r - 0.05);
}

/**
 * Rain shower on a wall at z = 0 (the room towards +z): riser with a valve, an arm out to the head at height `head`,
 * a tray, and a glass screen at x = +0.45. screenTop(z) gives the screen's top at depth z (under a vault it follows the arch);
 * wall(y), how far the wall leans into the room at height y, is for the detailed build, whose riser follows the wall.
 */
export function rainShower(B, { head = 1.48, screen = true, screenTop = () => 2.0, depth = 0.95, wall, fine = B.fine } = {}) {
  if (fine) return fineRainShower(B, { head, screen, screenTop, depth, wall });
  const top = head - 0.52;
  B.cyl('metal', [0, 0.9, 0.03], [0, top, 0.03], 0.018, 0.018, 6);
  B.cyl('metal', [0, top, 0.03], [0, head, 0.45], 0.015, 0.015, 6);
  B.cyl('metal', [0, head - 0.04, 0.45], [0, head, 0.45], 0.16, 0.16, 16, false);
  B.cyl('metal', [0, 1.05, 0.03], [0, 1.05, 0.09], 0.035, 0.035, 10, false);
  if (screen) for (let k = 0; k < 5; k++) {
    const za = depth * k / 5, zb = depth * (k + 1) / 5, ta = screenTop(za), tb = screenTop(zb);
    for (const s of [1, -1]) B.poly('glass', [[0.45, 0, za], [0.45, 0, zb], [0.45, tb, zb], [0.45, ta, za]], { n: [s, 0, 0] });
  }
  B.box('slab', -0.45, 0.45, 0.004, 0.014, 0, depth);
}

export const coldTubDef = {
  id: 'cold-tub',
  name: 'Cold tub',
  category: 'Parts',
  description: 'The wooden cold tub of the cool room, with iron hoops and a step. With the detailed builds it is coopered from staves, with bolted steel hoops, a slatted step and clear water that shows the tub under it.',
  params: {
    r: { value: 0.62, min: 0.35, max: 1.2, step: 0.01, label: 'Radius (m)' },
    h: { value: 1.1, min: 0.5, max: 1.5, step: 0.05, label: 'Height (m)' },
    step: { value: true, label: 'Step' },
  },
  lineup: false,
  create(p, { mats, detail }) { const g = new THREE.Group(), B = new Builder(); B.fine = isFine(mats, detail); coldTub(B, p); B.build(g, mats); return g; },
};

export const rainShowerDef = {
  id: 'rain-shower',
  name: 'Rain shower',
  category: 'Parts',
  description: 'The cool room\'s rain shower: riser and arm from the wall, a big round head, a glass screen and a stone tray. With the detailed builds: a thermostatic mixer bar, a riser that bends over into the arm, a slim head with rings of nozzles, a hand shower on a hose, a linear drain in the tray, the screen in a wall channel.',
  params: {
    head: { value: 1.48, min: 1.2, max: 2.4, step: 0.02, label: 'Head height (m)' },
    screen: { value: true, label: 'Glass screen' },
  },
  lineup: false,
  create(p, { mats, detail }) {
    const g = new THREE.Group(), B = new Builder(); B.fine = isFine(mats, detail);
    B.place({ z: 0.48, yaw: Math.PI }, () => { rainShower(B, { ...p, screenTop: () => Math.max(1.9, p.head + 0.3) }); B.box('slab', -0.8, 0.8, 0, Math.max(2.1, p.head + 0.4), -0.1, 0); });
    B.build(g, mats); return g;
  },
};
