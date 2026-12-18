import * as THREE from 'three';
import { Builder, isFine } from '../../core/builder.js';
import { makeRng } from '../../core/random.js';
import { STONES, STONE_KINDS, stoneKind, stoneRng, fineStone, wetStones } from './stones-fine.js';

// Stones as the walkthrough sets them: boulders on a bank, a sill of stones at the head of a drop, pebbles in the shallows,
// a heap on a sauna stove. Each takes the random numbers in the same order as the walkthrough, so the stream comes out as there.
//
// Each can be of a kind of stone (see stones-fine.js: field stone, granite, limestone, sandstone, slate, basalt, sauna
// stone, river stone), which gives it its colour. The detailed build (B.fine) shapes every stone of its kind; the simple
// one draws it as a rounded lump. Both lay the same stones in the same places: what a detailed stone needs besides comes
// from random numbers of its own, taken from where it lies.

const keyOf = (kind, x, y, z) => { const K = stoneKind(kind); return K.keys.length > 1 ? K.keys[(stoneRng(x, y, z, 5).rnd() * K.keys.length) | 0] : K.keys[0]; };

/**
 * One stone of a kind, its centre at c and half sizes ax = [along, up, across] in metres, its length turned to yaw round the
 * vertical: for stones laid where they belong (a bank, a coping, a waterfall). Detailed when B.fine, else a lump.
 * wet: the level of the water it stands in (see wetStones).
 */
export function stone(B, kind, c, ax, { yaw, tilt = 0.12, moss = 0, res = 1, fine = B.fine, wet } = {}) {
  const key = keyOf(kind, ...c);
  if (fine) fineStone(B, kind, c, ax, { key, yaw, tilt, moss, res, wet });
  else B.place({ x: c[0], y: c[1], z: c[2], yaw: yaw || 0 }, () => B.ball(key, [0, 0, 0], ...ax, 1));
}

/**
 * A boulder sitting on ground height y, size s (about its radius); sunk in a little. moss: 0..1 over its top (detailed).
 * sit: how high a detailed one sits, as a share of its half height (0.42 on a floor, less for one sunk into a bank);
 * wet: the level of the water it stands in (see wetStones).
 */
export function boulder(B, { R }, x, y, z, s, kind = 'field', { fine = B.fine, moss = 0, res = 1, sit = 0.42, wet } = {}) {
  const c = [x, y + s * 0.12, z], ax = [s * R(0.9, 1.4), s * R(0.55, 0.8), s * R(0.9, 1.3)];
  const K = stoneKind(kind), a = K.ax || [1, 1, 1], key = keyOf(kind, x, y, z);
  // a detailed stone is a little taller and sits higher: its breaks and beds show above the ground, not a dome
  if (fine) fineStone(B, kind, [x, y + ax[1] * a[1] * sit, z], [ax[0] * a[0], ax[1] * a[1] * 1.2, ax[2] * a[2]], { key, moss, res, wet });
  else B.ball(key, c, ax[0] * a[0], ax[1] * a[1], ax[2] * a[2], 1);
}

/** A flat pebble lying at height y. */
export function pebble(B, x, y, z, s, kind = 'river', { fine = B.fine, res = 1, wet } = {}) {
  const ax = [s * 1.3, s * 0.6, s], key = keyOf(kind, x, y, z);
  if (fine) fineStone(B, kind, [x, y, z], ax, { key, tilt: 0.12, res, wet });
  else B.ball(key, [x, y, z], ...ax, 0);
}

/** A row of 2 to 4 stones across a channel of half width hw, along (nx, nz), tops just above water level wl. */
export function stoneSill(B, { rnd, R }, x, z, nx, nz, hw, wl, kind = 'field', { fine = B.fine, res = 1, wet } = {}) {
  const n = 2 + (rnd() * 3 | 0);
  for (let q = 0; q < n; q++) {
    const u = (q / (n - 1) - 0.5) * 2 * hw * 1.05 + R(-0.08, 0.08), s = R(0.13, 0.26);
    const c = [x + nx * u, wl - s * 0.4, z + nz * u], ax = [s * R(1.1, 1.6), s * 0.6, s * R(0.9, 1.3)], key = keyOf(kind, ...c);
    if (fine) fineStone(B, kind, c, ax, { key, tilt: 0.1, res, wet }); else B.ball(key, c, ...ax, 1);
  }
}

/** A heap of n stones of size s in a square of side w, from height y up: the top of a sauna stove. */
export function stonePile(B, { rnd }, { w = 0.36, y = 0, h = 0.14, n = 14, s = 0.07, kind = 'field', fine = B.fine } = {}) {
  for (let k = 0; k < n; k++) {
    const c = [(rnd() - 0.5) * w, y + rnd() * h, (rnd() - 0.5) * w], key = keyOf(kind, ...c), K = stoneKind(kind), a = K.ax || [1, 1, 1];
    if (fine) fineStone(B, kind, c, [s * a[0], s * 0.86 * a[1], s * a[2]], { key, tilt: 0.6 }); else B.ball(key, c, s, s * 0.86, s, 0);
  }
}

/** One stone of each kind in a row along x, a few pebbles of it in front, the river stones as a little bank of them. */
function samples(B, rng, size, moss) {
  const { R } = rng, kinds = STONE_KINDS, gap = 1.25 * size;
  kinds.forEach((kind, i) => {
    const x = (i - (kinds.length - 1) / 2) * gap;
    if (kind === 'river') for (let k = 0; k < 9; k++) pebble(B, x + R(-0.32, 0.32) * size, 0.03 * size, R(-0.3, 0.3) * size, R(0.06, 0.13) * size, kind);
    else if (kind === 'sauna') B.place({ x }, () => stonePile(B, rng, { w: 0.42 * size, y: 0.03 * size, h: 0.12 * size, n: 16, s: 0.05 * size, kind }));
    else {
      boulder(B, rng, x, 0, 0, 0.42 * size, kind, { moss: kind === 'field' || kind === 'granite' ? moss : 0 });
      for (let k = 0; k < 3; k++) pebble(B, x + R(-0.35, 0.35) * size, 0.02 * size, -R(0.6, 0.8) * size, R(0.04, 0.08) * size, kind);
    }
  });
}

export default {
  id: 'stones',
  name: 'Stones',
  category: 'Parts',
  description: 'The stones of the stream and the sauna: boulders on a bank, a sill across a drop, pebbles in the shallows, a heap on a stove, of the kind of stone you pick, or one of each.',
  params: {
    kind: { value: 'samples', options: ['samples', 'boulders', 'sill', 'pebbles', 'heap'], label: 'Kind (samples: one of each stone)' },
    stone: { value: 'field', options: STONE_KINDS, label: 'Stone' },
    count: { value: 9, min: 1, max: 40, step: 1, label: 'Count (boulders, pebbles)' },
    size: { value: 1, min: 0.3, max: 3, step: 0.05, label: 'Size' },
    width: { value: 1.2, min: 0.4, max: 4, step: 0.1, label: 'Width (sill, heap) (m)' },
    moss: { value: 0, min: 0, max: 1, step: 0.05, label: 'Moss on boulders (detailed)' },
    seed: { value: 1, min: 1, max: 999, step: 1, label: 'Seed' },
  },
  lineup: false,
  create(p, { mats, detail }) {
    const g = new THREE.Group(), B = new Builder(), rng = makeRng(p.seed * 131), { rnd, R } = rng, st = p.stone || 'field';
    B.fine = isFine(mats, detail);
    if (p.kind === 'boulders') for (let i = 0; i < p.count; i++) { const a = rnd() * 6.283, d = Math.sqrt(rnd()) * (0.4 + 0.25 * p.count), s = R(0.18, 0.62) * (rnd() < 0.15 ? 1.5 : 1) * p.size; boulder(B, rng, Math.cos(a) * d, 0, Math.sin(a) * d, s, st, { moss: p.moss }); }
    if (p.kind === 'sill') stoneSill(B, rng, 0, 0, 1, 0, p.width / 2, 0.1 * p.size, st);
    if (p.kind === 'pebbles') for (let i = 0; i < p.count; i++) { const a = rnd() * 6.283, d = Math.sqrt(rnd()) * 0.15 * Math.sqrt(p.count); pebble(B, Math.cos(a) * d, 0.03, Math.sin(a) * d, R(0.05, 0.12) * p.size, st); }
    if (p.kind === 'heap') stonePile(B, rng, { w: p.width, s: 0.07 * p.size, n: Math.round(14 * (p.width / 0.36) ** 2), y: 0.05, kind: st });
    if (p.kind === 'samples') samples(B, rng, p.size, p.moss);
    B.build(g, mats);
    return g;
  },
};

export { STONES, STONE_KINDS, wetStones };
