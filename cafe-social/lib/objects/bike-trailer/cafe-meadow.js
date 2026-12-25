import * as THREE from 'three';
import { Builder, isFine } from '../../core/builder.js';
import { daylight, TIMES } from '../../core/daylight.js';
import { foliageMesh, flowerMesh } from '../../core/foliage.js';
import { makeRng, fbm, sstep, clamp } from '../../core/random.js';
import { tube } from '../../core/shapes.js';
import { broadleafStand } from '../nature/broadleaf.js';
import { grassTufts } from '../terrain/grass.js';
import { meadow, plantInstances } from '../terrain/meadow.js';
import cafe from './cafe-long-table.js';

// The café in a meadow under trees, by day, in the evening and at night. The meadow is mown where people walk and sit; lights
// hang from tree to tree over the table, paper lanterns in the oak, storm lanterns stand along the path. The scene brings the
// light it wants to be shown in (userData.light, see daylight.js) and the view to start with (userData.view).
//
// A page can lead it: userData.setTime(x) lights the place for any time from 0 (day) over 1 (evening) to 2 (night) and returns
// the light for the viewer to apply; with setTime(x, true) the lamps stay in the scene when they are out, so that nothing has to
// be compiled when they come on. userData.land is all but the café and its lamps, userData.cafe the café (its film: see there).

const MID = [0, 1.4], AWAY = 80, V = (x, y, z) => new THREE.Vector3(x, y, z);      // the middle of the clearing; how far the ground reaches
const away = (x, z) => Math.hypot(x - MID[0], z - MID[1]);
const heightAt = (x, z) => { const d = away(x, z); return (fbm(x * 0.045 + 3, z * 0.045 + 8) - 0.5) * 2.6 * sstep(5, 17, d) + 4 * sstep(22, 78, d); };
// the path the bicycle came along, from the front of the trailer out to the left
const pathX = z => -0.16 * Math.pow(Math.max(0, -z - 1.6), 1.45), onPath = (x, z) => z < -1 && z > -20 ? sstep(1.15, 0.55, Math.abs(x - pathX(z))) : 0;
const clearing = (x, z) => sstep(1.12, 0.86, Math.hypot((x - 0.1) / 2.9, (z - 1.3) / 4.4)), mown = (x, z) => Math.max(clearing(x, z), onPath(x, z));
// nothing grows where the crates, the pile of leaves and the stack of stools are put down, nor under the wheels
const BARE = [[0.64, 1.08, -0.84, -0.2], [-0.88, -0.44, -0.44, 0.2], [0.74, 1.66, -0.12, 0.82], [-1.33, -0.97, 0.32, 0.68], [-0.42, 0.42, -0.5, 0.46]], bare = (x, z) => BARE.some(([a, b, c, d]) => x > a && x < b && z > c && z < d);

// the trees round the clearing: the first is the oak that shades the table, the second and the pole carry the other ends of the lights
const TREES = [['oak', -6, 4, 0.74], ['lime', 4.6, 10.8, 0.68], ['birch', -10.4, -2.4, 0.8], ['birch', -11.6, -0.7, 0.66], ['oak', 1.5, 22, 0.9], ['lime', -16, 7.5, 0.9], ['birch', 11, 6, 0.8], ['oak', 13.5, 15, 0.9], ['birch', -14.2, 3.2, 0.75]], POLE = [3.1, 0.9];
const VIEW = [8.4, 2.3, -7.2, -0.35, 2.55, 1.75, 40], open = (x, z) => { const a = Math.atan2(z - VIEW[2], x - VIEW[0]); return a > 1.94 && a < 2.29; };      // from there the sky is left open between the oak and the lime
const LANTERNS = [[-1.25, 2.4, 2.4, 'tentA'], [-0.75, 2.0, 2.65, 'tentC'], [-0.15, 2.9, 2.35, 'redband'], [0.3, 1.9, 2.75, 'tentB'], [0.75, 2.7, 2.5, 'heather'], [-1.75, 2.2, 2.7, 'tentC'], [1.25, 2.2, 2.4, 'tentA']].map(([a, r, y, k]) => [-6 + r * Math.cos(a - 0.4), y, 4 + r * Math.sin(a - 0.4), k]);      // in the oak, on the side of the table

/** A paper lantern on its cord, hanging from the origin: 30 cm across, ribbed. */
function paperLantern(B, key, cord) {
  B.cyl('dark', [0, cord, 0], [0, 0, 0], 0.003, 0.003, 5); B.cyl('dark', [0, 0, 0], [0, -0.02, 0], 0.05, 0.05, 16, false); B.ball(key, [0, -0.135, 0], 0.15, 0.122, 0.15, 3); B.cyl('dark', [0, -0.25, 0], [0, -0.265, 0], 0.045, 0.045, 16, false);
  for (let i = -2; i <= 2; i++) { const r = 0.151 * Math.sqrt(1 - (i / 3.1) ** 2) + 0.001; B.geo('dark', new THREE.TorusGeometry(r, 0.0016, 5, 40), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, -0.135 + i * 0.039, 0)); }
  B.cyl('redband', [0, -0.265, 0], [0, -0.36, 0], 0.006, 0.013, 8);
}
/** A storm lantern standing on the ground, 30 cm high, a candle in it. */
function stormLantern(B, flame) {
  B.cyl('dark', [0, 0, 0], [0, 0.02, 0], 0.07, 0.066, 18, false); B.cyl('dark', [0, 0.2, 0], [0, 0.255, 0], 0.075, 0.02, 18, false); B.cyl('ivory', [0, 0.02, 0], [0, 0.085, 0], 0.03, 0.03, 14, false); B.ball(flame, [0, 0.108, 0], 0.011, 0.024, 0.011, 2);
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2, x = 0.06 * Math.cos(a), z = 0.06 * Math.sin(a); B.cyl('dark', [x, 0.02, z], [x, 0.2, z], 0.0035, 0.0035, 5); }
  B.geo('dark', new THREE.TorusGeometry(0.04, 0.003, 6, 24), new THREE.Matrix4().makeTranslation(0, 0.285, 0));
}

let GLOW = null;
/** A soft round spot of light, for the glow round a lamp. */
function glowTexture() {
  if (GLOW) return GLOW;
  const n = 64, a = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { const d = Math.hypot(i % n - 31.5, Math.floor(i / n) - 31.5) / 32, k = Math.max(0, 1 - d), v = 255 * (0.55 * k * k * k + 0.45 * Math.pow(k, 8)); a.set([v, v, v, 255], i * 4); }
  GLOW = new THREE.DataTexture(a, n, n); GLOW.magFilter = GLOW.minFilter = THREE.LinearFilter; GLOW.needsUpdate = true; return GLOW;
}
const points = (P, o) => { const m = new THREE.Points(new THREE.BufferGeometry().setFromPoints(P), new THREE.PointsMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, ...o })); m.frustumCulled = false; return m; };

export default {
  id: 'cafe-meadow', name: 'Café Social', category: 'Mobile café',
  description: 'The long table café in a meadow under trees, by day, in the evening and at night. The grass is mown where people walk and sit. Strings of lights run from the oak to the lime and to a pole, paper lanterns hang in the oak and storm lanterns stand along the path: they are lit in the evening, and at night they light the place, under the moon and the stars, with fireflies over the grass. Two parasols stand by the table.',
  params: {
    time: { value: 'evening', options: TIMES, label: 'Time of day' },
    film: { value: false, label: 'Play the café\'s film' },
    leaves: { value: 3, min: 1, max: 3, step: 1, label: 'Table leaves' },
    seats: { value: 8, min: 0, max: 8, step: 1, label: 'Stools' },
    parasols: { value: 2, min: 0, max: 2, step: 1, label: 'Parasols' },
    lights: { value: true, label: 'Lights and lanterns in the trees' },
    trees: { value: 44, min: 9, max: 90, step: 1, label: 'Trees' },
    grass: { value: 1, min: 0, max: 1.5, step: 0.05, label: 'Grass' },
    flowers: { value: 1, min: 0, max: 3, step: 0.1, label: 'Flowers' },
    seed: { value: 1, min: 1, max: 999, step: 1, label: 'Seed' },
  },
  lineup: false,
  create(p, { mats, detail }) {
    const root = new THREE.Group(), land = new THREE.Group(), fine = isFine(mats, detail), { rnd, R } = makeRng(p.seed * 523 + 9), light = daylight(mats.style.id, 'evening'), ups = [], tells = [];      // tells: what changes with the light, each f(light, l: how far the lamps are on, x: the time)
    land.userData.noBounds = true; root.add(land);
    const glow = new THREE.Group(); glow.userData.noBounds = true; root.add(glow);      // the light of the lamps
    const add = o => { land.add(o); if (o.userData.update) ups.push(o.userData.update); return o; };

    // what gives light: as the lamps come on it shows its colour whatever falls on it
    const shine = (key, k = 0) => {
      const m = mats.get(key === 'glow' ? 'ivory' : key, { name: `lamp ${key} ${k}` }), own = mats.color(key === 'glow' ? 'ivory' : key), hot = mats.color(key); if (tells.some(f => f.of === m)) return m;
      const tell = (light, l) => {
        const w = sstep(0, 0.35, l), K = k || 0.7 + 0.9 * l;
        if (mats.real) { if (key === 'glow') { m.color.set('#ece4d2').lerp(hot.set('#ffd9a0'), w); m.emissive.set('#ffb45a'); m.emissiveIntensity = 3 * w; } else { m.emissive.copy(hot); m.emissiveIntensity = K * w; } }
        else { m.color.copy(own).multiplyScalar(1 - w); m.emissive.copy(hot); m.emissiveIntensity = Math.min(1.15, K) * w; }
      };
      tell.of = m; tells.push(tell); return m;
    };
    const lamps = { get: key => key === 'glow' || /^(tent|heather|redband)/.test(key) ? shine(key) : mats.get(key) };
    const draw = fn => { const o = new THREE.Group(), B = new Builder(); B.fine = fine; fn(B); B.build(o, lamps); return o; };

    // ── the café
    const table = cafe.create({ ...Object.fromEntries(Object.entries(cafe.params).map(([k, s]) => [k, s.value])), play: p.film, leaves: p.leaves, seats: p.seats, parasols: p.parasols }, { mats, detail }); root.add(table); ups.push(table.userData.update);
    table.traverse(o => { if (o.isMesh && o.name === 'glow') o.material = shine('glow'); if (o.name === 'flames') o.children.forEach(m => { m.material = shine('water', 1.6); m.castShadow = false; }); });

    // ── the ground: rings, close together near the table, out to the foot of the hills
    const tone = (a, b, c) => (mats.real ? [a, b, c].map(h => new THREE.Color(h)) : ['g1', 'g2', 'g4'].map(k => mats.color(k))), [c1, c2, c3] = tone('#74893f', '#5a7433', '#8c974e'), worn = mats.real ? new THREE.Color('#8a7d52') : mats.color('dirt2');
    const colorAt = (x, z, out) => out.copy(c1).lerp(c2, sstep(0.42, 0.64, fbm(x * 0.13 + 4, z * 0.13))).lerp(c3, 0.8 * sstep(0.5, 0.7, fbm(x * 0.07 + 11, z * 0.07 + 5))).lerp(worn, 0.38 * mown(x, z) * (0.5 + fbm(x * 0.9, z * 0.9)));
    {
      const N = 128, rings = 74, pos = [], col = [], idx = [], c = new THREE.Color();
      for (let i = 0; i <= rings; i++) { const r = AWAY * Math.pow(i / rings, 1.7); for (let j = 0; j < N; j++) { const a = j / N * Math.PI * 2, x = MID[0] + Math.cos(a) * r, z = MID[1] + Math.sin(a) * r; pos.push(x, heightAt(x, z), z); colorAt(x, z, c); const k = mats.real ? 0.62 + 0.2 * sstep(16, 26, r) : 1; col.push(c.r * k, c.g * k, c.b * k); } }
      for (let i = 0; i < rings; i++) for (let j = 0; j < N; j++) { const a = i * N + j, b = i * N + (j + 1) % N; idx.push(a, b, a + N, b, b + N, a + N); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, mats.get('white', { vertexColors: true, ...(mats.real ? { roughness: 1 } : {}) })); m.name = 'ground'; m.receiveShadow = true; m.userData.noOutline = m.userData.noCrease = true; land.add(m);
    }

    // ── hills behind it in three rows, each paler than the last, with woods along the first
    {
      const N = 160, pos = [], col = [], idx = [], woods = [], rows = [[AWAY - 4, 26, 13, 'far1'], [135, 40, 27, 'far2'], [215, 60, 52, 'far2']], c = new THREE.Color(), haze = new THREE.Color(), tones = rows.map(([, , , key]) => mats.color(key).multiplyScalar(mats.real ? 0.6 : 1));
      const ridge = (i, a) => rows[i][2] * (0.35 + 1.1 * fbm(5 + 2.6 * Math.cos(a) + i * 9, 5 + 2.6 * Math.sin(a) + i * 5));
      rows.forEach(([r, deep], i) => {
        const v0 = pos.length / 3;
        for (let j = 0; j < N; j++) { const a = j / N * Math.PI * 2, h = ridge(i, a); for (let k = 0; k <= 5; k++) { const f = k / 5, d = r + deep * f; pos.push(Math.cos(a) * d, (i ? -2 : 3.2) + h * Math.sin(f * Math.PI / 2), Math.sin(a) * d); col.push(0, 0, 0); } }
        for (let j = 0; j < N; j++) for (let k = 0; k < 5; k++) { const a = v0 + j * 6 + k, b = v0 + (j + 1) % N * 6 + k; idx.push(a, b, a + 1, b, b + 1, a + 1); }
      });
      const lot = []; for (let k = 0; k < (fine ? 520 : 900); k++) { const a = R(0, 6.283); if (fbm(4 + 3 * Math.cos(a), 4 + 3 * Math.sin(a)) < 0.46) continue; const f = R(0.35, 1), s = fine ? R(2.4, 4.4) : R(1.5, 2.9), d = rows[0][0] + rows[0][1] * f; const x = Math.cos(a) * d, z = Math.sin(a) * d, y = 3.2 + ridge(0, a) * Math.sin(f * Math.PI / 2); if (fine) lot.push({ kind: k % 3 ? 'lime' : 'oak', x, y: y - 0.5, z, s: s * 0.24, yaw: a * 9, far: 2 }); else woods.push({ x, y: y + s * 0.6, z, sx: s, sy: s * R(1, 1.7), sz: s, rot: R(0, 6), key: rnd() < 0.4 ? 'leafPine' : 'far2', tone: R(0.8, 1.05) }); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, mats.get('white', { vertexColors: true, ...(mats.real ? { roughness: 1 } : {}) })), w = fine ? broadleafStand(mats, lot, { detail, seed: p.seed }) : foliageMesh(woods, mats); m.name = 'hills'; land.add(m, w);
      tells.push((light, l, x) => { if (mats.real) haze.setRGB(...light.horizon); else haze.set((light.sky || mats.style.sky)[2]); const at = geo.attributes.color, per = at.count / rows.length; tones.forEach((own, i) => { c.copy(own).lerp(haze, i * 0.16 * (1 - sstep(1, 2, x))); for (let v = 0; v < per; v++) at.setXYZ(i * per + v, c.r, c.g, c.b); }); at.needsUpdate = true; });
      for (const o of [m, w, ...w.children]) { o.castShadow = false; o.userData.noOutline = o.userData.noCrease = o.userData.noAO = true; }
    }

    // ── trees: the nine round the clearing, then more further out, none in front of the view
    const stand = TREES.map(([kind, x, z, s], i) => ({ kind, x, z, s, y: heightAt(x, z) - 0.05, yaw: i * 1.3 }));
    for (let n = 0; stand.length < p.trees && n < 4000; n++) {
      const a = R(0, 6.283), d = 19 + 50 * Math.pow(rnd(), 1.25), x = MID[0] + Math.cos(a) * d, z = MID[1] + Math.sin(a) * d; if (Math.abs(x - pathX(z)) < 4 && z < 0 || open(x, z) || fbm(x * 0.05 + 30, z * 0.05 + 2) < 0.42 || stand.some(q => Math.hypot(q.x - x, q.z - z) < 4.6)) continue;
      stand.push({ kind: ['oak', 'lime', 'lime', 'birch'][Math.floor(rnd() * 4)], x, z, y: heightAt(x, z) - 0.05, s: R(0.7, 1.15), yaw: R(0, 6.283), far: true });
    }
    const trees = add(broadleafStand(mats, stand, { detail, seed: p.seed }));
    // bushes at the feet of the trees and along the edge
    const bushes = []; for (let n = 0; bushes.length < 26 && n < 400; n++) { const a = R(0, 6.283), d = R(9, 24), x = MID[0] + Math.cos(a) * d, z = MID[1] + Math.sin(a) * d; if ((x > 1 && z < 2) || mown(x, z) > 0.05 || fbm(x * 0.12 + 7, z * 0.12) < 0.5) continue; bushes.push({ x, z, y: heightAt(x, z), s: R(0.7, 1.3), yaw: R(0, 6.283), tone: R(0.85, 1.1) }); }
    if (fine) { add(plantInstances(mats, 'shrub', bushes, { cast: true })); add(plantInstances(mats, 'fern', bushes.flatMap(q => [0, 1].map(i => ({ ...q, x: q.x + 1.1 * Math.cos(i * 2 + q.yaw), z: q.z + 1.1 * Math.sin(i * 2 + q.yaw), s: 0.9 }))).map(q => ({ ...q, y: heightAt(q.x, q.z) })))); }
    else if (bushes.length) land.add(foliageMesh(bushes.flatMap(q => [0, 1, 2].map(i => { const s = q.s * (0.62 - 0.1 * i), x = q.x + 0.6 * i * Math.cos(q.yaw + i * 2), z = q.z + 0.6 * i * Math.sin(q.yaw + i * 2); return { x, y: heightAt(x, z) + s * 0.45, z, sx: s * 1.2, sy: s * 0.85, sz: s * 1.2, rot: q.yaw, key: 'bush', tone: q.tone }; })), mats));

    // ── grass and flowers
    const keep = (x, z) => !bare(x, z) && !stand.slice(0, 9).some(q => Math.hypot(q.x - x, q.z - z) < 0.4) && rnd() > sstep(17, 25, away(x, z)), tall = (x, z) => (1.15 - 0.85 * mown(x, z)) * (1 - 0.42 * sstep(-2, 3, x - z) * sstep(16, 11, away(x, z)));      // grazed lower where one looks in from
    if (p.grass > 0) add(fine ? meadow(mats, { region: [-25, 25, -23.6, 26.4], heightAt, keep, density: p.grass * 0.9, budget: 130000, flowers: p.flowers * 1.3, colorAt, tall, seed: p.seed }) : grassTufts(mats, { centre: MID, radius: 34, density: p.grass * 0.5, heightAt, keep: (x, z) => !bare(x, z), colorAt, tall, seed: p.seed }));
    if (!fine && p.flowers > 0) {
      const dots = []; for (let n = 0; n < 5200 * p.flowers; n++) { const d = 1.5 + 24 * Math.sqrt(rnd()), a = R(0, 6.283), x = MID[0] + Math.cos(a) * d, z = MID[1] + Math.sin(a) * d, k = Math.floor(rnd() * 3); if (mown(x, z) > 0.2 || fbm(x * 0.16 + k * 17, z * 0.16 - k * 9) < 0.56) continue; dots.push({ x, y: heightAt(x, z) + R(0.2, 0.36) * tall(x, z), z, s: R(0.02, 0.042), key: ['daisy', 'gorse', 'heather'][k] }); }
      if (dots.length) land.add(flowerMesh(dots, mats));
    }

    // ── lights from tree to tree, lanterns in the oak and along the path
    const glows = [];
    if (p.lights) {
      const oak = trees.userData.trunkAt(0, 3.1), lime = trees.userData.trunkAt(1, 3.3), pole = V(POLE[0], 2.75, POLE[1]), bulbs = [], hang = LANTERNS.map(([x, y, z]) => V(x, y - 0.135, z)), stood = [];
      const tie = (t, to) => { const d = V(to.x - t.p.x, 0, to.z - t.p.z).normalize(); return t.p.clone().addScaledVector(d, t.r); };
      add(draw(B => {
        for (const [a, b, sag] of [[tie(oak, pole), pole, 0.42], [tie(oak, lime.p), tie(lime, oak.p), 0.6], [pole, tie(lime, pole), 0.5]]) {
          const f = t => a.clone().lerp(b, t).setY(a.y + (b.y - a.y) * t - sag * 4 * t * (1 - t)), w = tube(Array.from({ length: 25 }, (_, i) => f(i / 24).toArray()), [0.004], { radial: 5, per: 1 }), n = Math.round(a.distanceTo(b) / 0.5); B.geo('dark', w); w.dispose();
          for (let i = 1; i < n; i++) { const q = f(i / n); B.cyl('dark', [q.x, q.y, q.z], [q.x, q.y - 0.05, q.z], 0.013, 0.013, 8, false); B.ball('glow', [q.x, q.y - 0.085, q.z], 0.034, 0.042, 0.034, 2); bulbs.push(V(q.x, q.y - 0.085, q.z)); }
        }
        for (const t of [oak, lime]) for (let i = 0; i < 3; i++) B.geo('dark', new THREE.TorusGeometry(t.r + 0.012, 0.006, 6, 28), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(t.p.x, t.p.y - 0.02 * i, t.p.z));
        B.cyl('wood', [POLE[0], -0.3, POLE[1]], [POLE[0], 2.8, POLE[1]], 0.032, 0.024, 12, false); B.cyl('dark', [POLE[0], 2.72, POLE[1]], [POLE[0] + 1.3, 0.02, POLE[1] - 1.1], 0.004, 0.004, 5); B.cyl('metal', [POLE[0] + 1.27, 0.16, POLE[1] - 1.07], [POLE[0] + 1.33, -0.1, POLE[1] - 1.13], 0.008, 0.006, 6);
      }));
      LANTERNS.forEach(([x, y, z, key], i) => { const o = add(draw(B => paperLantern(B, key, 0.8 + 0.25 * (i % 3)))); o.position.set(x, y, z); ups.push(t => { o.rotation.z = 0.035 * Math.sin(t * 0.9 + i * 1.7); o.rotation.x = 0.03 * Math.sin(t * 0.7 + i); }); });
      const jar = draw(B => stormLantern(B, 'glow')); for (const [x, z] of [[pathX(-3) + 0.95, -3], [pathX(-4.6) - 0.95, -4.6], [pathX(-6.4) + 0.95, -6.4], [pathX(-8.4) - 0.95, -8.4], [2.15, 3.4], [-2.05, 0.1], [1.5, 5.1]]) { const o = jar.clone(); o.position.set(x, heightAt(x, z), z); o.rotation.y = x * 3; land.add(o); stood.push(V(x, heightAt(x, z) + 0.11, z)); }
      glows.push([bulbs, 1.0, '#ffc477', 0.55], [hang, 2.4, '#ff9a55', 0.5], [stood, 1.7, '#ffa95c', 0.6]);
    }

    // ── what the lamps throw on the place: the string over the table with shadows, the rest softly
    {
      const k = mats.real ? 1 : 0.9, spread = [], hazes = []; let on = 0;      // [light, its strength, whether it is part of the café's string]
      const lamp = (I, color, x, y, z, reach, string = false) => { const o = new THREE.PointLight(color, 0, reach, 1.7); o.position.set(x, y, z); glow.add(o); spread.push([o, I * k, string]); };
      const over = new THREE.SpotLight('#ffbe78', 0, 9, 1.22, 0.9, 1.6); over.position.set(-0.1, 2.5, 1.9); over.target.position.set(0, 0, 1.9); over.castShadow = true; over.shadow.mapSize.set(1024, 1024); over.shadow.camera.near = 0.3; over.shadow.bias = -0.001; over.shadow.normalBias = 0.01; over.shadow.radius = 3; glow.add(over, over.target); spread.push([over, 12 * k, true]);
      lamp(2.6, '#ffb56e', -0.1, 1.9, 0.75, 6, true);
      if (p.lights) { lamp(5.5, '#ff9c58', -3.9, 2.15, 3.1, 12); lamp(5, '#ffb56e', 0.4, 2.45, 7.2, 11); lamp(6.5, '#ffb56e', 2.3, 2.35, 0.9, 9); lamp(1.6, '#ffa050', pathX(-4) + 0.1, 0.55, -4, 6); }
      for (const [P, size, color, opacity] of glows) { const m = points(P, { map: glowTexture(), color, size, opacity: 0 }); land.add(m); hazes.push([m, opacity, false]); }
      if (table.userData.bulbs) { const m = points(table.userData.bulbs.map(q => q.clone().setY(q.y - 0.056)), { map: glowTexture(), color: '#ffc477', size: 0.75, opacity: 0 }); glow.add(m); hazes.push([m, 0.5, true]); }
      const shed = () => { const s = table.userData.lamps, w = sstep(0, 0.35, on) * (0.5 + 0.5 * on); for (const [o, I, string] of spread) o.intensity = I * on * (string ? s : 1); for (const [m, o, string] of hazes) { m.material.opacity = o * w * (string ? s : 1); m.visible = m.material.opacity > 0; } };
      tells.push((light, l) => { on = l; shed(); }); ups.push(shed);
    }

    // ── the sky: the sun and the moon, stars, clouds in the drawn styles
    {
      const flat = o => { o.userData.noOutline = o.userData.noCrease = o.userData.noAO = true; land.add(o); return o; };
      const body = (name, r, wide, color, bright) => {
        const c = new THREE.Color(color), disc = flat(new THREE.Mesh(new THREE.CircleGeometry(r, 48), new THREE.MeshBasicMaterial({ color: c.clone().multiplyScalar(mats.real ? bright : 1), fog: false }))), halo = flat(new THREE.Mesh(new THREE.PlaneGeometry(wide, wide), new THREE.MeshBasicMaterial({ map: glowTexture(), color: c, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })));
        disc.name = name; halo.name = 'halo'; return (at, shown, haze) => { disc.visible = shown; halo.visible = haze > 0; halo.material.opacity = haze; disc.position.set(...at).normalize().multiplyScalar(420); disc.lookAt(0, 0, 0); halo.position.copy(disc.position).multiplyScalar(1.03); halo.quaternion.copy(disc.quaternion); };
      };
      const sun = body('sun', 12, 220, daylight(mats.style.id, 'evening').disc, 5), moon = body('moon', 9, 120, daylight(mats.style.id, 'night').disc, 1.6);
      tells.push((light, l, x) => { sun(light.sunAt, x > 0.4 && x < 1.42, 0.5 * sstep(0.4, 1, x) * (1 - sstep(1.1, 1.42, x))); moon(light.moonAt, x > 1.42, 0.3 * sstep(1.5, 2, x)); });
      const dome = n => Array.from({ length: n }, () => { const a = R(0, 6.283), y = R(0.05, 1), r = Math.sqrt(1 - y * y); return V(Math.cos(a) * r, y, Math.sin(a) * r).multiplyScalar(560); });
      const stars = [[900, 2.4, 0.7], [260, 4, 0.9], [50, 7, 1]].map(([n, size, o]) => { const s = points(dome(n), { map: glowTexture(), color: '#dfe6ff', size: size * Math.min(2, globalThis.devicePixelRatio || 1), sizeAttenuation: false, opacity: o }); s.name = 'stars'; land.add(s); return [s, o]; });
      tells.push((light, l, x) => stars.forEach(([s, o]) => { s.material.opacity = o * sstep(1.35, 1.95, x); s.visible = s.material.opacity > 0; }));
      if (!mats.real) {
        const near = [], wide = [], far = V(...light.sunAt); for (let i = 0; i < 9; i++) { const a = i * 0.7 + R(-0.2, 0.2), d = R(300, 380), y = R(62, 130), w = R(14, 24), puffs = Math.cos(a - Math.atan2(far.z, far.x)) > 0.9 ? near : wide; for (let k = 0; k < 6; k++) { const u = (k - 2.5) * w * 0.75, s = w * (1 - 0.13 * Math.abs(k - 2.5)) * R(0.7, 1); puffs.push({ x: Math.cos(a) * d - Math.sin(a) * u, y: y + s * 0.35, z: Math.sin(a) * d + Math.cos(a) * u, sx: s, sy: s * 0.62, sz: s, rot: R(0, 6), key: 'cloud' }); } }
        for (const [puffs, from, to] of [[near, 0.5, 0.95], [wide, 1.1, 1.7]]) if (puffs.length) { const m = foliageMesh(puffs, mats); m.material = mats.get('white', { name: `clouds ${from}`, transparent: true }); m.castShadow = m.receiveShadow = false; m.name = 'clouds'; flat(m);
          // its depth is drawn first, so that a fading cloud stays one shape and its puffs do not show through one another
          const depth = flat(m.clone()); depth.material = new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true }); depth.renderOrder = 1; m.renderOrder = 2;
          ups.push(t => { m.rotation.y = depth.rotation.y = t * 0.0012; }); tells.push((light, l, x) => { m.material.opacity = 1 - sstep(from, to, x); m.visible = m.material.opacity > 0; depth.visible = m.visible && m.material.opacity < 1; }); }
      }
    }
    // fireflies over the long grass, each on a little round of its own, glimmering now and then
    {
      const n = 70, home = Array.from({ length: n }, () => { let x, z; do { const a = R(0, 6.283), d = R(3.4, 15); x = MID[0] + Math.cos(a) * d; z = MID[1] + Math.sin(a) * d; } while (mown(x, z) > 0.3); return { x, z, y: heightAt(x, z) + R(0.35, 1.7), a: R(0, 6.283), v: R(0.25, 0.6) }; });
      const m = points(home.map(q => V(q.x, q.y, q.z)), { map: glowTexture(), color: '#d8ff7a', size: 0.16, vertexColors: true }), at = m.geometry.attributes.position, col = new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3); m.geometry.setAttribute('color', col); m.name = 'fireflies'; land.add(m);
      tells.push((light, l, x) => { m.visible = l > 0; m.material.opacity = sstep(0.1, 0.5, l); m.geometry.setDrawRange(0, Math.round(24 + 46 * sstep(1, 2, x))); });
      ups.push(t => { if (!m.visible) return; home.forEach((q, i) => { const w = t * q.v + q.a; at.setXYZ(i, q.x + 0.7 * Math.sin(w) + 0.2 * Math.sin(w * 3.1), q.y + 0.22 * Math.sin(w * 1.7 + 1), q.z + 0.7 * Math.cos(w * 0.8)); const b = Math.pow(Math.max(0, Math.sin(t * (0.9 + q.v) + q.a * 5)), 3); col.setXYZ(i, b, b, b); }); at.needsUpdate = col.needsUpdate = true; });
    }

    const setTime = (time, keep = false) => {
      const x = typeof time === 'number' ? clamp(time, 0, 2) : TIMES.indexOf(time), light = { ...daylight(mats.style.id, x), reach: 13 }; root.userData.light = light;
      glow.visible = keep || light.lamps > 0; for (const f of tells) f(light, light.lamps, x); return light;
    };
    root.userData.update = (t, dt) => { for (const u of ups) u(t, dt); };
    root.userData.update(0, 0); setTime(p.time);
    Object.assign(root.userData, { ownGround: true, viewFar: 1300, view: VIEW, setTime, land, cafe: table });
    return root;
  },
};
