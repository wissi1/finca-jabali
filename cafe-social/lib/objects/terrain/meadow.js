import * as THREE from 'three';
import { makeRng, fbm, vnoise, sstep } from '../../core/random.js';
import { hAt, earthAt, groundColor, groundIndex, riverNear, inSolid, TX0, TX1, TZ0, TZ1 } from './site.js';
import { plantGeos, plantVariants } from '../nature/plant-shapes.js';
import { finish } from '../../core/steps.js';

// A meadow for the detailed build: the ground covered in clumps of grass blades, short where it is grazed and longer in
// patches, with dry blades among the green and tall stalks in seed standing over it. Each clump takes its colour from the
// painted ground under it, as the grass tufts of the simple build do.
//
// It is far more geometry than the tufts, so it is thinned with distance: the meadow lies in cells of 8 m, each cell draws
// fewer clumps the further it is from the eye (in a random order, so the thinning is even) and the blades that are left
// grow wider by the same measure, so the cover stays. Beyond LOD.swap metres a cell draws its blades as single triangles.

export const LOD = { near: 9, far: 70, least: 0.3, swap: 13 };
const CELL = 8, PER_M2 = 70;

/**
 * One clump as two geometries of the same blades: `hi` with curved blades, `lo` with a triangle per blade.
 * A blade's vertices lie on its midline; aSide is the way out to its edge (the shader widens it with distance), aTip runs
 * 0..1 up the blade, aTint is how dry it is. heads: the blades are thin stalks with a seed head at the top.
 */
function clumpGeos(rng, { blades, h0, h1, w, spread, lean, dry = 0.08, heads = false }) {
  const { rnd, R } = rng, B = [];
  for (let b = 0; b < blades; b++) {
    const a = rnd() * 6.283, la = rnd() * 6.283, h = R(h0, h1);
    B.push({ ox: R(-spread, spread), oz: R(-spread, spread), h, sx: Math.cos(a) * w / 2, sz: Math.sin(a) * w / 2, lx: Math.cos(la), lz: Math.sin(la), L: R(lean * 0.4, lean) * h, tint: heads ? 0.8 : rnd() < dry ? R(0.45, 0.9) : R(0, 0.12) });
  }
  const make = rows => {
    const pos = [], side = [], tip = [], tint = [], nor = [], idx = [];
    for (const q of B) {
      const v0 = pos.length / 3, nl = Math.hypot(1, 0.55), n = [q.lx * 0.55 / nl, 1 / nl, q.lz * 0.55 / nl];
      // rows: [t, width share]; the last one is the tip, a single vertex
      rows.forEach(([t, ws], r) => {
        const c = [q.ox + q.lx * q.L * t * t, q.h * t * (1 - 0.12 * t * (q.L / q.h)), q.oz + q.lz * q.L * t * t], last = r === rows.length - 1;
        for (const s of last ? [0] : [-1, 1]) { pos.push(...c); side.push(q.sx * ws * s, 0, q.sz * ws * s); tip.push(t); tint.push(heads ? (t > 0.74 ? 0.9 : 0.15 + 0.3 * t) : q.tint); nor.push(...n); }
      });
      for (let r = 0; r < rows.length - 2; r++) { const a = v0 + r * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
      const a = v0 + (rows.length - 2) * 2; idx.push(a, a + 1, a + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('aSide', new THREE.Float32BufferAttribute(side, 3));
    g.setAttribute('aTip', new THREE.Float32BufferAttribute(tip, 1));
    g.setAttribute('aTint', new THREE.Float32BufferAttribute(tint, 1));
    g.setIndex(idx);
    return g;
  };
  return heads ? { hi: make([[0, 1], [0.45, 0.8], [0.76, 0.7], [0.86, 3.4], [1, 0]]), lo: make([[0, 1.6], [0.8, 2.6], [1, 0]]) }
    : { hi: make([[0, 1], [0.4, 0.86], [0.74, 0.55], [1, 0]]), lo: make([[0, 1.25], [1, 0]]) };
}

/** The meadow's material: blades that sway, darker at the foot, widened with distance. uni holds its uniforms. */
export function meadowMaterial(mats, uni, opt = {}) {
  // in the Realistic style a matt surface with no gloss at all: seen edge-on, as blades mostly are, a gloss would mirror the pale sky
  const m = mats.real ? new THREE.MeshPhysicalMaterial({ color: '#fff', roughness: 1, specularIntensity: 0, side: THREE.DoubleSide, ...opt })
    : new THREE.MeshToonMaterial({ color: '#fff', gradientMap: mats.get('white').gradientMap, side: THREE.DoubleSide, ...opt });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = 'attribute float aTip; attribute float aTint; attribute vec3 aSide; uniform float uTime; uniform vec3 uLod; varying float vTip; varying float vTint;\n' + sh.vertexShader.replace('#include <project_vertex>', `
      vTip = aTip; vTint = aTint;
      mat4 meadowM = modelMatrix;
      #ifdef USE_INSTANCING
        meadowM = modelMatrix * instanceMatrix;
      #endif
      vec4 root = meadowM * vec4(0.0, 0.0, 0.0, 1.0);
      // fewer clumps are drawn far away (see LOD): the ones left grow wider, so the cover stays
      float kept = clamp(1.0 - (distance(root.xyz, cameraPosition) - uLod.x) / (uLod.y - uLod.x), uLod.z, 1.0);
      vec4 wp = meadowM * vec4(transformed + aSide * inversesqrt(kept), 1.0);
      float ph = root.x * 0.31 + root.z * 0.23, gust = 0.55 + 0.45 * sin(uTime * 0.45 + root.x * 0.07 - root.z * 0.05);
      float sw = (sin(uTime * 1.6 + ph) + 0.5 * sin(uTime * 3.3 + ph * 1.9)) * 0.13 * gust * (wp.y - root.y) * aTip;
      wp.x += sw; wp.z += sw * 0.5;
      vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;`);
    sh.fragmentShader = 'uniform float uFlat; uniform float uFoot; uniform float uTop; uniform vec3 uStraw; varying float vTip; varying float vTint;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.rgb = mix(diffuseColor.rgb, uStraw, vTint);
      diffuseColor.rgb *= mix(mix(uFoot, uTop, vTip), mix(0.74, 1.08, step(0.5, vTip)), uFlat);`)
      // one way up for both faces of a blade (a blade lit as the ground is, a little towards the way it leans)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);');
  };
  m.customProgramCacheKey = () => 'meadow';
  return m;
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _eye = new THREE.Vector3(), _mid = new THREE.Vector3();

/**
 * Draws one { hi, lo } shape at many places as an instanced mesh. P: [x, y, z, sxz, sy, yaw, r, g, b] each.
 * It draws the simpler shape beyond LOD.swap metres; thin: it also draws fewer of them with distance (P is put in a
 * random order by rnd, so the thinning is even).
 */
function instances(geo, mat, P, { thin = false, rnd = null, name = 'meadow', cast = false } = {}) {
  const n = P.length, im = new THREE.InstancedMesh(geo.hi, mat, n), centre = new THREE.Vector3();
  if (thin && rnd) for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)), t = P[i]; P[i] = P[j]; P[j] = t; }
  P.forEach(([x, y, z, sxz, sy, yaw, r, g, b], i) => {
    _e.set(0, yaw, 0); im.setMatrixAt(i, _m.compose(_p.set(x, y, z), _q.setFromEuler(_e), _s.set(sxz, sy, sxz))); im.setColorAt(i, _c.setRGB(r, g, b)); centre.add(_p);
  });
  centre.divideScalar(Math.max(1, n));
  im.onBeforeRender = (renderer, scene, camera) => {
    const d = Math.max(0, _eye.setFromMatrixPosition(camera.matrixWorld).distanceTo(_mid.copy(centre).applyMatrix4(im.matrixWorld)) - CELL * 0.6);
    if (thin) im.count = Math.max(1, Math.ceil(n * Math.min(1, Math.max(LOD.least, 1 - (d - LOD.near) / (LOD.far - LOD.near)))));
    im.geometry = d > LOD.swap ? geo.lo : geo.hi;
  };
  im.receiveShadow = true; im.castShadow = cast; im.userData.noOutline = true; im.userData.noCrease = true; im.userData.noAO = true; im.name = name;
  return im;
}

/**
 * The material the plants of plant-shapes.js are drawn with: the meadow's, in the colours of the shapes' own vertices.
 * uTime: { value } moves them in the wind.
 */
export function plantMaterial(mats, uTime) {
  return meadowMaterial(mats, { uTime, uFlat: { value: 0 }, uFoot: { value: 1 }, uTop: { value: 1 }, uStraw: { value: new THREE.Color('#fff') }, uLod: { value: new THREE.Vector3(LOD.near, LOD.far, LOD.least) } }, { vertexColors: true });
}

/**
 * Plants of one kind (see PLANT_KINDS) at places [{ x, y, z, s, yaw, tone }], through the kind's shapes in turn.
 * Returns a group; group.userData.update(t) moves them in the wind (unless a uTime is passed in to share). cast: they cast shadows.
 */
export function plantInstances(mats, kind, places, { uTime = null, mat = null, cast = false } = {}) {
  const own = !uTime; uTime = uTime || { value: 0 }; mat = mat || plantMaterial(mats, uTime);
  const group = new THREE.Group(), nv = plantVariants(kind), lists = Array.from({ length: nv }, () => []);
  places.forEach((q, i) => { const k = q.tone ?? 1, s = q.s ?? 1; lists[i % nv].push([q.x, q.y, q.z, s, s * (q.sy ?? 1), q.yaw ?? 0, k, k, k]); });
  lists.forEach((P, v) => { if (P.length) group.add(instances(plantGeos(mats, kind, v), mat, P, { name: kind, cast })); });
  if (own) group.userData.update = t => { uTime.value = t; };
  return group;
}

// The meadow's flowers and herbs: [kind, rate per square metre everywhere, rate inside its drifts, rate by the water]
const FLORA = [['buttercup', 0.4, 8, 0], ['daisy', 0.22, 5, 0], ['knapweed', 0.1, 2.6, 0], ['umbel', 0.05, 1.0, 0.3], ['dock', 0.02, 0.25, 0.8], ['fern', 0, 0, 1.4]];

/**
 * A meadow over region [x0, x1, z0, z1] (site metres). density 1 is a full meadow; keep(x, z) can rule out places;
 * heightAt gives the ground (default today's). Nothing grows on bare earth, in buildings, in the stream or on a face too
 * steep to hold it. budget caps the number of clumps: over a large region the clumps are fewer and bigger.
 * flowers: wildflowers and herbs among the grass (1 a flowering meadow, 0 none): buttercups, daisies and knapweed in drifts,
 * umbels, dock and ferns where it is wet: by the stream, and where wet(x, z) says so (0..1).
 * stones: [{ x, z, r }], stones lying in it: nothing grows through them, and round the foot of each the grass stands longer,
 * as it does where nothing grazes or mows it, so they lie in the meadow and not on it.
 * colorAt(x, z, out): the colour of the ground, for a meadow that is not on the finca's site; the site's edges, bare earth,
 * buildings and stream then play no part. tall(x, z): how high the grass stands, as a share of its own height (mown: 0.35).
 * Returns a group; group.userData.update(t) moves the grass in the wind.
 * meadowSteps is the same build as a generator that stops after every row (see core/steps.js).
 */
export function meadow(mats, opt) { return finish(meadowSteps(mats, opt)); }
export function* meadowSteps(mats, { region = [TX0, TX1, TZ0, TZ1], heightAt = hAt, keep = null, density = 1, seed = 1, budget = 150000, flowers = 1, wet = null, stones = [], colorAt = null, tall = null } = {}) {
  const rng = makeRng(seed * 7919 + 3), { rnd, R } = rng, gi = groundIndex(mats);
  const site = !colorAt, [x0, x1, z0, z1] = site ? [Math.max(region[0], TX0 + 1), Math.min(region[1], TX1 - 1), Math.max(region[2], TZ0 + 1), Math.min(region[3], TZ1 - 1)] : region;
  const ground = colorAt || ((x, z, out) => groundColor(gi, x, z, out));
  const want = PER_M2 * density, per = Math.min(want, budget / Math.max(1, (x1 - x0) * (z1 - z0))), fat = Math.min(2.2, Math.sqrt(want / per)), step = 1 / Math.sqrt(per);
  const steep = (x, z) => Math.abs(heightAt(x + 0.25, z) - heightAt(x - 0.25, z)) > 0.75 || Math.abs(heightAt(x, z + 0.25) - heightAt(x, z - 0.25)) > 0.75;
  const paved = (x, z) => { groundColor(gi, x, z, c); return Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b) < 0.035; };   // the street: grey
  const rocks = stones.filter(q => q.r > 0.1), inRock = (x, z) => rocks.some(q => Math.abs(q.x - x) < q.r && Math.abs(q.z - z) < q.r && Math.hypot(q.x - x, q.z - z) < q.r * 0.85);
  const onSite = (x, z) => !(earthAt(gi, x, z) > 0.3 + rnd() * 0.4) && !inRock(x, z) && !paved(x, z) && !inSolid(x, z, 0.12) && !(() => { const n = riverNear(x, z); return !!n && n.d < 0.25 + n.hw; })();
  const grows = (x, z) => (site ? onSite(x, z) : !inRock(x, z)) && (!keep || keep(x, z)) && !steep(x, z);
  const cells = new Map(), c = new THREE.Color();
  const put = (kind, x, z, sxz, sy, dry) => {
    const key = kind + ':' + Math.floor(x / CELL) + ':' + Math.floor(z / CELL); let a = cells.get(key); if (!a) cells.set(key, a = { kind, pts: [] });
    ground(x, z, c); if (tall) sy *= tall(x, z); if (mats.real) c.offsetHSL(0, 0.06, -0.02); const k = R(0.86, 1.2);
    a.pts.push([x, heightAt(x, z) - 0.015, z, sxz, sy, rnd() * 6.283, c.r * k * (1 + dry * 0.25), c.g * k, c.b * k * (1 - dry * 0.3)]);
  };
  for (let z = z0; z < z1; z += step, yield) for (let x = x0; x < x1; x += step) {
    const px = x + rnd() * step, pz = z + rnd() * step; if (!grows(px, pz)) continue;
    const lush = fbm(px * 0.16, pz * 0.16), long = sstep(0.48, 0.68, fbm(px * 0.09 + 20, pz * 0.09)), dry = sstep(0.55, 0.8, vnoise(px * 0.21 + 7, pz * 0.21 + 3));
    put(0, px, pz, fat * R(0.85, 1.2), (0.6 + 0.5 * lush + 0.7 * long) * R(0.8, 1.25), dry);
    if (rnd() < (0.002 + 0.02 * long * long) * fat * fat && (!tall || tall(px, pz) > 0.8)) put(1, px, pz, R(0.9, 1.2), R(0.8, 1.35), 0.5);   // stalks in seed, where the grass is long
  }
  // long grass round the foot of each stone, leaning in against it
  for (const q of rocks) for (let k = 0, n = Math.round(6.283 * q.r / 0.075); k < n; k++) {
    const a = (k + rnd()) / n * 6.283, d = q.r * R(0.88, 1.3), px = q.x + Math.cos(a) * d, pz = q.z + Math.sin(a) * d;
    if (px > x0 && px < x1 && pz > z0 && pz < z1 && grows(px, pz)) put(0, px, pz, R(0.9, 1.25), R(1.3, 2.1) * (0.8 + Math.min(0.5, q.r)), 0);
    if (k === n - 1) yield;
  }
  const kinds = [
    [0, 1, 2].map(() => clumpGeos(rng, { blades: 6, h0: 0.11, h1: 0.27, w: 0.02, spread: 0.085, lean: 0.55 })),
    [0, 1].map(() => clumpGeos(rng, { blades: 3, h0: 0.45, h1: 0.8, w: 0.007, spread: 0.06, lean: 0.3, heads: true })),
  ];
  const uTime = { value: 0 }, uni = { uTime, uFlat: { value: mats.si === 0 && !mats.real ? 1 : 0 }, uFoot: { value: mats.real ? 0.42 : 0.62 }, uTop: { value: mats.real ? 0.98 : 1.16 }, uStraw: { value: mats.color('g3').lerp(new THREE.Color('#d9c98a'), mats.real ? 0.6 : 0.2) }, uLod: { value: new THREE.Vector3(LOD.near, LOD.far, LOD.least) } };
  const mat = meadowMaterial(mats, uni), group = new THREE.Group();
  let count = 0, gk = 0;
  for (const cell of cells.values()) {
    group.add(instances(kinds[cell.kind][gk++ % kinds[cell.kind].length], mat, cell.pts, { thin: true, rnd, name: cell.kind ? 'seed grass' : 'meadow' })); count += cell.pts.length;
    if (gk % 16 === 0) yield;
  }
  // flowers and herbs among the grass: a few everywhere, most in drifts some metres across, and the wet-loving ones by the water
  if (flowers > 0) {
    const fs = 0.3, thin = per / want, pmat = plantMaterial(mats, uTime), beds = new Map();
    const damp = (x, z) => { const n = site && riverNear(x, z); return Math.max(n ? 1 - sstep(n.hw + 0.3, n.hw + 2.6, n.d) : 0, wet ? wet(x, z) : 0); };
    for (let z = z0; z < z1; z += fs, yield) for (let x = x0; x < x1; x += fs) {
      const px = x + rnd() * fs, pz = z + rnd() * fs, roll = rnd(); let acc = 0, w = -1;
      for (let k = 0; k < FLORA.length; k++) {
        const [kind, all, drift, wetRate] = FLORA[k];
        if (wetRate && w < 0) w = damp(px, pz);
        acc += (all + drift * sstep(0.52, 0.66, fbm(px * 0.12 + k * 17.3, pz * 0.12 - k * 9.1)) + (wetRate ? wetRate * w * w : 0)) * fs * fs * flowers * thin;
        if (roll >= acc) continue;
        if (grows(px, pz)) { const key = kind + ':' + Math.floor(px / CELL) + ':' + Math.floor(pz / CELL); let a = beds.get(key); if (!a) beds.set(key, a = { kind, pts: [] }); const s = R(0.8, 1.25) * (tall ? tall(px, pz) : 1), t = R(0.85, 1.15); a.pts.push([px, heightAt(px, pz) - 0.01, pz, s, s * R(0.9, 1.15), rnd() * 6.283, t, t, t]); }
        break;
      }
    }
    let v = 0;
    for (const bed of beds.values()) { group.add(instances(plantGeos(mats, bed.kind, v++ % plantVariants(bed.kind)), pmat, bed.pts, { thin: true, rnd, name: bed.kind })); count += bed.pts.length; if (v % 16 === 0) yield; }
  }
  group.userData.count = count;
  group.userData.update = t => { uTime.value = t; };
  return group;
}
