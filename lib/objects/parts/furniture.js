import * as THREE from 'three';
import { Builder, isFine } from '../../core/builder.js';
import { chair } from '../structures/garden-table.js';
import { finePottedPlant } from './plant-fine.js';
import { fineTowelBench } from './bench-fine.js';
import { fineLounger, fineSideTable } from './furniture-fine.js';

// Small furniture of the vaults and the relax room: lounger, side table, potted plant, bench with towels, day bed, armchair,
// coffee table, bookshelf, pendant lamp; and the garden chair.
// The lounger, the side table, the potted plant and the bench also have a detailed build (furniture-fine.js, plant-fine.js,
// bench-fine.js), drawn when `fine` is set:
// by default from the Builder (B.fine), which an object sets from the detail it is built with (isFine), in any style.

/** A lounger 2 m long along x, centred, the cushion at the −x end. seed: how the detailed build's cloth lies. */
export function lounger(B, { seed = 1, fine = B.fine } = {}) {
  if (fine) return fineLounger(B, { seed });
  B.box('oldwood', -1, 1, 0.2, 0.3, -0.35, 0.35);
  for (const x of [-0.9, 0.9]) B.box('oldwood', x - 0.03, x + 0.03, 0, 0.2, -0.3, 0.3);
  B.box('ivory', -0.65, 1, 0.3, 0.38, -0.32, 0.32);
  B.box('canvas', -1, -0.55, 0.3, 0.5, -0.32, 0.32);
}

/** A round side table with a teapot and a cup. */
export function sideTable(B, { r = 0.22, h = 0.42, tea = true, fine = B.fine } = {}) {
  if (fine) return fineSideTable(B, { r, h, tea });
  B.cyl('oldwood', [0, 0, 0], [0, h, 0], r, r, 18, false);
  if (tea) { B.cyl('ivory', [-0.05, h, -0.05], [-0.05, h + 0.13, -0.05], 0.07, 0.05, 10, false); B.cyl('ivory', [0.1, h, 0.08], [0.1, h + 0.08, 0.08], 0.035, 0.04, 8, false); }
}

/** A plant in a clay pot; size 1 is the cool room's (pot 0.42 m), 1.2 the rest room's. seed: which plant, in the detailed build. */
export function pottedPlant(B, { size = 1, leaves = 9, seed = 7, fine = B.fine } = {}) {
  if (fine) return finePottedPlant(B, { size, leaves, seed });
  const s = size, h = 0.42 * s, layers = leaves > 10 ? 4 : 3, step = leaves > 10 ? 0.55 : 0.7;
  B.cyl('dirt2', [0, 0, 0], [0, h, 0], 0.17 * s, 0.22 * s, 14, false);
  for (let k = 0; k < leaves; k++) { const a = k * step; B.ball('bush', [0.16 * s * Math.cos(a), h + 0.18 * s + 0.08 * s * (k % layers), 0.16 * s * Math.sin(a)], 0.16 * s, 0.22 * s, 0.12 * s, 1); }
}

/**
 * A bench along a wall at z = 0 (the room towards −z), with a folded pair of towels on it.
 * hooks: hooks on the wall with three towels hanging from them. cushions: a seat pad with three cushions against the wall,
 * the towel end of a long bench left bare.
 */
export function towelBench(B, { length = 2, towels = true, hooks = true, cushions = false, seed = 1, fine = B.fine } = {}) {
  if (fine) return fineTowelBench(B, { length, towels, hooks, cushions, seed });
  B.box('oldwood', 0, length, 0.42, 0.47, -0.45, 0);
  for (const x of [0.1, length - 0.1]) B.box('oldwood', x - 0.04, x + 0.04, 0, 0.42, -0.4, -0.05);
  const bare = cushions && length >= 1.5 ? 0.5 : 0;
  if (cushions) {
    const x0 = bare ? bare + 0.02 : 0.015, x1 = length - 0.015, c = x0 + (x1 - x0) * (towels && bare ? 0.6 : 0.5);
    B.box('linen', x0, x1, 0.47, 0.56, -0.44, -0.01);
    if (x1 - x0 > 1.3) [-0.3, 0.14].forEach(d => B.box('olive', c + d - 0.21, c + d + 0.21, 0.56, 0.98, -0.16, -0.02));
    if (x1 - x0 > 1.3) B.box('sand', c + 0.2, c + 0.58, 0.56, 0.93, -0.3, -0.17);
  }
  if (hooks) [0.3, 0.8, 1.3, 1.8].forEach((x, i) => { if (x > length) return; B.cyl('metal', [x, 0.85, 0], [x, 0.87, -0.08], 0.012, 0.012, 5); if (towels && i < 3) B.box(['white', 'tentA', 'tentB'][i], x - 0.17, x + 0.17, 0.52, 0.85, -0.07, -0.02); });
  if (!towels) return;
  const tx = cushions ? 0.05 : 0.4, ty = cushions && !bare ? 0.56 : 0.47;               // the folded pair: at the near end of a cushioned bench
  B.box('white', tx, tx + 0.4, ty, ty + 0.08, -0.38, -0.05); B.box(cushions ? 'towel' : 'tentB', tx + 0.02, tx + 0.38, ty + 0.08, ty + 0.16, -0.36, -0.07);
}

/** A day bed 1.05 × 2 m (long along z), centred, cushions along its back at +x and a blanket folded at the +z end. */
export function dayBed(B) {
  B.box('oldwood', -0.525, 0.525, 0, 0.38, -1, 1);
  B.box('ivory', -0.505, 0.505, 0.38, 0.55, -0.98, 0.98);
  [-0.65, -0.05, 0.55].forEach((z, k) => B.box(['tentB', 'tentA', 'tentB'][k], 0.175, 0.475, 0.55, 0.92, z - 0.27, z + 0.27));
  B.box('tentC', -0.475, 0.175, 0.55, 0.57, 0.3, 0.95);
}

/** A low armchair facing +x: canvas seat and back, centred. */
export function armchair(B) {
  B.box('canvas', -0.35, 0.35, 0, 0.42, -0.35, 0.35);
  B.box('canvas', -0.35, -0.17, 0.42, 0.85, -0.35, 0.35);
}

/** A low coffee table 0.7 × 1.2 m (long along z) with a cup and a bowl. */
export function coffeeTable(B, { things = true } = {}) {
  B.box('oldwood', -0.35, 0.35, 0.3, 0.36, -0.6, 0.6);
  for (const x of [-0.3, 0.3]) for (const z of [-0.55, 0.55]) B.box('oldwood', x - 0.025, x + 0.025, 0, 0.3, z - 0.025, z + 0.025);
  if (things) { B.cyl('ivory', [-0.05, 0.36, -0.2], [-0.05, 0.45, -0.2], 0.04, 0.04, 8, false); B.cyl('dirt2', [0.1, 0.36, 0.25], [0.1, 0.42, 0.25], 0.06, 0.12, 12, false); }
}

/** A bookshelf against a wall at z = 0 (the room towards −z), from x = 0 to 2.2, four shelves of books. */
export function bookshelf(B, { width = 2.2, shelves = 4 } = {}) {
  const h = 0.05 + shelves * 0.47 - 0.02;
  B.box('oldwood', 0, width, 0, h, -0.04, 0);
  for (const x of [0, width - 0.03]) B.box('oldwood', x, x + 0.03, 0, h, -0.35, 0);
  const KEYS = ['tentA', 'tentB', 'tentC', 'tentD', 'ivory'];
  for (let k = 0; k < shelves; k++) {
    const y = 0.05 + k * 0.47; B.box('oldwood', 0.03, width - 0.03, y, y + 0.03, -0.33, -0.04);
    for (let j = 0; 0.1 + j * 0.14 + 0.07 < width - 0.03; j++) { const x0 = 0.1 + j * 0.14; B.box(KEYS[(j * 3 + k) % 5], x0, x0 + 0.03 + 0.02 * ((j * 7 + k) % 3), y + 0.03, y + 0.29 + 0.06 * ((j + k) % 3), -0.3, -0.1); }
  }
}

/** A pendant lamp over the origin: a cord down from `top`, a wooden shade whose top is at `height`, a glowing bulb. */
export function pendantLamp(B, { top = 2.88, height = 1.75 } = {}) {
  B.cyl('black', [0, top, 0], [0, height, 0], 0.005, 0.005, 4);
  B.cyl('wood', [0, height, 0], [0, height - 0.2, 0], 0.06, 0.22, 14, false);
  B.ball('glow', [0, height - 0.15, 0], 0.05, 0.05, 0.05, 1);
}

const def = (id, name, description, params, draw) => ({
  id, name, category: 'Parts', description, params, lineup: false,
  create(p, { mats, detail }) { const g = new THREE.Group(), B = new Builder(); B.fine = isFine(mats, detail); draw(B, p); B.build(g, mats); return g; },
});

export const loungerDef = def('lounger', 'Lounger', 'A wooden lounger with a mattress and a cushion, from the rest room in the vault. With the detailed builds it is an oak spa lounger: slats on a frame, the back raised on struts, a piped canvas mattress, a neck roll and a folded towel.', {}, B => lounger(B));
export const sideTableDef = def('side-table', 'Side table', 'A round side table with a teapot and a cup. With the detailed builds it is turned oak on three splayed legs with a shelf between them, with a glazed teapot and a cup of tea on its saucer.', {
  r: { value: 0.22, min: 0.12, max: 0.5, step: 0.01, label: 'Radius (m)' }, tea: { value: true, label: 'Tea' },
}, (B, p) => sideTable(B, p));
export const pottedPlantDef = def('potted-plant', 'Potted plant', 'A leafy plant in a clay pot, as by the doors of the vaults. With the detailed builds (the Realistic style draws them, any style can) it is built in detail: a thrown pot with a rim collar, soil, and pleated leaves on long stalks.', {
  size: { value: 1, min: 0.5, max: 2.5, step: 0.05, label: 'Size' }, leaves: { value: 9, min: 4, max: 20, step: 1, label: 'Leaves' },
  seed: { value: 7, min: 1, max: 999, step: 1, label: 'Seed (detailed build)' },
}, (B, p) => pottedPlant(B, p));
export const towelBenchDef = def('towel-bench', 'Bench with towels', 'The cool room bench, as in the cellar: a seat pad with cushions and towels on it; or bare wood with towels on hooks above it. With the detailed builds (the Realistic style draws them, any style can) it is built in detail: planked oak, linen with piping, folded and rolled terry towels.', {
  length: { value: 2, min: 0.6, max: 3, step: 0.1, label: 'Length (m)' }, towels: { value: true, label: 'Towels' },
  cushions: { value: true, label: 'Seat pad and cushions' }, hooks: { value: false, label: 'Hooks with towels' },
}, (B, p) => B.place({ x: -p.length / 2, z: 0.22 }, () => towelBench(B, p)));
export const chairDef = def('garden-chair', 'Garden chair', 'The chair from the garden table.', {}, B => chair(B, 0, 0, 1));
export const dayBedDef = def('day-bed', 'Day bed', 'The relax room\'s day bed with cushions and a folded blanket.', {}, B => dayBed(B));
export const armchairDef = def('armchair', 'Armchair', 'A low canvas armchair from the relax room.', {}, B => armchair(B));
export const coffeeTableDef = def('coffee-table', 'Coffee table', 'The relax room\'s low table with a cup and a bowl.', { things: { value: true, label: 'Cup and bowl' } }, (B, p) => coffeeTable(B, p));
export const bookshelfDef = def('bookshelf', 'Bookshelf', 'A bookshelf full of books, from the relax room.', {
  width: { value: 2.2, min: 0.6, max: 4, step: 0.1, label: 'Width (m)' }, shelves: { value: 4, min: 1, max: 6, step: 1, label: 'Shelves' },
}, (B, p) => B.place({ x: -p.width / 2, z: 0.17 }, () => bookshelf(B, p)));
export const pendantLampDef = def('pendant-lamp', 'Pendant lamp', 'A wooden pendant lamp with a warm bulb.', {
  height: { value: 1.75, min: 0.6, max: 3, step: 0.05, label: 'Shade height (m)' },
}, (B, p) => pendantLamp(B, { height: p.height, top: p.height + 1.13 }));
