import * as THREE from 'three';
import { Builder } from '../../core/builder.js';
import { foliageMesh } from '../../core/foliage.js';
import { gableZ } from '../../core/roofs.js';
import { vnoise } from '../../core/random.js';
import { breadOven } from './bread-oven.js';
import { faces, glass, doors, hbox } from './finca-house-data.js';
import { hAt, inFP, groundMesh, OUTBUILDING, SITE_ORIGIN } from '../terrain/site.js';
import { relaxRoom } from './relax-room.js';

// The Finca Jabalí house as it stands today: the west wing with the attic, the storage and the bread oven under one long roof,
// the front block (red hip roof over the old part, grey fibre cement over the northern extension), and the outbuilding.
// Walls, floors, windows and doors come from the plan (finca-house-data.js); roofs, chimney, stairs and oven are drawn here.
// Coordinates inside are the walkthrough's site metres; the object recentres them on the house.

const CENTRE = SITE_ORIGIN;
const OUT_X = 17.0;                                           // everything east of this is the outbuilding
const BK = { x: 0.89, z0: 12.83, dz0: 15.65, dz1: 16.45, sill: 1.95, dtop: 3.6 };    // attic door in the sunk west gable

// one roof from the attic ridge down over the storage to the oven: RPL is its top surface, RUN the highest anything under it may reach
const RT = 0.09, RZ0 = 16.15, RY0 = 4.52, RS = 0.4, RZK = 19.33, RYK = RY0 - RS * (RZK - RZ0), RS2 = 0.3;
const RPL = z => z < RZK ? RY0 - RS * (z - RZ0) : RYK - RS2 * (z - RZK);
const RUN = z => RPL(z) - RT - 0.012;
const RZAT = y => y >= RUN(RZK) ? RZ0 + (RY0 - RT - 0.012 - y) / RS : RZK + (RYK - RT - 0.012 - y) / RS2;
const OVZ1 = 24.6;

// storage faces: cut off whatever would stand above the roof's underside; true when handled here
function stFace(B, ax, s, key, a, b0, b1, c0, c1) {
  if (ax === 0) {
    if (!(a >= 0.3 && a <= 6.1 && b0 >= 19.3 && b1 <= 23.25)) return false;
    const t0 = Math.min(c1, RUN(b0)), t1 = Math.min(c1, RUN(b1)); if (t1 >= c1) return false; if (t0 <= c0 && t1 <= c0) return true;
    const zc = RZAT(c1), pts = [[a, c0, b0], [a, c0, b1], [a, Math.max(t1, c0), b1]];
    if (t0 >= c1 && zc > b0) pts.push([a, c1, zc]); pts.push([a, Math.max(t0, c0), b0]);
    B.poly(key, pts, { n: [s, 0, 0], uv: q => [q.z, q.y] }); return true;
  }
  if (ax === 1) {
    if (!(a > 19.6 && a <= 23.25 && b0 >= 0.3 && b1 <= 6.1)) return false;
    const t = Math.min(c1, RUN(a)); if (t >= c1) return false;
    if (t > c0) B.poly(key, [[b0, c0, a], [b1, c0, a], [b1, t, a], [b0, t, a]], { n: [0, 0, s], uv: q => [q.x, q.y] }); return true;
  }
  if (!(b0 >= 0.3 && b1 <= 6.1 && c0 >= 19.3 && c1 <= 23.25) || a <= RUN(c1)) return false;
  const zc = RZAT(a); if (zc > c0) B.poly(key, [[b0, a, c0], [b1, a, c0], [b1, a, zc], [b0, a, zc]], { n: [0, s, 0], uv: q => [q.x, q.z] }); return true;
}

// low dry-stone retaining walls (behind the gable along the trench, and at the bank's end behind the oven)
function lowWall(B, path) {
  const m = new THREE.Matrix4(), q4 = new THREE.Quaternion(), eu = new THREE.Euler(), KEYS = ['slab', 'stone', 'slate', 'stone', 'rock'];
  let c = 0;
  for (let k = 0; k < path.length - 1; k++) {
    const a = path[k], b = path[k + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(len / 0.44)), yaw = Math.atan2(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / len, nz = -(b[0] - a[0]) / len;
    for (let i = 0; i < n + (k === path.length - 2 ? 1 : 0); i++, c++) {
      const t = i / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, g = [hAt(x - nx * 0.5, z - nz * 0.5), hAt(x + nx * 0.5, z + nz * 0.5), hAt(x, z)];
      const lo = Math.min(...g) - 0.12, hi = Math.max(...g) + 0.1, rows = Math.max(2, Math.ceil((hi - lo) / 0.14));
      for (let r = 0; r < rows; r++) {
        const hs = q => vnoise(c * 0.77 + q * 13.1 + r * 5.3, q * 3.7 + c * 0.31), hh = (hi - lo) / rows, top = r === rows - 1;
        eu.set((hs(7) - 0.5) * 0.12, yaw + (hs(6) - 0.5) * 0.35, (hs(8) - 0.5) * 0.12, 'YXZ');
        const geo = new THREE.BoxGeometry(0.24 + 0.1 * hs(3) + (top ? 0.05 : 0), hh * (0.86 + 0.2 * hs(4)), 0.36 + 0.14 * hs(5));
        B.geo(top ? 'slab' : KEYS[(hs(1) * 4.99) | 0], geo, m.compose(new THREE.Vector3(x + nx * (hs(2) - 0.5) * 0.08, lo + hh * (r + 0.5), z + nz * (hs(2) - 0.5) * 0.08), q4.setFromEuler(eu), new THREE.Vector3(1, 1, 1)));
        geo.dispose();
      }
    }
  }
}

// the retaining wall on the north side: rubble stone, half a metre thick, as high as the bank behind it, grass carried up behind its top
function northWall(B, G) {
  const NWP = [[0.9, 12.83], [7.6, 7.0], [14.3, 7.0]], S = [];
  for (let k = 0; k < NWP.length - 1; k++) {
    const a = NWP[k], b = NWP[k + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(len / 0.5), ox = (b[1] - a[1]) / len, oz = -(b[0] - a[0]) / len;
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, fl = hAt(x - ox * 0.45, z - oz * 0.45), bk = hAt(x + ox * 1.25, z + oz * 1.25);
      S.push({ x, z, ox, oz, y0: Math.min(fl, bk) - 0.35, y1: Math.max(bk + 0.12, fl + 0.9), yb: bk + 0.03, seg: k });
    }
  }
  const pt = (q, d, y) => [q.x + q.ox * d, y, q.z + q.oz * d], T = 0.5;
  const strip = (p, q) => G.poly('g4', [pt(p, T, p.y1 - 0.06), pt(q, T, q.y1 - 0.06), pt(q, 1.3, q.yb), pt(p, 1.3, p.yb)], { n: [0, 1, 0] });
  for (let i = 0; i < S.length - 1; i++) {
    const p = S[i], q = S[i + 1]; if (p.seg !== q.seg) continue;
    B.poly('stone', [pt(p, 0, p.y0), pt(q, 0, q.y0), pt(q, 0.04, q.y1), pt(p, 0.04, p.y1)], { n: [-p.ox, 0.1, -p.oz] });
    B.poly('stone', [pt(p, T, p.y0), pt(q, T, q.y0), pt(q, T, q.y1), pt(p, T, p.y1)], { n: [p.ox, 0, p.oz] });
    B.poly('stone', [pt(p, 0.04, p.y1), pt(q, 0.04, q.y1), pt(q, T, q.y1), pt(p, T, p.y1)], { n: [0, 1, 0] });
    strip(p, q);
  }
  for (const [p, sd] of [[S[0], -1], [S[S.length - 1], 1]]) B.poly('stone', [pt(p, 0, p.y0), pt(p, T, p.y0), pt(p, T, p.y1), pt(p, 0.04, p.y1)], { n: [p.oz * sd, 0, -p.ox * sd] });
  const b = S.findIndex(q => q.seg === 1), p = S[b - 1], q = S[b];
  B.poly('stone', [pt(p, T, p.y0), pt(q, T, q.y0), pt(q, T, q.y1), pt(p, T, p.y1)], { n: [0, 0, -1] });
  B.poly('stone', [pt(p, 0.04, p.y1), pt(p, T, p.y1), pt(q, T, q.y1)], { n: [0, 1, 0] });
  strip(p, q);
}

export default {
  id: 'finca-house',
  name: 'Finca house',
  category: 'Buildings',
  description: 'The whole house from the plan: west wing with attic, storage and bread oven under one long roof, the front block, the outbuilding, and the ground it sits in. In the new design the outbuilding is the relax room over the vaults.',
  params: {
    roofs: { value: true, label: 'Roofs (off: look inside)' },
    interior: { value: true, label: 'Interior walls, floors, stairs' },
    outbuilding: { value: true, label: 'Outbuilding' },
    oven: { value: true, label: 'Bread oven' },
    site: { value: true, label: 'Site ground & retaining walls' },
    design: { value: 'today', options: ['today', 'new (sauna & pond)'], label: 'Design (new: the outbuilding is the relax room)' },
    cut: { value: 7, min: -1.5, max: 7, step: 0.05, label: 'Cut at height (m) — slice it open' },
  },
  lineup: { site: false },
  create(p, { mats }) {
    const g = new THREE.Group(), inner = new THREE.Group();
    const B = new Builder(), RB = new Builder(), IB = new Builder(), SB = new Builder(), blobs = [];
    const isOut = x => x >= OUT_X, NEW = p.design !== 'today', only = p.only === 'outbuilding';     // only: just the outbuilding (for the relax room)
    // in the new design the outbuilding's floor, its partitions and its closed west door are today's only (the walkthrough's obToday)
    const obToday = (ax, a, b0, b1, c0, c1) => (ax === 2 && a === -120 && b0 >= 1765 && b1 <= 2330 && c0 >= 1065) || (ax === 0 && [1840, 2120, 2185].includes(a) && b0 === 1365) || (ax === 1 && (a === 1365 || a === 1380) && b0 >= 1780 && b1 <= 2315) || (ax === 2 && a === 120 && c0 === 1365 && c1 === 1380);
    if (p.cut < 7) B.clipY = RB.clipY = IB.clipY = p.cut;

    // ---- walls, floors and ceilings from the plan
    for (const [ax, s, ci, a0, b00, b10, c00, c10] of faces) {
      const a = a0 / 100, b0 = b00 / 100, b1 = b10 / 100, c0 = c00 / 100, c1 = c10 / 100;
      if ((!p.outbuilding || NEW && obToday(ax, a0, b00, b10, c00, c10)) && isOut(ax === 0 ? a : b0)) continue;
      if (only && !isOut(ax === 0 ? a : b0)) continue;
      if (!p.interior && ci !== 0) continue;
      const key = ci === 0 ? 'plaster' : 'interior', W = ci === 0 ? B : IB;
      if (stFace(W, ax, s, key, a, b0, b1, c0, c1)) continue;
      if (ax === 0) W.poly(key, [[a, c0, b0], [a, c0, b1], [a, c1, b1], [a, c1, b0]], { n: [s, 0, 0], uv: q => [q.z, q.y] });
      else if (ax === 1) W.poly(key, [[b0, c0, a], [b1, c0, a], [b1, c1, a], [b0, c1, a]], { n: [0, 0, s], uv: q => [q.x, q.y] });
      else W.poly(key, [[b0, a, c0], [b1, a, c0], [b1, a, c1], [b0, a, c1]], { n: [0, s, 0], uv: q => [q.x, q.z] });
    }

    if (!only) {
    // ---- front block: red roof over the old southern part (ridge east-west, flat gable at the back, hip at the front)
    { const x0 = 7.96, x1 = 14.51, z0 = 12.55, z1 = 19.03, ev = 4.0, rg = 5.5, oh = 0.32, zm = (z0 + z1) / 2, s = (rg - ev) / (zm - z0), E = ev - oh * s, Xa = x0 - 0.18, Xb = x1 + oh, Za = z0 - oh, Zb = z1 + oh, xr = Xb - (zm - Za);
      RB.slab('roof', [[Xa, E, Za], [Xb, E, Za], [xr, rg, zm], [Xa, rg, zm]], RT); RB.slab('roof', [[Xa, E, Zb], [Xb, E, Zb], [xr, rg, zm], [Xa, rg, zm]], RT); RB.slab('roof', [[Xb, E, Za], [Xb, E, Zb], [xr, rg, zm]], RT);
      RB.cyl('roofcap', [Xa - 0.02, rg + 0.01, zm], [xr, rg + 0.01, zm], 0.1, 0.1, 6, false);
      for (const zc of [Za, Zb]) RB.cyl('roofcap', [Xb, E, zc], [xr, rg + 0.01, zm], 0.08, 0.08, 6, false);
      B.poly('plaster', [[x0, ev, z0], [x0, ev, z1], [x0, rg - 0.1, zm]], { n: [-1, 0, 0], uv: q => [q.z, q.y] }); }
    // ... and a nearly flat grey fibre-cement roof on the northern extension, falling gently to the north
    { const x0 = 7.96, x1 = 14.51, z0 = 8.41, z1 = 12.6, yn = 4.1, ys = 4.52, fy = z => yn + (ys - yn) * (z - z0) / (z1 - z0), o = 0.2;
      RB.slab('fibre', [[x0 - o, fy(z0 - o), z0 - o], [x1 + o, fy(z0 - o), z0 - o], [x1 + o, fy(z1), z1], [x0 - o, fy(z1), z1]], RT);
      for (const [x, nx] of [[x0, -1], [x1, 1]]) B.poly('plaster', [[x, 4.0, z0], [x, 4.0, z1], [x, fy(z1) - RT, z1], [x, fy(z0) - RT, z0]], { n: [nx, 0, 0], uv: q => [q.z, q.y] });
      for (const [z, nz] of [[z0, -1], [z1, 1]]) B.poly('plaster', [[x0, 4.0, z], [x1, 4.0, z], [x1, fy(z) - RT, z], [x0, fy(z) - RT, z]], { n: [0, 0, nz], uv: q => [q.x, q.y] }); }

    // ---- west wing, storage and oven under one roof: short north slope; long south slope red to the wing's south wall, then grey fibre cement
    { const Xa = 0.59, Xb = 7.96, Zn = 12.53, En = RY0 - 0.572 * (RZ0 - Zn), ZE = OVZ1 + 0.35, uv = q => [q.x, (q.z - RZ0) * 1.046];
      RB.slab('roof', [[Xa, En, Zn], [Xb, En, Zn], [Xb, RY0, RZ0], [Xa, RY0, RZ0]], RT);
      const piece = (key, x0, x1, z0, z1) => {
        const top = [[x0, RPL(z1), z1], [x1, RPL(z1), z1], [x1, RPL(z0), z0], [x0, RPL(z0), z0]];
        RB.poly(key, top, { n: [0, 1, 0], uv }); RB.poly(key, top.map(q => [q[0], q[1] - RT, q[2]]), { n: [0, -1, 0], uv });
        for (let k = 0; k < 4; k++) { const a = top[k], b = top[(k + 1) % 4]; RB.poly(key, [a, b, [b[0], b[1] - RT, b[2]], [a[0], a[1] - RT, a[2]]], { n: [(a[0] + b[0]) / 2 - (x0 + x1) / 2, 0, (a[2] + b[2]) / 2 - (z0 + z1) / 2] }); }
      };
      piece('roof', Xa, Xb, RZ0, RZK - 0.001); piece('fibre', 0.07, Xb, RZK, 20.35); piece('fibre', 0.07, 6.52, 20.35, 23.5);
      if (p.oven) piece('fibre', 3.25, 6.52, 23.5, ZE);
      RB.cyl('roofcap', [Xa - 0.03, RY0 + 0.01, RZ0], [Xb + 0.03, RY0 + 0.01, RZ0], 0.1, 0.1, 6, false);
      // walls carried up to the roof: both gables of the wing, the storage's side walls, the wall over the house door
      for (const [x, zs, nx] of [[0.89, 19.35, -1], [7.96, 19.47, 1]]) B.poly('plaster', [[x, 2.6, 12.83], [x, 2.6, zs], [x, RUN(zs), zs], [x, RUN(RZK), RZK], [x, RY0 - 0.06, RZ0]], { n: [nx, 0, 0], uv: q => [q.z, q.y] });
      for (const [x, z0, nx] of [[0.35, 19.35, -1], [6.05, 19.45, 1]]) B.poly('plaster', [[x, 2.6, z0], [x, 2.6, RZAT(2.6)], [x, RUN(z0), z0]], { n: [nx, 0, 0], uv: q => [q.z, q.y] });
      B.poly('plaster', [[0.35, 2.6, 19.35], [0.89, 2.6, 19.35], [0.89, RUN(19.35), 19.35], [0.35, RUN(19.35), 19.35]], { n: [0, 0, -1], uv: q => [q.x, q.y] });
      B.poly('plaster', [[6.05, 2.6, 19.45], [7.96, 2.6, 19.45], [7.96, RUN(19.45), 19.45], [6.05, RUN(19.45), 19.45]], { n: [0, 0, 1], uv: q => [q.x, q.y] }); }
    }
    if (p.outbuilding) gableZ(RB, 17.65, 23.32, 10.66, 19.0, 1.42, 2.05, 0.30, { wall: false });
    if (p.outbuilding) for (const z of [10.66, 19.0]) B.poly('plaster', [[17.65, 1.42, z], [23.32, 1.42, z], [20.485, 1.99, z]], { n: [0, 0, z < 15 ? -1 : 1], uv: q => [q.x, q.y] });

    if (!only) {
    // ---- kitchen chimney on the north slope near the west gable: plastered shaft, stainless flue with a cowl; two white vent pipes
    { const cx = 1.5, cz = 15.2;
      RB.box('plaster', cx - 0.22, cx + 0.22, 3.2, 4.95, cz - 0.22, cz + 0.22); RB.box('slab', cx - 0.27, cx + 0.27, 4.95, 5.02, cz - 0.27, cz + 0.27);
      RB.cyl('metal', [cx, 5.02, cz], [cx, 6.25, cz], 0.085, 0.085, 8); RB.cyl('metal', [cx, 6.25, cz], [cx, 6.33, cz], 0.14, 0.14, 8); RB.cyl('dark', [cx, 6.33, cz], [cx, 6.5, cz], 0.15, 0.02, 8);
      RB.cyl('white', [cx + 0.1, 3.6, cz + 0.42], [cx + 0.1, 5.1, cz + 0.42], 0.045, 0.045, 6); RB.cyl('white', [1.05, 2.9, 13.9], [1.05, 4.45, 13.9], 0.045, 0.045, 6); }

    }

    // ---- windows: glass with a frame and a middle post
    for (const gl of glass) {
      const [x0, x1, z0, z1, y0, y1] = gl.map(v => v / 100), f = 0.06, dp = 0.045;
      if (!p.outbuilding && isOut(x0) || only && !isOut(x0)) continue;
      if (x1 - x0 < z1 - z0) { const xc = (x0 + x1) / 2, zm = (z0 + z1) / 2; B.box('glass', xc - 0.012, xc + 0.012, y0, y1, z0, z1);
        for (const [a, b, r, s] of [[z0, z0 + f, y0, y1], [z1 - f, z1, y0, y1], [z0, z1, y0, y0 + f], [z0, z1, y1 - f, y1], [zm - 0.03, zm + 0.03, y0, y1]]) B.box('frame', xc - dp, xc + dp, r, s, a, b); }
      else { const zc = (z0 + z1) / 2, xm = (x0 + x1) / 2; B.box('glass', x0, x1, y0, y1, zc - 0.012, zc + 0.012);
        for (const [a, b, r, s] of [[x0, x0 + f, y0, y1], [x1 - f, x1, y0, y1], [x0, x1, y0, y0 + f], [x0, x1, y1 - f, y1], [xm - 0.03, xm + 0.03, y0, y1]]) B.box('frame', a, b, r, s, zc - dp, zc + dp); }
    }

    // ---- stairs: marble up to the bedrooms, down to the studio, with railings; and the railing at the studio stair
    const HB = hbox.filter(b => b[0] < 1700).map(b => b.map(v => v / 100));
    if (!only) for (const st of [{ x0: 6.34, x1: 8.34, z0: 15.71, z1: 16.55, from: 0, to: 1.4, n: 8, base: 0, k: 'white' }, { x0: 7.0, x1: 9.6, z0: 13.68, z1: 14.5, from: 0, to: -1.2, n: 7, base: -1.2, k: 'slab' }]) {
      const run = (st.x1 - st.x0) / st.n;
      for (let i = 0; i < st.n; i++) {
        const t = st.from + (i + 1) * (st.to - st.from) / st.n, b0 = Math.min(st.base, t - 0.2), xa = st.x0 + i * run, xb = xa + run;
        IB.box(st.k, xa, xb, b0, t, st.z0, st.z1); HB.push([xa, xb, st.z0, st.z1, b0, t]);
        if (st.to > 0 && i < 6) for (const z of [15.62, 16.58]) { IB.box('oldwood', xa + run / 2 - 0.02, xa + run / 2 + 0.02, t, st.from + (i + 0.5) * (st.to - st.from) / st.n + 0.9, z + 0.01, z + 0.05); HB.push([xa, xb, z, z + 0.06, t, t + 0.88]); }
      }
      if (st.to > 0) for (const z of [15.65, 16.61]) IB.cyl('oldwood', [st.x0, st.from + 0.9, z], [st.x0 + 6 * run, st.from + 6 * (st.to - st.from) / st.n + 0.9, z], 0.03, 0.03, 8);
    }
    if (!only) for (const z of [13.6, 14.52]) { IB.box('oldwood', 7.0, 7.81, 0.88, 0.92, z, z + 0.06); for (const x of [7.05, 7.43, 7.77]) IB.box('oldwood', x - 0.02, x + 0.02, 0, 0.88, z + 0.01, z + 0.05); HB.push([7.0, 7.81, z, z + 0.06, 0, 0.92]); }

    // ---- doors: the house doors stand open, swung into the house to the side with less in the way; a pair hinges on its outer jambs
    for (const d of doors) {
      const [x0, x1, z0, z1, y0, y1] = d.map(v => v / 100);
      if (d[0] >= 1700) { if (p.outbuilding && !(NEW && d[0] === 1765)) { const xc = (x0 + x1) / 2; B.box('door', xc - 0.03, xc + 0.03, y0, y1, z0, z1); } continue; }
      if (only) continue;
      const ax = x1 - x0 > z1 - z0, W = ax ? x1 - x0 : z1 - z0, xc = (x0 + x1) / 2, zc = (z0 + z1) / 2;
      const pair = doors.some(o => o !== d && (ax ? Math.abs(o[2] - d[2]) < 3 && Math.abs(o[1] - d[0]) < 3 : Math.abs(o[0] - d[0]) < 3 && Math.abs(o[3] - d[2]) < 3));
      const leaf = sg => ax ? [pair ? x1 - W : x0, pair ? x1 : x0 + W, Math.min(zc, zc + sg * W), Math.max(zc, zc + sg * W)] : [Math.min(xc, xc + sg * W), Math.max(xc, xc + sg * W), pair ? z1 - W : z0, pair ? z1 : z0 + W];
      const busy = sg => { const r = leaf(sg); if (!inFP((r[0] + r[1]) / 2, (r[2] + r[3]) / 2)) return 99; return HB.filter(q => q[0] < r[1] + 0.1 && q[1] > r[0] - 0.1 && q[2] < r[3] + 0.1 && q[3] > r[2] - 0.1 && q[4] < y0 + 1.8 && q[5] > y0 + 0.15).length; };
      const s = busy(-1) < busy(1) ? -1 : 1;
      if (ax) { const hx = pair ? x1 - 0.06 : x0 + 0.01; B.box('door', hx, hx + 0.05, y0, y1 - 0.02, Math.min(zc, zc + s * (W - 0.04)), Math.max(zc, zc + s * (W - 0.04))); }
      else { const hz = pair ? z1 - 0.06 : z0 + 0.01; B.box('door', Math.min(xc, xc + s * (W - 0.04)), Math.max(xc, xc + s * (W - 0.04)), y0, y1 - 0.02, hz, hz + 0.05); }
    }

    // ---- the new design: the outbuilding is the relax room over the vaults
    if (NEW && p.outbuilding && !only) relaxRoom(IB);

    // ---- attic door in the sunk west gable, reached from the trench behind the house
    if (!only) { const { x, dz0, dz1, sill, dtop } = BK;
      B.box('dark', x - 0.05, x + 0.02, sill, dtop, dz0, dz1);
      for (const [a, b] of [[dz0 - 0.08, dz0], [dz1, dz1 + 0.08]]) B.box('oldwood', x - 0.07, x + 0.01, sill - 0.05, dtop + 0.08, a, b);
      B.box('oldwood', x - 0.07, x + 0.01, dtop, dtop + 0.08, dz0 - 0.08, dz1 + 0.08); B.box('slab', x - 0.3, x + 0.01, sill - 0.08, sill, dz0 - 0.1, dz1 + 0.1);
      B.box('door', x + 0.03, x + 0.75, sill + 0.02, dtop - 0.04, dz1 - 0.06, dz1 - 0.01); }

    // ---- bread oven on the storage's south wall, under the low end of the long roof
    if (p.oven && !only) breadOven(B, blobs, { cx: 4.875, z0: 23.19, r: 1.2, roofY: RPL, chimney: true, ivy: true });

    // ---- the ground round the house: the bank behind it, the trench, the sunk yard at the front, and the walls that hold them
    if (p.site && !only) {
      const [ox0, ox1, oz0, oz1] = OUTBUILDING, keep = (x, z) => !inFP(x, z, -0.03) && !(p.outbuilding && x > ox0 && x < ox1 && z > oz0 && z < oz1);
      inner.add(groundMesh(mats, { x0: -6, x1: 25, z0: 4, z1: 28, keep, skirt: 0.8, design: NEW ? 'new' : 'today' }));
      lowWall(SB, [[BK.x - 1.3, 17.5], [BK.x - 1.3, BK.z0 - 0.5], [BK.x - 0.95, BK.z0 - 0.85], [BK.x - 0.1, BK.z0 - 0.85]]);
      lowWall(SB, [[0.3, 23.8], [-2.5, 24.15]]);
      northWall(SB, SB);
      g.userData.ownGround = true;
    }

    B.build(inner, mats);
    if (p.interior) IB.build(inner, mats);
    if (p.roofs) RB.build(inner, mats).forEach(m => { m.name = 'roof ' + m.name; });
    if (p.site) SB.build(inner, mats);
    const ivy = blobs.filter(b => b.y < (p.cut < 7 ? p.cut : Infinity));
    if (ivy.length) { const fol = foliageMesh(ivy, mats); inner.add(fol); g.userData.update = t => fol.userData.sway(t); }
    inner.position.set(-CENTRE[0], 0, -CENTRE[1]);
    g.add(inner);
    return g;
  },
};
