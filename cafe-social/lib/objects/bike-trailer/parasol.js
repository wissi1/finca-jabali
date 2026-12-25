import * as THREE from 'three';
import { Builder, isFine } from '../../core/builder.js';
import { clamp } from '../../core/random.js';

// The classic sun parasol in coloured panels. Its cloth and its ribs are worked out anew whenever it opens or folds, so it can
// stand open, lie furled on the trailer, or be anywhere in between.

const TAU = Math.PI * 2, GORES = 8, ALONG = 8, ACROSS = 6;      // panels; steps from the top to the edge, and across a panel
/** The panels' colours in order round the pole. */
export const PARASOL_COLOURS = {
  rainbow: ['redband', 'tentA', 'yellowtape', 'tentD', 'greenpaint', 'tentB', 'pickup', 'heather'],
  striped: ['redband', 'white', 'yellowtape', 'white', 'pickup', 'white', 'greenpaint', 'white'],
};
export const PARASOL = { rib: 1, top: 2.32, slide: 1.16, spike: 0.22 };      // metres: a rib; the height open; how far the upper pole slides in; the tip in the ground
const smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

/**
 * A parasol standing at the origin. userData.set(open, out) poses it: open 0 (furled) to 1, out 0 (the pole slid together, to
 * lie on the trailer) to 1. userData.flutter(t) moves the hem in the wind.
 */
export function parasol(mats, { colours = 'rainbow', fine = false } = {}) {
  const { rib, top, slide, spike } = PARASOL, root = new THREE.Group(), upper = new THREE.Group(), keys = PARASOL_COLOURS[colours]; root.add(upper);
  const still = (into, fn) => { const B = new Builder(); B.fine = fine; fn(B); B.build(into, mats); };
  still(root, B => { B.cyl('van', [0, -spike, 0], [0, 1.04, 0], 0.016, 0.016, fine ? 20 : 10, false); B.cyl('metal', [0, 1, 0], [0, 1.06, 0], 0.021, 0.021, 14, false); B.cyl('dark', [0.018, 1.03, 0], [0.045, 1.03, 0], 0.008, 0.012, 10, false); });
  still(upper, B => { B.cyl('van', [0, 0.92, 0], [0, top + 0.02, 0], 0.0125, 0.0125, fine ? 18 : 10, false); B.cyl('van', [0, top + 0.012, 0], [0, top + 0.035, 0], 0.032, 0.024, 16, false); B.ball('van', [0, top + 0.055, 0], 0.02, 0.026, 0.02, 2); });

  // the cloth: for every panel a sheet from the top to the edge and the hem hanging from it, drawn as two sides a hair apart
  const rows = ALONG + 3, cols = ACROSS + 1, per = rows * cols, n = GORES * per, HEM = 0.13;
  const pos = new Float32Array(n * 6), col = new Float32Array(n * 6), uv = new Float32Array(n * 4), idx = [], c = new THREE.Color();
  for (let g = 0; g < GORES; g++) {
    c.copy(mats.color(keys[g]));
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const k = g * per + i * cols + j; for (const o of [0, n]) { col.set([c.r, c.g, c.b], (k + o) * 3); uv.set([(j / ACROSS - 0.5) * 0.76 * Math.min(1, i / ALONG), i / ALONG], (k + o) * 2); } }
    for (let i = 0; i < rows - 1; i++) for (let j = 0; j < ACROSS; j++) { const a = g * per + i * cols + j, b = a + 1, d = a + cols, e = d + 1; idx.push(a, b, d, b, e, d); idx.push(a + n, d + n, b + n, b + n, d + n, e + n); }
  }
  const cloth = new THREE.BufferGeometry(); cloth.setAttribute('position', new THREE.BufferAttribute(pos, 3)); cloth.setAttribute('color', new THREE.BufferAttribute(col, 3)); cloth.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); cloth.setIndex(idx);
  const sheet = new THREE.Mesh(cloth, mats.get('suncloth', { vertexColors: true })); sheet.name = 'cloth'; sheet.castShadow = sheet.receiveShadow = true; sheet.frustumCulled = false; upper.add(sheet);

  // ribs under the seams and the stretchers that hold them up, as thin square rods in one mesh
  const rods = GORES * (ALONG + 1), wire = new Float32Array(rods * 24), wi = []; for (let r = 0; r < rods; r++) for (let k = 0; k < 4; k++) { const a = r * 8 + k, b = r * 8 + (k + 1) % 4; wi.push(a, b, a + 4, b, b + 4, a + 4); }
  const ribs = new THREE.BufferGeometry(); ribs.setAttribute('position', new THREE.BufferAttribute(wire, 3)); ribs.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(rods * 16), 2)); ribs.setIndex(wi);
  const frame = new THREE.Mesh(ribs, mats.get('metal')); frame.name = 'ribs'; frame.castShadow = true; frame.frustumCulled = false; upper.add(frame);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), s = new THREE.Vector3(), u = new THREE.Vector3();
  const rod = (r, p, q, w) => { a.fromArray(p); b.fromArray(q); d.subVectors(b, a).normalize(); s.set(-d.z, 0, d.x); if (s.lengthSq() < 1e-6) s.set(1, 0, 0); s.normalize(); u.crossVectors(d, s); for (let k = 0; k < 4; k++) { const x = w * Math.cos((k + 0.5) * TAU / 4), y = w * Math.sin((k + 0.5) * TAU / 4); for (const [m, e] of [[a, 0], [b, 12]]) for (let i = 0; i < 3; i++) wire[r * 24 + e + k * 3 + i] = m.getComponent(i) + s.getComponent(i) * x + u.getComponent(i) * y; } };

  let open = -1, blow = 0, prof = [];
  const lay = () => {
    const at = (r, y, ang) => [r * Math.cos(ang), y, r * Math.sin(ang)];
    for (let g = 0; g < GORES; g++) for (let i = 0; i < rows; i++) {
      const [r, y] = prof[Math.min(i, ALONG)], f = i / ALONG, low = Math.max(0, i - ALONG) / 2, A0 = g / GORES * TAU, A1 = (g + 1) / GORES * TAU, p = at(r, 0, A0), q = at(r, 0, A1), slack = (1 - open) * Math.min(1, f * 2);
      for (let j = 0; j < cols; j++) {
        const t = j / ACROSS, k = (g * per + i * cols + j) * 3, hump = Math.sin(Math.PI * t), mid = A0 + (A1 - A0) * (0.5 + (t - 0.5) * (1 - 0.35 * slack)), out = slack * (0.034 * hump + 0.012) + low * open * (0.012 + 0.016 * Math.sin(blow * 2.1 + g * 1.9 + t * 5) + 0.01 * Math.sin(blow * 3.7 + g));
        const x = p[0] + (q[0] - p[0]) * t + Math.cos(mid) * out, z = p[2] + (q[2] - p[2]) * t + Math.sin(mid) * out, yy = y - 0.016 * open * hump * f - low * HEM * (0.62 + 0.38 * Math.abs(Math.sin(Math.PI * 2 * t))), l = Math.hypot(x, z) || 1, inward = 0.0025;
        pos[k] = x; pos[k + 1] = yy; pos[k + 2] = z;
        const m = k + n * 3; pos[m] = x - x / l * inward * (low ? 1 : 0.4); pos[m + 1] = yy - (low ? 0 : inward); pos[m + 2] = z - z / l * inward * (low ? 1 : 0.4);
      }
    }
    cloth.attributes.position.needsUpdate = true;
  };
  const set = (o = 1, out = 1) => {
    upper.position.y = -slide * (1 - out); o = clamp(o, 0, 1); if (Math.abs(o - open) < 1e-4) return; open = o;
    // a rib: it hangs along the pole when furled and arches out when open
    let r = 0.02, y = top; prof = [[r, y]]; for (let i = 1; i <= ALONG; i++) { const f = (i - 0.5) / ALONG, ang = 0.03 + (1.46 - 0.5 * f * f - 0.03) * smooth(open * 1.02), l = rib / ALONG; r += Math.sin(ang) * l; y -= Math.cos(ang) * l; prof.push([r, y]); }
    lay(); cloth.computeVertexNormals();
    const half = ALONG / 2, [hr, hy] = prof[half], run = hy - Math.sqrt(Math.max(0, 0.46 * 0.46 - hr * hr)); let k = 0;
    for (let g = 0; g < GORES; g++) { const an = g / GORES * TAU, P = ([q, v], dy = 0.006) => [q * Math.cos(an), v - dy, q * Math.sin(an)]; for (let i = 0; i < ALONG; i++) rod(k++, P(prof[i]), P(prof[i + 1]), 0.0042); rod(k++, P([0.016, run], 0), P([hr, hy], 0.012), 0.0036); }
    ribs.attributes.position.needsUpdate = true; ribs.computeVertexNormals();
  };
  set(1, 1);
  Object.assign(root.userData, { set, flutter(t) { if (open < 0.3) return; blow = t; lay(); } });
  return root;
}

export default {
  id: 'parasol', name: 'Parasol', category: 'Mobile café',
  description: 'The classic sun parasol in coloured panels, about 1.9 m across and 2.3 m high, on a pole of two lengths with a tip that goes into the ground. It folds: furled and slid together it is about 1.4 m long and lies beside the stools on the trailer.',
  params: {
    colours: { value: 'rainbow', options: Object.keys(PARASOL_COLOURS), label: 'Colours' },
    open: { value: 1, min: 0, max: 1, step: 0.01, label: 'Open' },
    pole: { value: 1, min: 0, max: 1, step: 0.01, label: 'Pole pulled out' },
    lean: { value: 8, min: 0, max: 30, step: 1, label: 'Leaning (°)' },
  },
  create(p, { mats, detail }) {
    const g = new THREE.Group(), o = parasol(mats, { colours: p.colours, fine: isFine(mats, detail) }); g.add(o); o.rotation.z = -p.lean * Math.PI / 180;
    o.userData.set(p.open, p.pole); g.userData.update = t => o.userData.flutter(t); return g;
  },
};
