import * as THREE from 'three';
import { makeRng, vnoise } from '../../core/random.js';
import { tube, leafBlade } from '../../core/shapes.js';

// The potted plant in fine detail: a thrown terracotta pot with a rim collar, soil, and a clump of big pleated leaves
// on long stalks, the young ones upright in the middle and the old ones leaning out and bending over.

const mix = (a, b, t) => a + (b - a) * t;

/** The pot, 0.42 m high at size 1, turned from a profile. Returns the height and radius of the soil in it. */
function pot(B, s) {
  const P = [], add = (r, y) => P.push(new THREE.Vector2(r * s, y * s));
  add(0, 0); add(0.143, 0); add(0.151, 0.003); add(0.155, 0.011);                                                       // the foot
  for (let k = 1; k <= 8; k++) { const t = k / 8; add(0.155 + 0.058 * t + 0.010 * Math.sin(Math.PI * t), 0.011 + 0.314 * t); }   // the wall, a little bellied
  add(0.222, 0.327); add(0.236, 0.331); add(0.243, 0.338); add(0.246, 0.35);                                           // out under the collar
  add(0.249, 0.40); add(0.247, 0.411); add(0.241, 0.418); add(0.233, 0.42);                                            // the collar and its top edge
  add(0.222, 0.42); add(0.215, 0.417); add(0.211, 0.41); add(0.205, 0.33);                                             // the lip and down inside
  const seg = 56, g = new THREE.LatheGeometry(P, seg), uv = g.attributes.uv, len = [0];
  for (let j = 1; j < P.length; j++) len.push(len[j - 1] + P[j].distanceTo(P[j - 1]));
  // UVs in metres; the distance round is rounded to whole tiles of the clay texture (0.64 m) so it meets itself
  const round = Math.max(1, Math.round(2 * Math.PI * 0.2 * s / 0.64)) * 0.64;
  for (let i = 0; i <= seg; i++) for (let j = 0; j < P.length; j++) uv.setXY(i * P.length + j, i / seg * round, len[j]);
  B.geo('terracotta', g); g.dispose();

  const ys = 0.386 * s, rs = 0.2085 * s, d = new THREE.RingGeometry(0, rs, 40, 7).rotateX(-Math.PI / 2), p = d.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), e = 1 - Math.hypot(x, z) / rs;
    p.setY(i, ys + s * (0.012 * Math.sqrt(Math.max(0, e)) + 0.007 * e * (vnoise(x * 40 / s + 3, z * 40 / s) - 0.5) * 2)); d.attributes.uv.setXY(i, x, z);
  }
  d.computeVertexNormals();
  B.geo('soil', d); d.dispose();
  return { ys, rs };
}

/**
 * The plant of furniture.js's pottedPlant, built in detail. seed: which plant.
 * leaves counts the simple build's leaf blobs; real leaves are slimmer, so three grow here for every two of those.
 */
export function finePottedPlant(B, { size = 1, leaves = 9, seed = 7 } = {}) {
  const s = size, { R } = makeRng(seed * 977 + 13), { ys } = pot(B, s), n = Math.max(1, Math.round(leaves * 1.5));
  const M = new THREE.Matrix4(), T = new THREE.Matrix4(), Q = new THREE.Matrix4();
  for (let k = 0; k < n; k++) {
    const f = n > 1 ? k / (n - 1) : 0;                                                  // 0: the youngest, upright in the middle; 1: the oldest, leaning out
    const az = k * 2.39996 + R(-0.3, 0.3);
    const lean0 = 0.06 + 0.42 * f + R(-0.04, 0.06), lean1 = lean0 + 0.1 + 0.35 * f + R(0, 0.12), lean2 = Math.min(2.0, lean1 + 0.3 + 0.55 * f + R(-0.1, 0.2));
    const stalk = s * (0.34 - 0.12 * f + R(-0.06, 0.08)), len = s * (0.5 - 0.08 * f + R(-0.05, 0.05)), wid = len * R(0.42, 0.52);
    // the stalk in its own plane: up y, outward z
    const pts = [], m = 6, p = [0, ys - 0.01 * s, (0.012 + 0.022 * f) * s];
    for (let i = 0; i <= m; i++) { pts.push([...p]); const th = mix(lean0, lean1, (i + 0.5) / m); p[1] += stalk / m * Math.cos(th); p[2] += stalk / m * Math.sin(th); }
    const end = pts[m], r0 = 0.0075 * s, r1 = 0.0042 * s;
    M.makeRotationY(az);
    // the blade turns a little about the stalk and twists along its length
    T.makeTranslation(end[0], end[1], end[2]); Q.makeRotationAxis(new THREE.Vector3(0, Math.cos(lean1), Math.sin(lean1)), R(-0.5, 0.5));
    const MB = M.clone().multiply(T).multiply(Q);
    const blade = leafBlade({ length: len, width: wid, lean0: lean1, lean1: lean2, fold: R(0.22, 0.42), wave: R(0.03, 0.065), waves: R(2.2, 3.6), twist: R(-0.35, 0.35), phase: R(0, 6.28) });
    B.geo('leaf', blade, MB);
    // the midrib under the blade: the stalk running on toward the tip
    const sp = blade.userData.spine, last = Math.round((sp.length - 1) * 0.8), rib = [];
    for (let i = 0; i <= last; i += 3) { const [x, y, z, nx, ny, nz] = sp[i], o = mix(r1, 0.0012 * s, i / last) * 0.55; rib.push([x - nx * o, y - ny * o, z - nz * o]); }
    const g1 = tube(pts, [r0, r0 * 0.85, r1 * 1.15, r1], { radial: 7, per: 3 }), g2 = tube(rib, [r1, r1 * 0.6, 0.0012 * s], { radial: 5, per: 2 });
    B.geo('stem', g1, M); B.geo('stem', g2, MB); g1.dispose(); g2.dispose(); blade.dispose();
  }
  // a new leaf still rolled up, in the middle
  if (n >= 5) {
    const h = s * R(0.3, 0.42), g = tube([[0, ys - 0.01 * s, 0], [0.004 * s, ys + h * 0.4, -0.004 * s], [0.012 * s, ys + h * 0.8, 0.002 * s], [0.02 * s, ys + h, 0.008 * s]], [0.006 * s, 0.0075 * s, 0.005 * s, 0.0012 * s], { radial: 7, per: 4 });
    B.geo('stem', g, M.makeRotationY(R(0, 6.28))); g.dispose();
  }
}
