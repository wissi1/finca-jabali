import * as THREE from 'three';
import { makeRng, fbm, sstep } from '../../core/random.js';
import { hAt, yardAt, groundColor, groundIndex, RIV, riverNear, inSolid, TX0, TX1, TZ0, TZ1 } from './site.js';

// Grass tufts on the site: short meadow tufts, taller golden ones in patches and along the stream.
// Each tuft takes its colour from the painted ground under it, so the grass and the map agree in every style.

export function grassMaterial(mats, uTime, flat) {
  // a matt lit surface in the Realistic style (the sky lights it in the shade), a toon one in the drawn styles
  // and with no gloss: seen edge-on, as blades mostly are, a gloss would mirror the pale sky
  const m = mats.real ? new THREE.MeshPhysicalMaterial({ color: '#fff', roughness: 1, specularIntensity: 0, side: THREE.DoubleSide })
    : new THREE.MeshToonMaterial({ color: '#fff', gradientMap: mats.get('white').gradientMap, side: THREE.DoubleSide });
  m.onBeforeCompile = sh => {
    sh.uniforms.uTime = uTime; sh.uniforms.uFlat = { value: flat };
    sh.vertexShader = 'attribute float aTip; uniform float uTime; varying float vTip;\n' + sh.vertexShader.replace('#include <project_vertex>', `
      vTip = aTip; vec4 mvPosition = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        mvPosition = instanceMatrix * mvPosition;
      #endif
      vec4 wp = modelMatrix * mvPosition;
      float ph = wp.x * 0.31 + wp.z * 0.23;
      float sw = (sin(uTime * 1.6 + ph) + 0.5 * sin(uTime * 3.3 + ph * 1.9)) * 0.07 * aTip * aTip;
      mvPosition.x += sw; mvPosition.z += sw * 0.5;
      mvPosition = modelViewMatrix * mvPosition; gl_Position = projectionMatrix * mvPosition;`);
    sh.fragmentShader = 'uniform float uFlat; varying float vTip;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(mix(0.66, 1.14, vTip), mix(0.74, 1.08, step(0.5, vTip)), uFlat);')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);');
  };
  return m;
}

export function tuftGeo(rng, nb, h0, h1, w, spread) {
  const { rnd, R } = rng, pos = [], tip = [], nor = [];
  for (let b = 0; b < nb; b++) {
    const a = rnd() * 6.283, ox = R(-spread, spread), oz = R(-spread, spread), h = R(h0, h1), la = rnd() * 6.283, lean = R(0.08, 0.35) * h;
    const wx = Math.cos(a) * w / 2, wz = Math.sin(a) * w / 2, lx = Math.cos(la) * lean, lz = Math.sin(la) * lean;
    const P = [[ox - wx, 0, oz - wz], [ox + wx, 0, oz + wz], [ox + wx * 0.75 + lx * 0.3, h * 0.55, oz + wz * 0.75 + lz * 0.3], [ox - wx * 0.75 + lx * 0.3, h * 0.55, oz - wz * 0.75 + lz * 0.3], [ox + lx, h, oz + lz]], T = [0, 0, 0.55, 0.55, 1];
    for (const i of [0, 1, 2, 0, 2, 3, 3, 2, 4]) { pos.push(...P[i]); tip.push(T[i]); nor.push(0, 1, 0); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aTip', new THREE.Float32BufferAttribute(tip, 1));
  return g;
}

/**
 * Tufts within `radius` of `centre` (site metres). density 1 is the walkthrough's amount.
 * keep(x, z) can rule out more places; heightAt gives the ground (default today's). colorAt(x, z, out) gives the ground's colour
 * for a meadow that is not on the finca's site, tall(x, z) how high the grass stands (1: its own height). Returns a group; group.userData.update(t) moves the grass in the wind.
 */
export function grassTufts(mats, { centre = [12, 20], radius = 47, density = 1, seed = 1, keep = null, region = null, heightAt = hAt, colorAt = null, tall = null } = {}) {
  const site = !colorAt, rng = makeRng(seed * 4231), { rnd, R } = rng, CX = centre[0], CZ = centre[1];
  const inside = (x, z) => (!site || (x > TX0 + 1 && x < TX1 - 1 && z > TZ0 + 1 && z < TZ1 - 1)) && (!region || (x > region[0] && x < region[1] && z > region[2] && z < region[3]));
  const blocked = (x, z) => (site && (inSolid(x, z, 0.12) || (() => { const n = riverNear(x, z); return !!n && n.d < 0.25 + n.hw; })())) || (keep && !keep(x, z));
  const cells = new Map(), CELL = 12;
  const put = (x, z, s, kind) => { const key = kind + ':' + Math.floor(x / CELL) + ':' + Math.floor(z / CELL); let a = cells.get(key); if (!a) cells.set(key, a = { kind, pts: [] }); a.pts.push(x, z, s, R(0.86, 1.14)); };
  for (let i = 0; i < 82000 * density; i++) {
    const r = radius * Math.sqrt(rnd()), a = rnd() * 6.2832, x = CX + Math.cos(a) * r, z = CZ + Math.sin(a) * r;
    if (!inside(x, z) || rnd() < 0.7 * sstep(radius * 0.55, radius, r) || (site && yardAt(x, z) > 0.3 + rnd() * 0.3) || blocked(x, z)) continue;
    put(x, z, (0.75 + 0.7 * fbm(x * 0.16, z * 0.16)) * R(0.8, 1.25), 0);
  }
  for (let i = 0; i < 5200 * density; i++) {
    const r = radius * 0.94 * Math.sqrt(rnd()), a = rnd() * 6.2832, x = CX + Math.cos(a) * r, z = CZ + Math.sin(a) * r, n = fbm(x * 0.09 + 20, z * 0.09);
    if (!inside(x, z) || (site && yardAt(x, z) > 0.2) || blocked(x, z) || n < 0.52 || (tall && tall(x, z) < 0.8)) continue;
    put(x, z, R(0.8, 1.3), 1);
  }
  for (let i = 0; site && i < 4200 * density; i++) {
    const p = RIV[2 + (rnd() * (RIV.length - 4) | 0)], a = rnd() * 6.2832, d = p.hw + 0.3 + 1.6 * Math.pow(rnd(), 1.6), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
    if (!inside(x, z) || Math.hypot(x - CX, z - CZ) > radius || blocked(x, z) || yardAt(x, z) > 0.5) continue;
    put(x, z, R(0.85, 1.45), 1);
  }
  const geos = [[tuftGeo(rng, 3, 0.2, 0.44, 0.055, 0.13), tuftGeo(rng, 3, 0.2, 0.44, 0.055, 0.13), tuftGeo(rng, 3, 0.16, 0.5, 0.05, 0.15)], [tuftGeo(rng, 4, 0.55, 1.0, 0.06, 0.12), tuftGeo(rng, 4, 0.5, 0.9, 0.06, 0.16)]];
  const uTime = { value: 0 }, mat = grassMaterial(mats, uTime, mats.si === 0 ? 1 : 0), gold = mats.color('g3');
  const group = new THREE.Group(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
  let gi = 0, count = 0;
  for (const cell of cells.values()) {
    const n = cell.pts.length / 4, im = new THREE.InstancedMesh(geos[cell.kind][gi++ % geos[cell.kind].length], mat, n);
    for (let i = 0; i < n; i++) {
      const x = cell.pts[i * 4], z = cell.pts[i * 4 + 1], sc = cell.pts[i * 4 + 2];
      e.set(0, rnd() * 6.283, 0); im.setMatrixAt(i, m.compose(p.set(x, heightAt(x, z) - 0.02, z), q.setFromEuler(e), s.set(sc, sc * (tall ? tall(x, z) : 1), sc)));
      if (site) groundColor(groundIndex(mats), x, z, c); else colorAt(x, z, c); if (cell.kind === 1) c.lerp(gold, 0.75); im.setColorAt(i, c.multiplyScalar(cell.pts[i * 4 + 3]));
    }
    im.receiveShadow = true; im.userData.noOutline = true; im.userData.noAO = true; im.name = 'grass'; group.add(im); count += n;
  }
  group.userData.count = count;
  group.userData.update = t => { uTime.value = t; };
  return group;
}
