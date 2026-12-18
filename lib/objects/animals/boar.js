import * as THREE from 'three';
import { clamp } from '../../core/random.js';

// shared unit primitives, scaled per part
let G = null;
const geos = () => G || (G = shared({
  sph: new THREE.SphereGeometry(1, 16, 12), cone: new THREE.ConeGeometry(1, 1, 8), cyl: new THREE.CylinderGeometry(1, 1, 1, 10),
  taper: new THREE.CylinderGeometry(0.6, 1, 1, 12), leg: new THREE.CylinderGeometry(1, 0.72, 1, 8),
}));
function shared(o) { Object.values(o).forEach(g => { g.userData.shared = true; }); return o; }

const _pv = new THREE.Vector3();
const pivot = (g, py, pz) => { _pv.set(0, py, pz).applyEuler(g.rotation); g.position.set(-_pv.x, py - _pv.y, pz - _pv.z); };

/** Builds the jabalí (or a striped piglet) and returns its rig: groups that the pose function moves. */
export function makeBoar(mats, { piglet = false } = {}) {
  const { sph, cone, cyl, taper, leg: legGeo } = geos(), M = k => mats.get(k);
  const root = new THREE.Group(), legs = [];
  const fur = M(piglet ? 'piglet' : 'boar'), dark = M('boarDark'), mid = M(piglet ? 'piglet' : 'boarMid'), belly = M(piglet ? 'stripe' : 'boarBelly'), black = M('black');
  const add = (geo, mat, s, p, r, parent) => {
    const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true;
    m.scale.set(...s); m.position.set(...p); if (r) m.rotation.set(...r); parent.add(m); return m;
  };
  // rollG turns the boar onto its back, sitG tips it back onto its rump, body bobs while walking
  const rollG = new THREE.Group(), sitG = new THREE.Group(), body = new THREE.Group(); root.add(rollG); rollG.add(sitG); sitG.add(body);
  // body: heavy shoulders, slimmer rump, lighter belly, round haunches
  add(sph, fur, [0.27, 0.33, 0.31], [0, 0.58, -0.19], 0, body);
  add(sph, fur, [0.255, 0.28, 0.42], [0, 0.53, 0.06], 0, body);
  add(sph, fur, [0.235, 0.25, 0.22], [0, 0.51, 0.31], 0, body);
  add(sph, belly, [0.19, 0.1, 0.34], [0, 0.33, 0.0], 0, body);
  for (const sx of [-1, 1]) add(sph, mid, [0.1, 0.19, 0.17], [sx * 0.165, 0.5, 0.27], 0, body);
  if (piglet) {
    for (const sx of [-0.16, -0.08, 0, 0.08, 0.16]) add(sph, M('stripe'), [0.026, 0.03, 0.27], [sx, 0.53 + 0.28 * Math.sqrt(1 - (sx / 0.255) ** 2) - 0.03, 0.06], [0, 0, -sx * 2.6], body);
  } else { // bristle ridge along the spine, tallest over the shoulders
    const top = z => z < -0.25 ? 0.86 + (z + 0.42) / 0.17 * 0.06 : z < -0.05 ? 0.92 - (z + 0.25) / 0.2 * 0.06 : z < 0.15 ? 0.86 - (z + 0.05) / 0.2 * 0.06 : 0.80 - (z - 0.15) / 0.15 * 0.03;
    for (let i = 0; i < 11; i++) { const z = -0.42 + i * 0.065, s = 1.25 - Math.abs(z + 0.22) * 1.1; add(cone, dark, [0.04, 0.13 * s, 0.065], [(i % 2 ? 0.012 : -0.012), top(z) + 0.035 * s, z], [0.4, 0, 0], body); }
  }
  // head: skull, heavy jowls, tapering snout with a pink disc, pointed ears, tusks, brows, blush
  const head = new THREE.Group(); head.position.set(0, 0.6, -0.47); body.add(head); if (piglet) head.scale.setScalar(1.18);
  add(sph, fur, [0.2, 0.21, 0.23], [0, 0.02, -0.02], 0, head);
  add(sph, fur, [0.17, 0.15, 0.18], [0, -0.07, -0.1], 0, head);
  add(taper, fur, [0.115, 0.26, 0.1], [0, -0.04, -0.27], [-Math.PI / 2, 0, 0], head);
  add(cyl, M('snout'), [0.078, 0.03, 0.07], [0, -0.04, -0.405], [Math.PI / 2, 0, 0], head);
  for (const sx of [-1, 1]) {
    add(sph, black, [0.014, 0.02, 0.01], [sx * 0.028, -0.04, -0.422], 0, head);
    add(sph, black, [0.026, 0.028, 0.024], [sx * 0.125, 0.07, -0.17], 0, head);
    add(sph, M('white'), [0.009, 0.009, 0.009], [sx * 0.14, 0.085, -0.188], 0, head);
    add(sph, M('blush'), [0.012, 0.045, 0.06], [sx * 0.168, -0.05, -0.1], 0, head);
    add(cone, dark, [0.055, 0.17, 0.035], [sx * 0.1, 0.21, 0.03], [-0.15, 0, -sx * 0.3], head);
    add(cone, M('snout'), [0.03, 0.1, 0.012], [sx * 0.1, 0.2, 0.0], [-0.15, 0, -sx * 0.3], head);
    if (!piglet) {
      add(cone, M('ivory'), [0.02, 0.085, 0.02], [sx * 0.085, -0.085, -0.3], [0.35, 0, -sx * 0.35], head);
      add(sph, dark, [0.05, 0.012, 0.022], [sx * 0.12, 0.112, -0.165], [0, 0, sx * 0.25], head);
      add(cone, dark, [0.022, 0.07, 0.022], [sx * 0.06, -0.19, -0.06], [Math.PI, 0, 0], head);
    }
  }
  if (!piglet) add(cone, dark, [0.022, 0.07, 0.022], [0, -0.2, -0.08], [Math.PI, 0, 0], head);
  // a straw to chew while sitting and chilling (shown only then)
  let straw = null;
  if (!piglet) {
    straw = new THREE.Group(); straw.position.set(0.07, -0.11, -0.27); straw.rotation.set(-1.1, 0, -0.6); straw.visible = false; head.add(straw); const sm = M('straw');
    add(cyl, sm, [0.012, 0.34, 0.012], [0, 0.17, 0], 0, straw); add(sph, sm, [0.024, 0.07, 0.024], [0, 0.37, 0], 0, straw); add(cone, sm, [0.016, 0.1, 0.005], [0.025, 0.27, 0], [0, 0, -0.6], straw);
  }
  // legs: tapered, dark hooves; front pair a little thicker
  let k = 0;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const leg = new THREE.Group(), w = sz < 0 ? 0.062 : 0.056; leg.position.set(sx * 0.15, 0.37, sz < 0 ? -0.22 : 0.27); body.add(leg);
    legs.push({ leg, ph: sx * sz > 0 ? 0 : Math.PI, front: sz < 0, k: k++ });
    add(legGeo, mid, [w, 0.32, w], [0, -0.16, 0], 0, leg); add(cyl, black, [w * 0.78, 0.06, w * 0.86], [0, -0.335, -0.005], 0, leg);
  }
  // curly tail with a tuft
  const tail = new THREE.Group(); tail.position.set(0, 0.66, 0.5); body.add(tail);
  add(cyl, dark, [0.016, 0.2, 0.016], [0, -0.1, 0], 0, tail); add(cone, dark, [0.04, 0.08, 0.04], [0, -0.23, 0], [Math.PI, 0, 0], tail);
  return { root, rollG, sitG, body, head, legs, tail, straw, piglet, phase: 0, sit: 0, roll: 0 };
}

/** Moves the rig for one frame. speed in m/s; sitT and rollT are targets 0..1 that the pose eases towards. */
export function poseBoar(b, t, dt, { speed = 0, sitT = 0, rollT = 0, scale = 1 } = {}) {
  const ease = 1 - Math.exp(-dt * (speed > 0.1 ? 12 : 3.2));
  b.sit += (sitT - b.sit) * ease; b.roll += (rollT - b.roll) * ease;
  b.phase += speed * dt * (4.2 / scale);
  const amp = clamp(speed / 2.2, 0, 1.25) * 0.55, walk = 1 - Math.max(b.sit, b.roll);
  for (const L of b.legs) L.leg.rotation.x = Math.sin(b.phase + L.ph) * amp * walk + (L.front ? -0.5 : 1.07) * b.sit + Math.sin(t * 9 + L.ph * 1.7 + L.k) * 0.45 * b.roll;
  b.tail.rotation.set(0.6, 0, Math.sin(t * (6.5 + 6 * b.roll) + scale * 9) * 0.5);
  b.body.position.y = Math.abs(Math.sin(b.phase)) * 0.03 * amp * walk + Math.sin(t * 1.6) * 0.006 * b.sit;
  b.head.rotation.x = speed < 0.1 ? (0.28 + Math.sin(t * 1.3 + scale * 20) * 0.22) * walk - 0.25 * b.sit + 0.35 * b.roll : 0.05;
  b.head.rotation.y = Math.sin(t * 0.7 + scale * 5) * 0.25 * b.sit;
  if (b.straw) { b.straw.visible = b.sit > 0.4; b.straw.rotation.y = Math.sin(t * 2.6) * 0.18; }
  b.sitG.rotation.x = 0.5 * b.sit; pivot(b.sitG, 0.3, 0.36); b.sitG.position.y -= 0.29 * b.sit;
  b.rollG.rotation.z = b.roll * (Math.PI + Math.sin(t * 4.5) * 0.3); pivot(b.rollG, 0.46, 0); b.rollG.position.y -= 0.2 * Math.sin(Math.min(1, b.roll) * Math.PI);
}

export default {
  id: 'boar',
  name: 'Jabalí (wild boar)',
  category: 'Animals',
  description: 'The walkthrough\'s hero: built from scaled spheres and cones, with a walk cycle, sitting with a straw, and rolling on its back.',
  params: {
    piglet: { value: false, label: 'Piglet' },
    scale: { value: 1.15, min: 0.3, max: 2.5, step: 0.05, label: 'Scale' },
    action: { value: 'walk', options: ['stand', 'walk', 'run', 'sit', 'roll'], label: 'Action' },
  },
  create(p, { mats }) {
    const b = makeBoar(mats, { piglet: p.piglet });
    b.root.scale.setScalar(p.scale);
    const speed = { stand: 0, walk: 1.4, run: 3.2, sit: 0, roll: 0 }[p.action];
    const sitT = p.action === 'sit' ? 1 : 0, rollT = p.action === 'roll' && !p.piglet ? 1 : 0;
    poseBoar(b, 0, 0, { scale: p.scale });
    b.root.userData.update = (t, dt) => poseBoar(b, t, Math.min(dt, 0.1), { speed, sitT, rollT, scale: p.scale });
    b.root.userData.rig = b;
    return b.root;
  },
};
