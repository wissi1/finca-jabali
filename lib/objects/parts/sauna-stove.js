import * as THREE from 'three';
import { Builder, isFine } from '../../core/builder.js';
import { makeRng } from '../../core/random.js';
import { stonePile } from './stones.js';
import { fineSaunaStove, fineSaunaBucket } from './sauna-fine.js';

// The sauna's stove and its water bucket. Both have a detailed build (sauna-fine.js), drawn when `fine` is set: by default
// from the Builder (B.fine), which an object sets from the detail it is built with (isFine).

/**
 * The sauna stove: a black box with its fire door glowing on the front (−z), a heap of stones on top, a flue,
 * and a timber guard on two sides. Stands on y = 0, centred. flue: height of the flue top above the floor.
 */
export function saunaStove(B, { flue = 4.5, guard = true, stones = true, seed = 51, fine = B.fine } = {}) {
  if (fine) return fineSaunaStove(B, { flue, guard, stones, seed });
  B.box('black', -0.25, 0.25, 0, 0.75, -0.25, 0.25);
  B.box('glow', -0.07, 0.07, 0.15, 0.35, -0.27, -0.25);
  if (stones) stonePile(B, makeRng(seed), { y: 0.8, kind: 'sauna', fine: false });   // sauna stones: dark split diabase
  if (flue > 0.9) { B.cyl('metal', [0, 0.75, 0], [0, flue - 0.16, 0], 0.08, 0.08, 10, false); B.cyl('dark', [0, flue - 0.16, 0], [0, flue, 0], 0.16, 0.05, 10, false); }
  if (guard) { B.box('wood', -0.42, 0.42, 0, 0.9, -0.42, -0.4); B.box('wood', -0.42, -0.4, 0, 0.9, -0.42, 0.42); }
}

export default {
  id: 'sauna-stove',
  name: 'Sauna stove',
  category: 'Parts',
  description: 'The stove of the vault sauna: fire door, stones on top, flue up through the mound, a timber guard. With the detailed builds: a steel body on legs, a door whose window shows the fire, an ash drawer, a basket of rough stones, a damper in the flue, a slatted guard.',
  params: {
    flue: { value: 2.4, min: 0, max: 5, step: 0.1, label: 'Flue top (m)' },
    guard: { value: true, label: 'Timber guard' },
    stones: { value: true, label: 'Stones' },
  },
  lineup: false,
  create(p, { mats, detail }) { const g = new THREE.Group(), B = new Builder(); B.fine = isFine(mats, detail); saunaStove(B, p); B.build(g, mats); return g; },
};

/** The sauna's water bucket on y = 0, centred, with a ladle in it leaning toward +x and −z. */
export function saunaBucket(B, { ladle = true, fine = B.fine } = {}) {
  if (fine) return fineSaunaBucket(B, { ladle });
  B.cyl('oldwood', [0, 0, 0], [0, 0.23, 0], 0.13, 0.15, 12, false);
  if (ladle) B.cyl('oldwood', [0, 0.15, 0], [0.25, 0.45, -0.2], 0.012, 0.012, 5);
}

export const saunaBucketDef = {
  id: 'sauna-bucket',
  name: 'Sauna bucket',
  category: 'Parts',
  description: 'The water bucket of the vault sauna, with a ladle in it. With the detailed builds: coopered staves bound in copper, a rope handle through two ears, water, and a turned wooden ladle leaning on the rim.',
  params: { ladle: { value: true, label: 'Ladle' } },
  lineup: false,
  create(p, { mats, detail }) { const g = new THREE.Group(), B = new Builder(); B.fine = isFine(mats, detail); saunaBucket(B, p); B.build(g, mats); return g; },
};
