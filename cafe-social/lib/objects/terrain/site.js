import * as THREE from 'three';
import { PAL } from '../../core/palette.js';
import { clamp, sstep, hash, vnoise, fbm } from '../../core/random.js';
import { grid, river, road, plane, envs, newGround } from './finca-site-data.js';
import { hbox } from '../buildings/finca-house-data.js';
import { meadowEarth } from '../../core/textures.js';
import { finish } from '../../core/steps.js';

// The Finca Jabalí site: heights, bare earth, the street and the stream, in the walkthrough's site metres.
// House, terrain and stream all recentre on SITE_ORIGIN, so placed at the same position they line up.

export const SITE_ORIGIN = [11.4, 16.4];

const dec = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export const NX = grid.nx, NZ = grid.nz, DX = grid.d, TX0 = grid.x0, TZ0 = grid.z0, TX1 = TX0 + (NX - 1) * DX, TZ1 = TZ0 + (NZ - 1) * DX;
export const TH = (() => { const a = new Int16Array(dec(grid.h).buffer), o = new Float32Array(a.length); for (let i = 0; i < a.length; i++) o[i] = a[i] / 100; return o; })();
export const YARD = (() => { const a = dec(grid.yard), o = new Float32Array(a.length); for (let i = 0; i < a.length; i++) o[i] = a[i] / 255; return o; })();

function samp(A, x, z) {
  const fx = clamp((x - TX0) / DX, 0, NX - 1.001), fz = clamp((z - TZ0) / DX, 0, NZ - 1.001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * NX + i;
  return A[k] * (1 - u) * (1 - v) + A[k + 1] * u * (1 - v) + A[k + NX] * (1 - u) * v + A[k + NX + 1] * u * v;
}
/** The new design's ground: today's with the pond basin, the platform, the mound over the vaults and the rill trench. */
export const TH_NEW = (() => {
  const o = TH.slice(), a = new Int16Array(dec(newGround.h).buffer), { i0, j0, w, rows } = newGround;
  for (let j = 0; j < rows; j++) for (let i = 0; i < w; i++) o[(j0 + j) * NX + i0 + i] = a[j * w + i] / 100;
  return o;
})();
export const heights = design => design === 'new' ? TH_NEW : TH;
export const hAt = (x, z) => samp(TH, x, z);
export const hAtNew = (x, z) => samp(TH_NEW, x, z);
export const yardAt = (x, z) => samp(YARD, x, z);

export const smoothLine = (P, n) => {
  const o = [];
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
    for (let k = 0; k < n; k++) { const t = k / n; o.push([0, 1].map(j => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t * t + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t * t * t))); }
  }
  o.push(P[P.length - 1]); return o;
};
export function segDist(P, x, z, closed) {
  let m = 1e9;
  for (let k = 0, n = P.length; k < (closed ? n : n - 1); k++) {
    const a = P[k], b = P[(k + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz + 1e-9), 0, 1);
    m = Math.min(m, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t));
  }
  return m;
}
export const ROADP = smoothLine(road, 6), ROADW = 1.75;

// ------------------------------------------------------------------ where the buildings stand
// the house footprint (its lowest floor slabs in the plan): ground under it would fight with the floors
export const HFP = hbox.filter(b => b[4] === -155 && b[0] < 1700).map(b => [b[0] / 100, b[1] / 100, b[2] / 100, b[3] / 100]);
export const inFP = (x, z, m = 0) => HFP.some(r => x > r[0] - m && x < r[1] + m && z > r[2] - m && z < r[3] + m);
export const OUTBUILDING = [17.7, 23.27, 10.71, 18.95];
const rdist = (x, z, r) => Math.hypot(Math.max(r[0] - x, 0, x - r[1]), Math.max(r[2] - z, 0, z - r[3]));
/** Building envelopes [x0, x1, z0, z1] (house wings, outbuilding) plus the granary: nothing grows inside. */
export const SOLIDS = [...envs.map(e => e.slice(0, 4)), [9.62 - 0.9, 9.62 + 0.9, 28.54 - 1.8, 28.54 + 1.8]];
export const inSolid = (x, z, m = 0) => SOLIDS.some(r => rdist(x, z, r) < m) || SOLIDS.some(r => x > r[0] && x < r[1] && z > r[2] && z < r[3]);

// ------------------------------------------------------------------ the stream
export const RIV = river.map(([x, z, wl, hw, dep, foam]) => ({ x, z, wl, hw: hw * 1.2, dep, foam }));
export const RIVS = [0]; for (let i = 1; i < RIV.length; i++) RIVS.push(RIVS[i - 1] + Math.hypot(RIV[i].x - RIV[i - 1].x, RIV[i].z - RIV[i - 1].z));
const RBC = 2, RBK = (i, j) => i * 4096 + j, RBUCK = new Map();
for (let i = 0; i < RIV.length - 1; i++) {
  const a = RIV[i], b = RIV[i + 1];
  for (let gi = Math.floor((Math.min(a.x, b.x) - 7) / RBC); gi <= Math.floor((Math.max(a.x, b.x) + 7) / RBC); gi++)
    for (let gj = Math.floor((Math.min(a.z, b.z) - 7) / RBC); gj <= Math.floor((Math.max(a.z, b.z) + 7) / RBC); gj++) { const k = RBK(gi, gj); let l = RBUCK.get(k); if (!l) RBUCK.set(k, l = []); l.push(i); }
}
/** Nearest point of the stream within about 5 m, with everything interpolated there; null further away. */
export function riverNear(x, z) {
  const l = RBUCK.get(RBK(Math.floor(x / RBC), Math.floor(z / RBC))); if (!l) return null;
  let best = 1e9, bi = 0, bt = 0;
  for (const i of l) {
    const a = RIV[i], b = RIV[i + 1], dx = b.x - a.x, dz = b.z - a.z, t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz + 1e-9), 0, 1), d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
    if (d < best) { best = d; bi = i; bt = t; }
  }
  const a = RIV[bi], b = RIV[bi + 1], f = k => a[k] + (b[k] - a[k]) * bt;
  return { d: best, i: bi, t: bt, x: f('x'), z: f('z'), wl: f('wl'), hw: f('hw'), dep: f('dep'), foam: f('foam') };
}
export const riverDist = (x, z) => { const n = riverNear(x, z); return n ? n.d : 1e9; };

// ------------------------------------------------------------------ far land: the site's slope carried out to the hills and down to the sea
export const SEA = -38, FAR_CENTRE = [12, 20];
const planeH = (x, z) => plane[0] * x + plane[1] * z + plane[2];
export function farH(x, z) {
  const cx = clamp(x, TX0, TX1), cz = clamp(z, TZ0, TZ1), e = Math.hypot(x - cx, z - cz);
  if (e === 0) return hAt(x, z) - 1.2;
  let t = 70 * Math.tanh(planeH(x, z) / 70) + sstep(40, 500, e) * (60 * (fbm(x / 330 + 3, z / 330 + 7) - 0.42) + 14 * (fbm(x / 90, z / 90) - 0.5));
  t -= sstep(250, 900, x) * 45;
  const w = sstep(0, 70, e); return (hAt(cx, cz) - 0.6) * (1 - w) + t * w;
}

// ------------------------------------------------------------------ the painted ground map, one per style (as in the walkthrough)
const GS = 2048, GPX = GS / (TX1 - TX0), GPZ = GS / (TZ1 - TZ0), GROUND = [];
const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
// The Realistic style's ground is painted as the painted style's, in a meadow's own greens and without the drawn grass
// strokes and pebbles: the earth texture and the meadow's blades are that detail there. It is ground 3.
const REAL_GROUND = { g1: '#6a923c', g2: '#4f7a30', g3: '#93a04a', g4: '#7fa846', dirt: '#a98d64', dirt2: '#8f7753' };
/** Which painted ground a material set uses: its style's, or the Realistic one. */
export const groundIndex = mats => mats.real ? 3 : mats.si;
export function paintedGround(si) { return GROUND[si] || finish(paintedGroundSteps(si)); }
/** paintedGround as a generator that stops every few rows and strokes (see core/steps.js); nothing to do if it is painted. */
export function* paintedGroundSteps(si) {
  if (GROUND[si]) return GROUND[si];
  const real = si === 3, c = mkCanvas(GS, GS), g = c.getContext('2d'), P = k => (real && REAL_GROUND[k]) || PAL[k][real ? 2 : si], ink = si === 0, soft = si === 1;
  let k = 1; const r = () => hash(k++ * 0.731, 4.2), rr = (a, b) => a + r() * (b - a);
  g.fillStyle = P('g1'); g.fillRect(0, 0, GS, GS);
  const blob = (x, y, rad, col, a) => {
    g.globalAlpha = a; g.fillStyle = col; g.beginPath(); const n = 14, ph = r() * 9;
    for (let i = 0; i <= n; i++) { const an = i / n * 6.2832, q = rad * (0.72 + 0.4 * vnoise(Math.cos(an) * 1.3 + ph, Math.sin(an) * 1.3 + ph)); const px = x + Math.cos(an) * q * 1.25, py = y + Math.sin(an) * q * 0.8; i ? g.lineTo(px, py) : g.moveTo(px, py); }
    g.fill(); g.globalAlpha = 1;
  };
  for (let i = 0; i < 420; i++) {
    const x = rr(0, GS), y = rr(0, GS), t = r(), col = t < 0.42 ? P('g2') : t < 0.72 ? P('g3') : P('g4'), rad = rr(30, 150);
    if (ink) blob(x, y, rad, col, 1);
    else if (soft) { const gr = g.createRadialGradient(x, y, 0, x, y, rad * 1.5); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = 0.6; g.fillStyle = gr; g.save(); g.beginPath(); g.arc(x, y, rad * 1.5, 0, 7); g.clip(); g.fillRect(x - rad * 2, y - rad * 2, rad * 4, rad * 4); g.restore(); g.globalAlpha = 1; }
    else { blob(x, y, rad, col, 0.4); blob(x + rr(-40, 40), y + rr(-30, 30), rad * 0.6, col, 0.35); blob(x + rr(-60, 60), y + rr(-40, 40), rad * 0.4, col, 0.3); }
    if (i % 60 === 59) yield;
  }
  // bare earth from the yard mask
  const small = mkCanvas(NX, NZ), sg = small.getContext('2d'), sd = sg.createImageData(NX, NZ);
  for (let i = 0; i < NX * NZ; i++) sd.data[i * 4 + 3] = Math.round(YARD[i] * 255);
  sg.putImageData(sd, 0, 0);
  const mk = mkCanvas(GS, GS), mg = mk.getContext('2d', { willReadFrequently: true }); mg.imageSmoothingQuality = 'high'; mg.drawImage(small, 0, 0, GS, GS);
  const md = mg.getImageData(0, 0, GS, GS), dc = new THREE.Color(P('dirt')), d2 = new THREE.Color(P('dirt2'));
  const toB = v => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055));
  const c1 = [toB(dc.r), toB(dc.g), toB(dc.b)], c2 = [toB(d2.r), toB(d2.g), toB(d2.b)], NQ = GS / 4, NN = new Float32Array(NQ * NQ), N2 = new Float32Array(NQ * NQ), earth = new Uint8Array(NQ * NQ);
  yield;
  for (let j = 0; j < NQ; j++, j % 64 || (yield)) for (let i = 0; i < NQ; i++) { NN[j * NQ + i] = fbm(i * 0.045, j * 0.045); N2[j * NQ + i] = fbm(i * 0.012 + 40, j * 0.012); }
  for (let j = 0; j < GS; j++, j % 128 || (yield)) for (let i = 0; i < GS; i++) {
    const q = (j * GS + i) * 4, nk = (j >> 2) * NQ + (i >> 2); let a = md.data[q + 3] / 255 + (NN[nk] - 0.5) * 0.45;
    a = ink ? (a > 0.5 ? 1 : 0) : soft ? sstep(0.25, 0.75, a) : sstep(0.4, 0.6, a) * 0.92;
    earth[nk] = a * 255;
    const u = ink ? (N2[nk] > 0.56 ? 1 : 0) : sstep(0.45, 0.65, N2[nk]);
    md.data[q] = c1[0] + (c2[0] - c1[0]) * u; md.data[q + 1] = c1[1] + (c2[1] - c1[1]) * u; md.data[q + 2] = c1[2] + (c2[2] - c1[2]) * u; md.data[q + 3] = a * 255;
  }
  mg.putImageData(md, 0, 0); g.drawImage(mk, 0, 0); yield;
  // the street: a dirt verge, the tarmac, two worn wheel tracks
  { const line = (w, col, a, off) => {
      g.globalAlpha = a; g.strokeStyle = col; g.lineWidth = w * GPX; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath();
      ROADP.forEach((q, n) => { const o = ROADP[Math.max(0, n - 1)], e = ROADP[Math.min(ROADP.length - 1, n + 1)], l = Math.hypot(e[0] - o[0], e[1] - o[1]) || 1, px = (q[0] - (e[1] - o[1]) / l * off - TX0) * GPX, py = (q[1] + (e[0] - o[0]) / l * off - TZ0) * GPZ; n ? g.lineTo(px, py) : g.moveTo(px, py); });
      g.stroke();
    };
    line(ROADW * 2 + 0.5, P('dirt2'), ink ? 1 : 0.8, 0); line(ROADW * 2, P('road'), ink ? 1 : 0.95, 0); for (const o of [-0.8, 0.8]) line(0.42, P('road2'), ink ? 1 : 0.55, o); g.globalAlpha = 1; }
  yield;
  const base = g.getImageData(0, 0, GS, GS).data;                      // grass tufts take their colour from here
  yield;
  // drawn marks on top: grass strokes on the meadow, pebbles on the bare earth
  const W2C = (x, z) => [(x - TX0) * GPX, (z - TZ0) * GPZ];
  g.lineCap = 'round';
  for (let i = 0; i < (real ? 0 : ink ? 16000 : soft ? 5000 : 22000); i++) {
    const x = rr(TX0, TX1), z = rr(TZ0, TZ1), y = yardAt(x, z), [px, py] = W2C(x, z);
    if (y < 0.35) {
      const t = r(); g.strokeStyle = ink ? (t < 0.6 ? P('g2') : 'rgba(27,24,48,0.55)') : [P('g2'), P('g3'), P('g4'), P('g1')][(t * 4) | 0];
      g.globalAlpha = ink ? 1 : soft ? 0.35 : 0.45; g.lineWidth = ink ? 2.2 : soft ? 3 : rr(3, 7);
      const h = ink ? rr(6, 12) : rr(8, 26); g.beginPath();
      if (ink) { g.moveTo(px - 3, py - h); g.lineTo(px, py); g.lineTo(px + 4, py - h * 0.8); } else { g.moveTo(px, py); g.lineTo(px + rr(-5, 5), py - h); }
      g.stroke();
    } else if (y > 0.6 && i % 7 === 0) {
      g.globalAlpha = ink ? 1 : 0.5; g.beginPath(); g.ellipse(px, py, rr(1.5, 3.6), rr(1.2, 2.6), r() * 3, 0, 7); g.fillStyle = ink ? P('dirt2') : P('rock'); g.fill();
      if (ink) { g.strokeStyle = 'rgba(27,24,48,0.55)'; g.lineWidth = 1.1; g.stroke(); }
    }
    if (i % 2000 === 1999) yield;
  }
  g.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c); tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.userData.shared = true;
  return GROUND[si] = { tex, base, earth, NQ };
}
/** How bare the painted ground is at a site point: 0 meadow .. 1 bare earth, as it was painted. */
export function earthAt(si, x, z) {
  const { earth, NQ } = paintedGround(si), i = clamp(Math.round((x - TX0) * GPX / 4), 0, NQ - 1), j = clamp(Math.round((z - TZ0) * GPZ / 4), 0, NQ - 1);
  return earth[j * NQ + i] / 255;
}
/** The painted ground's colour at a site point (before the drawn marks), for grass tufts. */
export function groundColor(si, x, z, out = new THREE.Color()) {
  const base = paintedGround(si).base, i = clamp(Math.round((x - TX0) * GPX), 0, GS - 1), j = clamp(Math.round((z - TZ0) * GPZ), 0, GS - 1), q = (j * GS + i) * 4;
  return out.setRGB(base[q] / 255, base[q + 1] / 255, base[q + 2] / 255, THREE.SRGBColorSpace);
}

let EARTH = null;
function earthGround(map) {
  if (!EARTH) {
    const e = meadowEarth(), nm = e.normalMap.clone(), det = e.map.clone();
    for (const t of [nm, det]) { t.repeat.set((TX1 - TX0) * e.map.repeat.x, (TZ1 - TZ0) * e.map.repeat.y); t.needsUpdate = true; t.userData.shared = true; }
    EARTH = { nm, det: { value: det } };
  }
  const m = new THREE.MeshStandardMaterial({ map, roughness: 1, side: THREE.DoubleSide, normalMap: EARTH.nm, normalScale: new THREE.Vector2(0.9, 0.9) });
  m.onBeforeCompile = sh => {
    sh.uniforms.uEarth = EARTH.det;
    sh.fragmentShader = 'uniform sampler2D uEarth;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n  diffuseColor.rgb *= texture2D(uEarth, vNormalMapUv).rgb * 2.0;');
  };
  m.customProgramCacheKey = () => 'earth-ground';
  return m;
}

/**
 * A mesh of the site ground over [x0, x1] × [z0, z1] (site metres, snapped to the 0.5 m grid), with the painted map.
 * keep(x, z) decides per cell (default: all); skirt hangs the edge down by that many metres so it reads as a block.
 * design 'new' uses the new design's ground (pond, mound over the vaults).
 */
export function groundMesh(mats, { x0 = TX0, x1 = TX1, z0 = TZ0, z1 = TZ1, keep = null, skirt = 0, design = 'today' } = {}) {
  const H = heights(design);
  const i0 = clamp(Math.round((x0 - TX0) / DX), 0, NX - 1), i1 = clamp(Math.round((x1 - TX0) / DX), 0, NX - 1);
  const j0 = clamp(Math.round((z0 - TZ0) / DX), 0, NZ - 1), j1 = clamp(Math.round((z1 - TZ0) / DX), 0, NZ - 1);
  const w = i1 - i0 + 1, pos = [], uv = [], idx = [];
  const put = (x, y, z) => { pos.push(x, y, z); uv.push((x - TX0) / (TX1 - TX0), (z - TZ0) / (TZ1 - TZ0)); };
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) put(TX0 + i * DX, H[j * NX + i], TZ0 + j * DX);
  for (let j = 0; j < j1 - j0; j++) for (let i = 0; i < w - 1; i++) {
    if (keep && !keep(TX0 + (i0 + i + 0.5) * DX, TZ0 + (j0 + j + 0.5) * DX)) continue;
    const a = j * w + i, b = a + 1, c = a + w, d = c + 1; idx.push(a, c, b, b, c, d);
  }
  if (skirt > 0) {
    const h = j1 - j0 + 1, ring = [];
    for (let i = 0; i < w; i++) ring.push(i);
    for (let j = 1; j < h; j++) ring.push(j * w + w - 1);
    for (let i = w - 2; i >= 0; i--) ring.push((h - 1) * w + i);
    for (let j = h - 2; j >= 0; j--) ring.push(j * w);
    for (let r = 0; r < ring.length - 1; r++) {
      const A = ring[r], B = ring[r + 1], v = pos.length / 3;
      for (const q of [A, B]) put(pos[q * 3], pos[q * 3 + 1], pos[q * 3 + 2]);
      for (const q of [A, B]) put(pos[q * 3], pos[q * 3 + 1] - skirt, pos[q * 3 + 2]);
      idx.push(v, v + 2, v + 1, v + 1, v + 2, v + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  // in the Realistic style a matt lit surface, so the sky lights the ground in the shade too (a toon surface has only the sun there),
  // with the earth texture over the painted colours: its tone and its relief, repeating every 1.6 m
  const map = paintedGround(groundIndex(mats)).tex, mat = mats.real ? earthGround(map)
    : new THREE.MeshToonMaterial({ map, gradientMap: mats.get('white').gradientMap, side: THREE.DoubleSide });
  const m = new THREE.Mesh(g, mat);
  m.name = 'ground'; m.receiveShadow = true;
  return m;
}
