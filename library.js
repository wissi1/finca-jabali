// Library mode for the walkthrough: the Realistic style and the detailed builds, from the object library in ./lib
// (a copy of the library's lib/ folder; sync-lib.sh refreshes it from ../finca-jabali-three).
// #real for Realistic, #ink.fine for Ink detailed, -sauna / -new for the projects. Locally: python3 serve-local.py, then
// http://localhost:8650/finca-jabali/
//
// The library builds what it has: the ground, the stream with its stones, the grass or the meadow, the far land and sea, the house
// with its oven, walls and the ground round it, and in the new design the vaults, the relax room and the pond. The walkthrough keeps
// the rest (granary, carport, walls on the field, tents, vehicles, the jabalí family, gulls) and gives it the library's materials.
// In Detailed the trees are the library's too: eucalyptus of different shapes where the walkthrough's eucalyptus and pines stand,
// with leaves that fall and stay.
// The scene is drawn with the library's renderers: realisticRendering in Realistic, drawnRendering and outlines in the drawn styles.
//
// On a phone or tablet (W.LITE) the same scene is built lighter: a thinner meadow, trees that change to their far form sooner
// and carry fewer leaves, fewer flowers, no ambient occlusion and a smaller, less blurred shadow map. Both renderers blur the
// distance a little (W.SOFT, which follows the camera), so that far leaves and blades do not flicker.
import * as THREE from 'three';
import {
  build, defaults, createMaterials, realisticRendering, drawnRendering, addOutlines, STYLES, PAL, Builder, isFine,
  SITE_ORIGIN, hAt, hAtNew, groundMesh, streamSurface, streamStones, wetStones, meadow, grassTufts, farLand, plantInstances, makeRng, eucalyptusForest, mouldRadius,
} from './lib/index.js';
import { TX0, TX1, TZ0, TZ1 } from './lib/objects/terrain/site.js';
import pond, { pondMeadowKeep, pondWet } from './lib/objects/terrain/pond.js';

const HOUSE_GROUND = [-6, 25, 4, 28];

// Flower patches where the walkthrough's round bushes stand (the bushes give way in library mode): a mix of the library's
// wildflowers with a few ferns and dock leaves; where the bush was gorse, mostly yellow. [kind, share in a gorse patch, share elsewhere]
const PATCH = [['buttercup', 0.6, 0.22], ['daisy', 0.12, 0.32], ['knapweed', 0.14, 0.26], ['umbel', 0.06, 0.12], ['dock', 0.04, 0.04], ['fern', 0.04, 0.04]];
function flowerPatches(mats, W, heightAt, share = 1) {
  const { rnd, R } = makeRng(4243), places = Object.fromEntries(PATCH.map(([k]) => [k, []]));
  for (const b of W.BUSHES) {
    if (W.NEW && W.FOL.slice(b.f0, b.f1).some(f => f.hidNew)) continue;      // the new design dug that ground away
    const n = Math.round(R(90, 130) * share), rad = R(1.1, 1.6);
    for (let i = 0; i < n; i++) {
      let u = rnd(), kind = PATCH[PATCH.length - 1][0];
      for (const [k, g, o] of PATCH) { u -= b.gorse ? g : o; if (u < 0) { kind = k; break; } }
      const a = R(0, 6.283), d = rad * Math.sqrt(rnd()) * (kind === 'fern' || kind === 'dock' ? 0.6 : 1), x = b.x + Math.cos(a) * d, z = b.z + Math.sin(a) * d;
      places[kind].push({ x, y: heightAt(x, z) - 0.02, z, s: R(1.15, 1.6) * (1.15 - 0.3 * d / rad), yaw: R(0, 6.283), tone: R(0.85, 1.1) });
    }
  }
  const G = new THREE.Group(), uTime = { value: 0 };
  G.name = 'flower patches';
  for (const [k] of PATCH) if (places[k].length) G.add(plantInstances(mats, k, places[k], { uTime }));
  G.userData.update = t => { uTime.value = t; };
  return G;
}      // the house brings its own ground for this rectangle (finca-house, site: true)

/** The part of the finca the library builds, in the walkthrough's coordinates (the site's). */
function buildSite(mats, detail, NEW, W) {
  const G = new THREE.Group(), ups = [], O = SITE_ORIGIN, fine = isFine(mats, detail), lite = !!W.LITE;
  G.name = 'library';
  const inSite = o => { const w = new THREE.Group(); w.position.set(O[0], 0, O[1]); w.add(o); G.add(w); if (o.userData.update) ups.push(o.userData.update); return o; };
  const design = NEW ? 'new' : 'today', heightAt = NEW ? hAtNew : hAt;
  const face = (x, z) => NEW && x >= 26.38 && x <= 27.0 && z >= 10.3 && z <= 19.36;      // the vaults' end face
  const [hx0, hx1, hz0, hz1] = HOUSE_GROUND;
  G.add(groundMesh(mats, { keep: (x, z) => !(x > hx0 && x < hx1 && z > hz0 && z < hz1) && !face(x, z), skirt: 4, design }));
  inSite(build('finca-house', { design: NEW ? 'new (sauna & pond)' : 'today' }, mats, { detail }));
  let stones = [];
  if (NEW) {
    inSite(build('vaulted-cellar', { placement: 'in the site', cut: 3.6 }, mats, { detail }));
    const pd = pond.create(defaults(pond, { banks: false, placement: 'in the site' }), { mats, detail });
    pd.children[0].position.set(0, 0, 0); G.add(pd); ups.push(pd.userData.update); stones = pd.userData.stones || [];
  }
  const water = streamSurface(mats); G.add(water); ups.push(water.userData.update);
  const B = new Builder(); B.fine = fine; const film = mats.real && fine ? wetStones(B) : null;
  stones = [...stones, ...streamStones(B, { seed: 1 })]; B.build(G, mats); const fm = film?.(); if (fm) G.add(fm);
  // the wood: the library's eucalyptus where the walkthrough's trees stand, pines included (those the new design fells left out); little grows at their feet
  const eucs = fine ? W.EUCS.filter(e => !e.trunk.hid).map(e => ({ x: e.x, z: e.z, s: 0.82 + (e.H - 12) / 7 * 0.32 })) : [];
  const bare = (x, z) => { for (const e of eucs) { const d = Math.hypot(e.x - x, e.z - z); if (d < 3.2) return Math.abs(Math.sin(x * 127.1 + z * 311.7) * 43758.5453) % 1 > 0.08 + 0.92 * Math.pow(d / 3.2, 1.6); } return false; };
  const region = [TX0, TX1, TZ0, TZ1], pk = NEW ? pondMeadowKeep(stones) : null, keep = eucs.length ? (x, z) => (!pk || pk(x, z)) && !bare(x, z) : pk;
  const grass = fine ? meadow(mats, { region, density: lite ? 0.55 : 1, budget: lite ? 70000 : 150000, seed: 1, keep, heightAt, wet: NEW ? pondWet : null, stones })
    : grassTufts(mats, { centre: [12, 20], radius: 47, density: lite ? 0.35 : 0.5, seed: 1, region, keep, heightAt });
  G.add(grass); ups.push(grass.userData.update);
  const fl = flowerPatches(mats, W, heightAt, lite ? 0.55 : 1); G.add(fl); ups.push(fl.userData.update);
  if (fine) {
    const wood = eucalyptusForest(mats, eucs, { groundAt: heightAt, mould: true, seed: 3, ...(lite ? { swap: 14, litter: 80, falling: 2, keep: 16, variants: 6, density: 0.6 } : { swap: 30, litter: 170, falling: 3, keep: 30, variants: 10 }) });
    G.add(wood); ups.push(wood.userData.update);
  }
  G.add(farLand(mats, { sunk: 20 }));      // the site's ground covers all of it: no far land comes up through the stream's bed
  return { G, ups: ups.filter(Boolean), euc: fine };
}

const S = { key: '', mats: null, site: null, look: null, outlines: null, style: 0, swapped: new Map(), hidden: new Map() };
let W = null;

const disposeTree = o => o.traverse(m => { if ((m.isMesh || m.isPoints || m.isLine) && !m.geometry?.userData.shared) m.geometry?.dispose(); });

function hideWalkthrough() {
  const hide = o => { if (!S.hidden.has(o)) S.hidden.set(o, o.visible); o.visible = false; };
  W.world.traverse(o => { if (o.userData.libHide) hide(o); });
  [W.HOUSEG, W.OLDG, W.NEWG, W.OLDBK].forEach(hide);
  if (S.site?.euc) hide(W.EUCG);
  W.LIB.euc = !!S.site?.euc;
  if (S.style === 3) { hide(W.sky); hide(W.cloudMesh); }
}
function showWalkthrough() {
  S.hidden.forEach((v, o) => { o.visible = v; }); S.hidden.clear();
  W.OLDG.visible = !W.NEW; W.NEWG.visible = W.NEW; W.OLDBK.visible = !W.BACKON; W.HOUSEG.visible = true;
}
// the walkthrough's meshes keep their shapes and take the library's material for their palette key
function swapMaterials() {
  W.scene.traverse(o => {
    if (!o.isMesh || S.site?.G && isIn(o, S.site.G) || o.userData.hull) return;
    const k = o.material?.userData?.key;
    if (!k || !PAL[k]) return;
    if (!S.swapped.has(o)) S.swapped.set(o, o.material);
    o.material = S.mats.get(k);
  });
}
function restoreMaterials() { S.swapped.forEach((m, o) => { o.material = m; }); S.swapped.clear(); }
const isIn = (o, root) => { for (let p = o; p; p = p.parent) if (p === root) return true; return false; };

function dropLook() {
  S.outlines?.remove(); S.outlines = null;
  S.look?.dispose(); S.look = null;
  W.LIB.sty = null;
  const { renderer, sun } = W;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap; sun.shadow.map?.dispose(); sun.shadow.map = null;
  sun.shadow.radius = 1; sun.shadow.normalBias = 0.05; sun.shadow.bias = -0.0005;
}
function dropSite() {
  restoreMaterials(); showWalkthrough();
  if (S.site) { S.site.G.removeFromParent(); disposeTree(S.site.G); S.site = null; }
  W.LIB.euc = false;
  S.mats?.dispose(); S.mats = null; S.key = '';
}

function makeLook() {
  const { renderer, scene, camera, sun, hemi, sky, cloudMesh } = W, st = STYLES[S.style], lite = !!W.LITE;
  const soften = W.SOFT ? { ...W.SOFT, taps: lite ? 4 : 8 } : null;
  sky.userData.noOutline = true; cloudMesh.userData.noOutline = true;
  if (st.pbr) {
    S.look = realisticRendering(renderer, scene, camera, { style: st.id, occlusion: !lite, soften });
    S.look.setScale(8);
    sun.color.set(st.sunC); sun.intensity = st.sunI; hemi.intensity = 0;
    scene.fog.color.setRGB(...st.horizon); scene.fog.near = 40; scene.fog.far = 900;
    W.LIB.sty = { sun: st.sun, sunI: st.sunI };
    renderer.shadowMap.type = THREE.VSMShadowMap; sun.shadow.map?.dispose(); sun.shadow.map = null;
    sun.shadow.radius = lite ? 2.5 : 5; sun.shadow.blurSamples = lite ? 8 : 16; sun.shadow.normalBias = 0.003; sun.shadow.bias = -0.0002;
  } else {
    S.look = drawnRendering(renderer, scene, camera, { style: st.id, creases: true, soften });
    if (st.outline) { S.outlines = addOutlines(scene, { color: S.style === 2 ? '#4a3a34' : '#1b1830' }); }
  }
  resize();
}

// Every shader the new scene needs is compiled before its first frame is drawn (in the background, where the browser can):
// left to the first frames, each material would hold the picture up the moment it first comes into view.
async function warm() {
  const { renderer, scene, camera } = W, target = S.style === 3 ? S.look.composer?.readBuffer : S.look.target, was = renderer.getRenderTarget();
  if (!renderer.compileAsync) return;
  try {
    renderer.setRenderTarget(target || null);      // a program differs by where it draws to: these draw into the look's buffer
    const ready = renderer.compileAsync(scene, camera);
    renderer.setRenderTarget(was);
    await Promise.race([ready, new Promise(r => setTimeout(r, 8000))]);
  } catch (e) { renderer.setRenderTarget(was); }
}

/** Turns library mode on for style s (0 ink, 1 pastel, 2 painted, 3 realistic) and detail ('simple' or 'fine'), or off. */
export async function set(wt, s, detail, on) {
  W = wt;
  W.LIB.on = false;
  W.LIB.hold = on;       // the last picture stays on screen until the library's scene is built and its shaders are ready
  try {
    dropLook();
    if (!on) { dropSite(); return; }
    const key = `${s}|${detail}|${W.NEW}`;
    if (key !== S.key) {
      dropSite();
      await new Promise(r => setTimeout(r, 30));      // let the page show that it is busy
      S.style = s; S.mats = createMaterials(STYLES[s].id);
      const t0 = performance.now();
      S.site = buildSite(S.mats, detail, W.NEW, W); W.scene.add(S.site.G);
      console.info(`library site (${STYLES[s].name}, ${detail}): built in ${Math.round(performance.now() - t0)} ms`);
      S.key = key;
    }
    hideWalkthrough(); swapMaterials();
    makeLook();
    await warm();
    W.LIB.on = true;
  } finally { W.LIB.hold = false; }
}

/** After the walkthrough switches a project on or off: the new design has its own ground, house and vaults. */
export function refresh() {
  if (!W?.LIB.on) return;
  const [s, detail] = S.key.split('|');
  if (S.key !== `${s}|${detail}|${W.NEW}`) { set(W, +s, detail, true); return; }
  hideWalkthrough(); swapMaterials();
}

export function frame(t, dt) {
  const { renderer, camera } = W;
  if (!S.site || !S.look) return;
  for (const u of S.site.ups) u(t);
  if (W.SOFT) S.look.setSoften?.(W.SOFT);
  renderer.shadowMap.autoUpdate = true; camera.layers.set(0);
  renderer.setRenderTarget(null); renderer.setClearColor(0x000000, 1);
  if (S.style === 3) S.look.render(dt); else S.look.render();
}

export function resize() {
  if (!S.look) return;
  S.look.setSize();
  const v = W.renderer.getDrawingBufferSize(new THREE.Vector2());
  S.outlines?.setResolution(v.x, v.y); S.outlines?.setWidth(S.style === 2 ? 1.1 : 1.5);
}
