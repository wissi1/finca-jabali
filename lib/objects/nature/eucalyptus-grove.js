import * as THREE from 'three';
import { isFine } from '../../core/builder.js';
import { makeRng, fbm } from '../../core/random.js';
import eucalyptus from './eucalyptus.js';
import { eucalyptusForest } from './eucalyptus-fine.js';

// A stand of eucalyptus as they are planted in Galicia: close together, of different ages and shapes, the ground between
// them bare earth under leaves and shed bark.
export default {
  id: 'eucalyptus-grove',
  name: 'Eucalyptus grove',
  category: 'Nature',
  description: 'A stand of eucalyptus of different shapes and ages on a forest floor of leaves and shed bark. Detailed: leaves come loose in the gusts, flutter down and stay.',
  lineup: { trees: 5, size: 12 },
  params: {
    trees: { value: 22, min: 3, max: 80, step: 1, label: 'Trees' },
    size: { value: 30, min: 10, max: 80, step: 1, label: 'Size (m)' },
    variants: { value: 9, min: 1, max: 16, step: 1, label: 'Different trees' },
    falling: { value: 4, min: 0, max: 40, step: 1, label: 'Leaves falling a minute, each tree' },
    litter: { value: 420, min: 0, max: 900, step: 10, label: 'Leaves on the ground, each tree' },
    roll: { value: 0.5, min: 0, max: 2, step: 0.05, label: 'Rise and fall of the ground (m)' },
    seed: { value: 1, min: 1, max: 999, step: 1, label: 'Seed' },
  },
  create(p, { mats, detail }) {
    const { rnd, R } = makeRng(p.seed * 2741 + 3), g = new THREE.Group(), half = p.size / 2;
    const groundAt = (x, z) => (fbm(x * 0.06 + p.seed, z * 0.06) - 0.5) * 2 * p.roll;
    // places: scattered, none too close to another, thinning towards the edge
    const places = [];
    for (let tries = 0; places.length < p.trees && tries < p.trees * 60; tries++) {
      const a = R(0, 6.283), d = half * 0.92 * Math.sqrt(rnd()), x = Math.cos(a) * d, z = Math.sin(a) * d, gap = Math.max(1.1, p.size / Math.sqrt(p.trees) * 0.42);
      if (places.every(q => Math.hypot(q.x - x, q.z - z) > gap)) places.push({ x, z });
    }
    // the floor: earth, darker and lighter, in a disc that follows the ground
    const N = 56, pos = [], col = [], idx = [], c0 = mats.color('dirt2').lerp(mats.color('soil'), 0.45), c1 = mats.color('soil'), c2 = mats.real ? new THREE.Color('#8d7b62') : mats.color('dirt'), c = new THREE.Color();
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const x = (i / N - 0.5) * 2 * half * 1.15, z = (j / N - 0.5) * 2 * half * 1.15;
      pos.push(x, groundAt(x, z), z); c.copy(c0).lerp(c1, 0.2 + 0.6 * fbm(x * 0.35 + 9, z * 0.35)).lerp(c2, 0.55 * fbm(x * 0.9 + 3, z * 0.9 + 7)); col.push(c.r, c.g, c.b);
    }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const a = j * (N + 1) + i, cx = ((i + 0.5) / N - 0.5) * 2, cz = ((j + 0.5) / N - 0.5) * 2;
      if (cx * cx + cz * cz < 1) idx.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx); geo.computeVertexNormals();
    const floor = new THREE.Mesh(geo, mats.get('white', { vertexColors: true }));
    floor.name = 'forest floor'; floor.receiveShadow = true; g.add(floor);
    g.userData.ownGround = true;

    if (isFine(mats, detail)) {
      const forest = eucalyptusForest(mats, places, { groundAt, variants: p.variants, falling: p.falling, litter: p.litter, keep: 60, seed: p.seed });
      g.add(forest); g.userData.update = forest.userData.update;
    } else {
      const ups = [], simple = Object.fromEntries(Object.entries(eucalyptus.params).map(([k, v]) => [k, v.value]));
      for (const q of places) {
        const t = eucalyptus.create({ ...simple, height: R(11, 20), lean: R(0.2, 1.6), branches: Math.round(R(6, 11)), dark: rnd() < 0.3, seed: Math.floor(R(1, 900)) }, { mats, detail: 'simple' });
        t.position.set(q.x, groundAt(q.x, q.z), q.z); t.rotation.y = R(0, 6.283); g.add(t);
        if (t.userData.update) ups.push(t.userData.update);
      }
      g.userData.update = (t, dt) => ups.forEach(u => u(t, dt));
    }
    return g;
  },
};
