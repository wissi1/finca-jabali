import * as THREE from 'three';
import { Builder, isFine } from '../../core/builder.js';
import { fbm, sstep } from '../../core/random.js';
import { groundMesh, farH, inFP, OUTBUILDING, SEA, FAR_CENTRE, SITE_ORIGIN, TX0, TX1, TZ0, TZ1, hAt, hAtNew } from './site.js';
import pond, { pondMeadowKeep, pondWet } from './pond.js';
import { streamSurface, streamStones } from './stream.js';
import { wetStones } from '../parts/stones.js';
import { grassTufts } from './grass.js';
import { meadow } from './meadow.js';

/**
 * Far land and sea: rings out to 5 km, the site's slope carried into hills and down to the coast. Kept out of bounds.
 * Its mesh is coarse and also runs under the site, 1.2 m below the ground: fine where no ground is drawn there, but where
 * the ground dips between two of its points (the stream's bed) it comes up through it. sunk: how many metres lower it lies
 * under the site; give about 20 wherever the site's own ground covers all of it.
 */
export function farLand(mats, { sea = true, sunk = 0 } = {}) {
  const rings = [0, 34, 52, 64, 80, 104, 140, 190, 260, 360, 500, 700, 1000, 1500, 2300, 3600, 5200], SEG = 96, pos = [], col = [], idx = [];
  const a = mats.color('far1'), b = mats.color('far2'), h = mats.color('far3'), s = mats.color('g3'), c = new THREE.Color(), [CX, CZ] = FAR_CENTRE;
  for (let ri = 0; ri < rings.length; ri++) for (let k = 0; k < SEG; k++) {
    const an = k / SEG * 6.2832, x = CX + Math.cos(an) * rings[ri], z = CZ + Math.sin(an) * rings[ri], n = fbm(x / 140 + 9, z / 140);
    pos.push(x, farH(x, z) - sunk * sstep(0, 10, Math.min(x - TX0, TX1 - x, z - TZ0, TZ1 - z)), z);      // sunk fully from 10 m inside the edge, so no trench opens along it
    c.copy(a).lerp(b, sstep(0.42, 0.56, n)).lerp(s, sstep(0.62, 0.7, n) * 0.6).lerp(h, sstep(150, 3000, rings[ri]) * 0.8); col.push(c.r, c.g, c.b);
  }
  for (let ri = 0; ri < rings.length - 1; ri++) for (let k = 0; k < SEG; k++) { const p = ri * SEG + k, q = ri * SEG + (k + 1) % SEG; idx.push(p, q, p + SEG, q, q + SEG, p + SEG); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  const out = new THREE.Group(); out.name = 'far land';
  const land = new THREE.Mesh(g, mats.get('white', { vertexColors: true, flatShading: true })); land.userData.noOutline = true; out.add(land);
  if (sea) { const m = new THREE.Mesh(new THREE.CircleGeometry(6000, 48).rotateX(-Math.PI / 2), mats.get('sea')); m.position.set(CX, SEA, CZ); m.userData.noOutline = true; out.add(m); }
  out.userData.noBounds = true;
  return out;
}

const AROUND_HOUSE = [-6, 25, 4, 28];

export default {
  id: 'terrain',
  name: 'Finca terrain',
  category: 'Terrain',
  description: 'The whole site as the walkthrough builds it: 108 × 104 m of ground with the levelled yard, the bank behind the house, the street, the stream in its bed, grass tufts, and far land down to the sea. The new design adds the swimming pond and the mound over the vaults.',
  params: {
    extent: { value: 'whole site', options: ['whole site', 'around the house'], label: 'Extent' },
    design: { value: 'today', options: ['today', 'new (with the pond)'], label: 'Design (new: pond, mound over the vaults)' },
    stream: { value: true, label: 'Stream' },
    grass: { value: 0.5, min: 0, max: 1, step: 0.05, label: 'Grass tufts (density)' },
    houseCut: { value: false, label: 'Leave room for the house (to place the house on it)' },
    skirt: { value: 4, min: 0, max: 10, step: 0.5, label: 'Edge depth (m)' },
    far: { value: false, label: 'Far land & sea (5 km)' },
    seed: { value: 1, min: 1, max: 999, step: 1, label: 'Seed' },
  },
  lineup: false,
  create(p, { mats, detail }) {
    const g = new THREE.Group(), inner = new THREE.Group(), updates = [];
    const NEW = p.design !== 'today';
    const [x0, x1, z0, z1] = p.extent === 'whole site' ? [TX0, TX1, TZ0, TZ1] : NEW ? [AROUND_HOUSE[0], Math.max(AROUND_HOUSE[1], 46), AROUND_HOUSE[2], AROUND_HOUSE[3]] : AROUND_HOUSE;
    const face = (x, z) => NEW && x >= 26.38 && x <= 27.0 && z >= 10.3 && z <= 19.36;   // the vaults' end face
    const keep = p.houseCut ? (x, z) => !inFP(x, z, -0.03) && !(x > OUTBUILDING[0] && x < OUTBUILDING[1] && z > OUTBUILDING[2] && z < OUTBUILDING[3]) && !face(x, z) : NEW ? (x, z) => !face(x, z) : null;
    inner.add(groundMesh(mats, { x0, x1, z0, z1, keep, skirt: p.skirt, design: NEW ? 'new' : 'today' }));
    let stones = [];
    if (NEW) { const pd = pond.create({ ...Object.fromEntries(Object.entries(pond.params).map(([k, v]) => [k, v.value])), banks: false, placement: 'in the site' }, { mats, detail }); pd.children[0].position.set(0, 0, 0); inner.add(pd); updates.push(pd.userData.update); stones = pd.userData.stones; }
    if (p.stream) {
      const w = streamSurface(mats); inner.add(w); updates.push(w.userData.update);
      const B = new Builder(); B.fine = isFine(mats, detail); const film = mats.real && B.fine ? wetStones(B) : null;
      stones = [...stones, ...streamStones(B, { seed: p.seed })]; B.build(inner, mats); const fm = film?.(); if (fm) inner.add(fm);
    }
    if (p.grass > 0) {
      const region = [x0, x1, z0, z1], centre = p.extent === 'whole site' ? [12, 20] : [(x0 + x1) / 2, (z0 + z1) / 2];
      const gk = NEW ? pondMeadowKeep(stones) : null;
      // the detailed build grows a meadow (density 0.5 is a full one), the simple build tufts
      const gr = isFine(mats, detail) ? meadow(mats, { region, density: p.grass * 2, seed: p.seed, keep: gk, heightAt: NEW ? hAtNew : hAt, wet: NEW ? pondWet : null, stones })
        : grassTufts(mats, { centre, radius: p.extent === 'whole site' ? 47 : 20, density: p.grass, seed: p.seed, region, keep: gk, heightAt: NEW ? hAtNew : hAt });
      inner.add(gr); updates.push(gr.userData.update);
    }
    if (p.far) { inner.add(farLand(mats, { sunk: p.extent === 'whole site' ? 20 : 0 })); g.userData.viewFar = 12000; }
    inner.position.set(-SITE_ORIGIN[0], 0, -SITE_ORIGIN[1]);
    g.add(inner);
    g.userData.ownGround = true;
    g.userData.update = t => updates.forEach(u => u(t));
    return g;
  },
};
