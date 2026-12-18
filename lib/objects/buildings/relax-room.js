import * as THREE from 'three';
import { Builder, isFine } from '../../core/builder.js';
import { SITE_ORIGIN } from '../terrain/site.js';
import { STR, RELAX_FLOOR as F } from './vaults.js';
import fincaHouse from './finca-house.js';
import { dayBed, armchair, coffeeTable, bookshelf, pendantLamp, pottedPlant } from '../parts/furniture.js';

// The relax room: today's outbuilding, upstairs from the vaults, in the new design. An oak floor with the stairwell and its
// landing, a railing round the hole, a glazed west door (one half fixed, the other slid open behind it), tie beams under the
// roof, a day bed, two armchairs round a low table on a rug, a bookshelf, a pendant lamp and a plant. Site coordinates.

export const RLX = { x0: 17.8, x1: 23.15, z0: 10.8, z1: 18.85 }, OBR = [17.65, 23.32, 10.66, 19.0], WDOOR = [15.42, 16.69];

export function relaxRoom(B, { furniture = true, door = true } = {}) {
  const { x: SX, z: SZ } = STR, W = STR.w, d2r = Math.PI / 180;
  // oak floor with the stair hole
  const sh = new THREE.Shape(); [[RLX.x0, RLX.z0], [RLX.x1, RLX.z0], [RLX.x1, RLX.z1], [RLX.x0, RLX.z1]].forEach(([x, z], i) => i ? sh.lineTo(x, -z) : sh.moveTo(x, -z));
  const hole = new THREE.Path();
  for (let d = 140; d <= 453; d += 4) { const a = d * d2r, px = SX + W * Math.cos(a), pz = -(SZ + W * Math.sin(a)); d === 140 ? hole.moveTo(px, pz) : hole.lineTo(px, pz); }
  hole.lineTo(SX + 0.07 * Math.cos(453 * d2r), -(SZ + 0.07 * Math.sin(453 * d2r))); hole.lineTo(SX + 0.07 * Math.cos(140 * d2r), -(SZ + 0.07 * Math.sin(140 * d2r))); sh.holes.push(hole);
  const fg = new THREE.ShapeGeometry(sh, 1); B.geo('wood', fg, new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0)).setPosition(0, F, 0)); fg.dispose();
  B.box('wood', OBR[0], RLX.x0, F - 0.02, F, 14.11, 16.69);
  // railing round the stairwell, closed on the side where the stair arrives
  for (let k = 0; k <= 20; k++) { const a = (140 + k * 15) * d2r; B.cyl('metal', [SX + 0.92 * Math.cos(a), F, SZ + 0.92 * Math.sin(a)], [SX + 0.92 * Math.cos(a), F + 0.95, SZ + 0.92 * Math.sin(a)], 0.014, 0.014, 4); }
  let prev = null; for (let d = 140; d <= 440; d += 6) { const a = d * d2r, p = [SX + 0.92 * Math.cos(a), F + 0.97, SZ + 0.92 * Math.sin(a)]; if (prev) B.cyl('oldwood', prev, p, 0.025, 0.025, 6); prev = p; }
  const ar = 141.5 * d2r; for (const r of [0.16, 0.42, 0.68]) B.cyl('metal', [SX + r * Math.cos(ar), F, SZ + r * Math.sin(ar)], [SX + r * Math.cos(ar), F + 0.95, SZ + r * Math.sin(ar)], 0.014, 0.014, 4);
  B.cyl('oldwood', [SX + 0.08 * Math.cos(ar), F + 0.97, SZ + 0.08 * Math.sin(ar)], [SX + 0.92 * Math.cos(ar), F + 0.97, SZ + 0.92 * Math.sin(ar)], 0.025, 0.025, 6);
  // glazed west door: fixed half, sliding half pushed open behind it
  if (door) {
    B.box('glass', 17.7, 17.72, F, 0.97, 14.11, WDOOR[0]); for (const z of [14.11, WDOOR[0]]) B.box('oldwood', 17.67, 17.75, F, 1.0, z - 0.035, z + 0.035);
    B.box('oldwood', 17.67, 17.75, 0.97, 1.0, 14.11, 16.69); B.box('oldwood', 17.67, 17.75, 0.97, 1.0, 16.65, 16.69);
    B.box('glass', 17.84, 17.86, F + 0.02, 0.95, 14.18, WDOOR[0] + 0.05); for (const z of [14.18, WDOOR[0] + 0.05]) B.box('oldwood', 17.82, 17.88, F + 0.02, 0.95, z - 0.03, z + 0.03);
  }
  for (const z of [12.46, 15.11, 17.76]) B.box('oldwood', RLX.x0, RLX.x1, 1.22, 1.37, z - 0.08, z + 0.08);           // tie beams
  if (!furniture) return;
  B.place({ x: 22.425, y: F, z: 16.6 }, () => dayBed(B));
  B.box('straw', 19.8, 22.6, F + 0.004, F + 0.012, 14.2, 17.8);
  for (const z of [14.4, 17.4]) B.place({ x: 20.35, y: F, z }, () => armchair(B));
  B.place({ x: 21.25, y: F, z: 16.0 }, () => coffeeTable(B));
  B.place({ x: 19.0, y: F, z: RLX.z1 }, () => bookshelf(B));
  B.place({ x: 21.3, y: F, z: 16.0 }, () => pendantLamp(B, { top: 1.7 - F, height: 0.57 - F }));
  B.place({ x: 22.8, y: F, z: 11.4 }, () => pottedPlant(B, { size: 1.25, leaves: 14 }));
}

export default {
  id: 'relax-room',
  name: 'Relax room',
  category: 'Buildings',
  description: 'Today\'s outbuilding turned into the relax room over the vaults: oak floor with the stairwell, a glazed sliding door to the west, tie beams, a day bed, armchairs round a low table, a bookshelf, a pendant lamp.',
  params: {
    walls: { value: true, label: 'Outbuilding walls' },
    roof: { value: false, label: 'Roof' },
    furniture: { value: true, label: 'Furniture' },
    cut: { value: 1.35, min: 0.2, max: 3.4, step: 0.05, label: 'Cut at height (m above the floor)' },
    placement: { value: 'on its floor', options: ['on its floor', 'in the site'], label: 'Placement' },
  },
  create(p, { mats, detail }) {
    const site = new THREE.Group(), inner = new THREE.Group(), B = new Builder();
    B.fine = isFine(mats, detail);
    if (p.cut < 3.4) B.clipY = F + p.cut;
    relaxRoom(B, p); B.build(inner, mats);
    inner.position.set(-SITE_ORIGIN[0], 0, -SITE_ORIGIN[1]); site.add(inner);
    if (p.walls) {
      const hp = Object.fromEntries(Object.entries(fincaHouse.params).map(([k, v]) => [k, v.value]));
      site.add(fincaHouse.create({ ...hp, only: 'outbuilding', design: 'new (sauna & pond)', roofs: p.roof, site: false, cut: p.cut < 3.4 ? F + p.cut : 7 }, { mats }));
    }
    const g = new THREE.Group();
    if (p.placement !== 'in the site') site.position.set(SITE_ORIGIN[0] - (OBR[0] + OBR[1]) / 2, -F, SITE_ORIGIN[1] - (OBR[2] + OBR[3]) / 2);
    g.add(site);
    return g;
  },
};
