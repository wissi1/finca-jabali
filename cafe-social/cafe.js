import * as THREE from 'three';
// straight from their files and not through lib/index.js, which would load every object of the library
import { createMaterials, addOutlines } from './lib/core/materials.js';
import { drawnRendering } from './lib/core/drawn.js';
import { STYLES } from './lib/core/palette.js';
import { daylight } from './lib/core/daylight.js';
import cafeMeadow from './lib/objects/bike-trailer/cafe-meadow.js';
import { sketch } from './plans.js';
import german from './german.js';

// The café on the bike trailer as something to scroll through: the empty trailer, the plans laid over it, the parts coming on
// one after the other, the café unpacking itself, and the meadow painted in round it, from noon to night.
//
// Everything is worked out from one number, `at`: which section of the page one is in, and how far (3.5: half-way through the
// fourth). So the page runs forward, backward, or from any place one jumps to. `at` follows the scrolling with a little ease.

const $ = s => document.querySelector(s), { clamp, lerp } = THREE.MathUtils, D2R = Math.PI / 180;
const fail = m => { const e = $('#err'); e.hidden = false; e.textContent += m + '\n'; };
addEventListener('error', e => fail(e.message)); addEventListener('unhandledrejection', e => fail(String(e.reason?.stack || e.reason)));
const ramp = (a, b, x) => clamp((x - a) / (b - a), 0, 1), smooth = (a, b, x) => { const f = ramp(a, b, x); return f * f * (3 - 2 * f); };

// ------------------------------------------------------------------ the page's sections
const sections = [...document.querySelectorAll('main section')], S = Object.fromEntries(sections.map((s, i) => [s.dataset.step, i]));
let tops = [];
const measure = () => { tops = sections.map(s => s.offsetTop); tops.push(tops.at(-1) + sections.at(-1).offsetHeight); };
/** The place in the page as section + fraction; a section begins when its note comes up: into the lower half, on a narrow screen at the bottom. */
const placeOf = y => { const line = innerHeight * (narrow ? 0.92 : 0.5), v = y + line; let i = 0; while (i < sections.length - 1 && v >= tops[i + 1]) i++; const from = i ? tops[i] : line; return i + clamp((v - from) / (tops[i + 1] - from), 0, 1); };

// ------------------------------------------------------------------ what happens when
const PLANS = ['crates', 'frame', 'chest', 'table'];
// what goes on the trailer, in the order it really can (LOADS in cafe-long-table.js), with its weight in kilos as in the plans (the parasols' is an estimate)
const LOAD = [['gas', 'Gas bottle 904', 5.2], ['water', 'Water tank, empty', 1.2], ['lower', 'Lower crate: food, cups, coffee pots', 11.3], ['upper', 'Upper crate: games, music', 4.4], ['cooker', 'Cooker', 4], ['board', 'Poles, lights, menu board', 3.8], ['frame', 'Table frame and first top', 6], ['leaves', '3 table leaves', 13.2], ['stools', '8 stools', 12.7], ['parasols', '2 parasols, estimate', 3], ['straps', '2 lashing straps, estimate', 0.6]], TRAILER = 17, LIMIT = 80;
const loaded = (i, at) => ramp(0.1 + i * 0.064, 0.1 + i * 0.064 + (i === LOAD.length - 1 ? 0.11 : 0.061), at - S.parts);

/** The film of the café (cafe-long-table.js) at a place in the page: from packed over the crates out and the table built to set up. */
const filmAt = (at, { packed, set }) => { const u = at - S.unload, keys = [[0.02, packed], [0.95, 11.7], [1.12, 11.7], [1.95, 15.5], [2.1, 15.5], [2.85, set]]; let i = 0; while (i < keys.length - 2 && u > keys[i + 1][0]) i++; return lerp(keys[i][1], keys[i + 1][1], ramp(keys[i][0], keys[i + 1][0], u)); };
/** The time of day: 0 day, 1 evening, 2 night. */
const timeAt = at => 0.3 * ramp(S.meadow + 0.6, S.shade + 1, at) + 0.7 * ramp(S.evening + 0.05, S.evening + 0.62, at) + smooth(S.night - 0.02, S.night + 0.5, at);

// The camera: t what it looks at, yaw round it (0 behind the trailer, 90 on the cook's side, 180 in front, 270 on the guests'
// side) and pitch in degrees, d how far away, w × h the metres that must fit beside (on a narrow screen: above) the note.
const SIDE = { t: [0, 1.0, 1.13], yaw: 270, pitch: 1.2, d: 30, w: 5.2, h: 2.75 };
const VIEWS = [
  [0, { t: [0, 0.42, -0.3], yaw: 122, pitch: 18, d: 5.5, w: 2.5, h: 1.6 }],
  [S.trailer + 0.1, { t: [0, 0.4, -0.35], yaw: 158, pitch: 20, d: 4.6, w: 2, h: 1.4 }],
  [S.trailer + 0.6, { t: [0, 0.4, -0.35], yaw: 215, pitch: 16, d: 5, w: 2.2, h: 1.4 }],
  [S.crates + 0.12, SIDE], [S.table + 0.86, SIDE],
  [S.parts + 0.08, { t: [0, 0.62, -0.1], yaw: 300, pitch: 13, d: 6, w: 2.4, h: 1.9 }],
  [S.parts + 0.95, { t: [0, 0.6, -0.1], yaw: 402, pitch: 17, d: 5.6, w: 2.5, h: 1.8 }],
  [S.unload + 0.32, { t: [0, 0.95, 0.95], yaw: 478, pitch: 17, d: 10, w: 5.7, h: 3.2 }],
  [S.build + 0.5, { t: [0, 0.8, 1.0], yaw: 487, pitch: 16, d: 9.4, w: 4.8, h: 3 }],
  [S.lay + 0.6, { t: [0, 0.95, 1.4], yaw: 500, pitch: 10, d: 10, w: 5, h: 3 }],
  [S.meadow + 0.15, { t: [0, 1.0, 1.4], yaw: 498, pitch: 7, d: 10.6, w: 5.4, h: 3.2 }],
  [S.meadow + 0.8, { t: [-0.35, 2.6, 1.75], yaw: 495.6, pitch: -1.2, d: 12.5, w: 8.2, h: 6.8 }],
  [S.shade + 0.15, { t: [0, 1.3, 1.6], yaw: 505, pitch: 5, d: 10, w: 5.6, h: 3.4 }],
  [S.shade + 0.7, { t: [0, 1.35, 1.7], yaw: 512, pitch: 6, d: 9.6, w: 5.4, h: 3.4 }],
  [S.evening + 0.25, { t: [-0.35, 2.75, 1.75], yaw: 495.6, pitch: -1.6, d: 12.5, w: 8.2, h: 7 }],
  [S.evening + 0.8, { t: [-0.35, 2.75, 1.75], yaw: 494, pitch: -1.6, d: 12.4, w: 8, h: 7 }],
  [S.night + 0.42, { t: [0, 1.5, 1.6], yaw: 470, pitch: 3, d: 10, w: 6, h: 4.2 }],
  [S.night + 0.85, { t: [0.15, 1.12, 1.0], yaw: 338, pitch: 6, d: 6.4, w: 3.7, h: 2.7 }],
  [S.end + 0.42, { t: [-0.35, 2.55, 1.75], yaw: 495.6, pitch: -1.1, d: 12.5, w: 8.4, h: 6.8 }],
];
function viewAt(at, narrow) {
  let i = 0; while (i < VIEWS.length - 2 && at > VIEWS[i + 1][0]) i++;
  const [a0, a] = VIEWS[i], [b0, b] = VIEWS[i + 1], f = smooth(a0, b0, at), m = k => lerp(a[k], b[k], f), log = k => Math.exp(lerp(Math.log(a[k]), Math.log(b[k]), f));
  const v = { t: a.t.map((x, k) => lerp(x, b.t[k], f)), yaw: m('yaw'), pitch: m('pitch'), d: log('d'), w: log('w'), h: log('h') };
  // on a narrow screen a plan is shown larger, and the view travels along it
  if (narrow) { const side = smooth(S.crates - 0.2, S.crates + 0.1, at) * (1 - smooth(S.table + 0.86, S.parts, at)), u = at % 1; if (side > 0) { v.w = lerp(v.w, 3.3, side); v.t[2] = lerp(v.t[2], lerp(0.3, 1.75, smooth(0.35, 0.8, u) * (1 - smooth(0.93, 1, u))), side); } }
  return v;
}

// ------------------------------------------------------------------ renderer and scene
const canvas = $('#c'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;                                       // asked for once a picture: the lines at creases draw the scene again
const PAPER = new THREE.Color(getComputedStyle(document.documentElement).getPropertyValue('--paper').trim() || '#fbf9f2');
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 1, 0.05, 1300);
const sun = new THREE.DirectionalLight('#fff', 3), hemi = new THREE.HemisphereLight('#fff', '#fff', 1.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03; scene.add(sun, sun.target, hemi);
const STYLE = STYLES[0], mats = createMaterials(STYLE.id), look = drawnRendering(renderer, scene, camera, { style: STYLE.id });

// the sheet of paper the trailer stands on: squares of 10 cm as in the plans, and shadows
const sheet = new THREE.Group(); {
  const flat = new THREE.PlaneGeometry(16, 16).rotateX(-Math.PI / 2), squares = new THREE.Mesh(flat, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { ink: { value: new THREE.Color('#4a7d99') } },
    vertexShader: 'varying vec2 p; void main() { p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 ink; varying vec2 p;
      float lines(float s, float w) { vec2 q = p / s, f = fwidth(q), d = abs(fract(q - 0.5) - 0.5) / f; return (1.0 - smoothstep(w - 0.5, w + 0.5, min(d.x, d.y))) * (1.0 - smoothstep(0.12, 0.4, max(f.x, f.y))); }
      void main() { float far = 1.0 - smoothstep(1.6, 4.6, length(p - vec2(0.0, 0.8))); gl_FragColor = vec4(ink, max(0.24 * lines(0.1, 0.5), 0.36 * lines(1.0, 0.8)) * far);
        #include <colorspace_fragment>
      }` })), shade = new THREE.Mesh(flat, new THREE.ShadowMaterial({ color: '#1b1830', opacity: 0.2, depthWrite: false }));
  squares.position.y = -0.004; shade.position.y = -0.002; shade.receiveShadow = true; squares.renderOrder = -2; shade.renderOrder = -1;
  for (const m of [squares, shade]) { m.userData.noOutline = m.userData.noCrease = true; sheet.add(m); } scene.add(sheet);
}

// the sky of the meadow, drawn anew when the light changes
const sky = document.createElement('canvas'); sky.width = 2; sky.height = 256; const skyMap = new THREE.CanvasTexture(sky); skyMap.colorSpace = THREE.SRGBColorSpace;
const paintSky = c => { const x = sky.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256); [0, 0.55, 1].forEach((o, i) => g.addColorStop(o, c[i])); x.fillStyle = g; x.fillRect(0, 0, 2, 256); skyMap.needsUpdate = true; };

function shine(light, reach, middle) {
  const s = { ...STYLE, ...light }, d = new THREE.Vector3(...s.sun).normalize(), cam = sun.shadow.camera;
  sun.color.set(s.sunC); sun.intensity = s.sunI; hemi.color.set(s.hemiS); hemi.groundColor.set(s.hemiG); hemi.intensity = s.hemiI;
  sun.target.position.set(...middle); sun.position.copy(sun.target.position).addScaledVector(d, reach * 3 + 5); sun.target.updateMatrixWorld();
  Object.assign(cam, { left: -reach * 1.3, right: reach * 1.3, top: reach * 1.3, bottom: -reach * 1.3, near: 0.1, far: reach * 6 + 10 }); cam.updateProjectionMatrix(); return s;
}

// the meadow is painted into the paper: the paper's picture lies over it and gives way from the table outward, with a wet edge
let page = null; const paint = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
  transparent: true, depthTest: false, depthWrite: false, uniforms: { page: { value: null }, mid: { value: new THREE.Vector2(0.5, 0.5) }, r: { value: 0 }, aspect: { value: 1 } },
  vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `uniform sampler2D page; uniform vec2 mid; uniform float r, aspect; varying vec2 v;
    float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
    void main() {
      vec2 q = (v - mid) * vec2(aspect, 1.0); float d = length(q), w = n(q * 3.0 + 4.0) * 0.55 + n(q * 8.0) * 0.28 + n(q * 26.0) * 0.12;
      float e = d - r + (w - 0.47) * 0.75 * smoothstep(0.0, 0.25, r), dry = smoothstep(0.0, 0.055, e), rim = smoothstep(-0.05, 0.0, e) * (1.0 - smoothstep(0.0, 0.05, e));
      gl_FragColor = vec4(mix(texture2D(page, v).rgb, vec3(0.23, 0.36, 0.30), (1.0 - dry) * 0.8), max(dry, rim * 0.5));
    }` }));
paint.frustumCulled = false; const paintScene = new THREE.Scene(); paintScene.add(paint); const paintCam = new THREE.Camera();

// ------------------------------------------------------------------ the page's pieces
const links = [...document.querySelectorAll('#nav a')], put = (el, k, v) => { if (el['_' + k] !== v) { el['_' + k] = v; el.style.setProperty(k, v); } };

// The two languages: English is what index.html says, German is german.js. The words are swapped in place, so one stays where one is.
const alone = 'alone' in document.documentElement.dataset;      // published by itself (publish.mjs): one language, no explorer beside it
const english = { title: document.title, wait: $('#wait').textContent, picture: canvas.ariaLabel, steps: $('#nav').ariaLabel, nav: links.map(a => a.textContent), articles: Object.fromEntries(sections.map(s => [s.dataset.step, s.firstElementChild.innerHTML])), load: Object.fromEntries(LOAD), labels: {} };
let lang = 'en', sheets = [], items = [], times = [], chosen = null, still = false;
const kilos = kg => kg.toLocaleString(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' kg';
/** Shows which light is chosen, and hands it on to the explorer. */
const press = x => { times.forEach(b => b.setAttribute('aria-pressed', +b.dataset.x === x)); if (!alone) $('#open').href = `../explorer/#cafe-meadow?time=${['day', 'evening', 'night'][x]}&detail=fine`; };
function speak(to) {
  lang = to; const w = lang === 'de' ? german : english; document.documentElement.lang = lang; document.title = w.title; canvas.ariaLabel = w.picture; $('#nav').ariaLabel = w.steps; $('#wait').textContent = w.wait;
  links.forEach((a, i) => { a.textContent = w.nav[i]; }); sections.forEach(s => { s.firstElementChild.innerHTML = w.articles[s.dataset.step]; }); if (alone) $('#open').closest('p').remove();
  $('#load').innerHTML = LOAD.map(([key, , kg]) => `<li><span>${w.load[key]}</span><span>${kilos(kg)}</span></li>`).join(''); items = [...$('#load').children];
  $('#sheets').innerHTML = ''; sheets = PLANS.map(name => { const s = sketch(name, w.labels); $('#sheets').insertAdjacentHTML('beforeend', s.svg); return { ...s, el: $('#sheets').lastElementChild, name }; });
  times = [...document.querySelectorAll('.times button')]; times.forEach(b => { b.onclick = () => { chosen = +b.dataset.x; press(chosen); still = false; }; }); press(chosen ?? 2);
  const b = $('#lang'); if (b) { b.lang = lang === 'de' ? 'en' : 'de'; b.textContent = lang === 'de' ? 'English' : 'Deutsch'; } still = false;
}
if (!alone) $('#lang').onclick = () => { const url = new URL(location); url.searchParams.set('lang', $('#lang').lang); history.replaceState(null, '', url); speak($('#lang').lang); };
speak(alone ? document.documentElement.lang : (new URLSearchParams(location.search).get('lang') ?? navigator.language).startsWith('de') ? 'de' : 'en');

let W = 1, H = 1, narrow = false, outlines = null, place = null, cafe = null;
function resize() {
  W = innerWidth; H = canvas.clientHeight || innerHeight; narrow = W <= 860; measure();
  renderer.setSize(W, H, false); look.setSize(); const v = renderer.getDrawingBufferSize(new THREE.Vector2());
  outlines?.setResolution(v.x, v.y); outlines?.setWidth(1.5 * renderer.getPixelRatio());
  page?.dispose(); page = new THREE.FramebufferTexture(v.x, v.y); page.minFilter = page.magFilter = THREE.LinearFilter; paint.material.uniforms.page.value = page; paint.material.uniforms.aspect.value = W / H; still = false;
}

// ------------------------------------------------------------------ looking around: a drag turns the camera; scrolling on takes it back
const turn = { yaw: 0, pitch: 0, from: null };
canvas.addEventListener('pointerdown', e => { if (e.button) return; turn.from = [e.clientX, e.clientY, turn.yaw, turn.pitch]; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', e => { if (!turn.from) return; const [x, y, a, b] = turn.from; turn.yaw = a - (e.clientX - x) * 0.3; turn.pitch = clamp(b + (e.clientY - y) * 0.15, -12, 45); still = false; });
for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, () => { turn.from = null; });

// ------------------------------------------------------------------ one picture
const _v = new THREE.Vector3(), project = (x, y, z) => { _v.set(x, y, z).project(camera); return [(_v.x + 1) / 2 * W, (1 - _v.y) / 2 * H]; };
let at = 0, now = 0, time = 0, lit = null, skyKey = '';
const paperLight = daylight(STYLE.id, 'day');

function look_from(at) {
  const v = viewAt(at, narrow), x0 = narrow ? 0 : Math.min(W * 0.42, 64 + 400), box = narrow ? [0, 40, W, H * 0.6] : [x0, 30, W, H - 20], bw = box[2] - box[0], bh = box[3] - box[1];
  const ppm = Math.min(bw / v.w, bh / v.h), seen = H / ppm; let d = v.d, fov = 2 * Math.atan(seen / 2 / d); const most = 66 * D2R; if (fov > most) { fov = most; d = seen / 2 / Math.tan(most / 2); }
  const plans = smooth(S.crates - 0.3, S.crates, at) * (1 - smooth(S.table + 0.86, S.parts, at)), yaw = (v.yaw + turn.yaw * (1 - plans)) * D2R, pitch = (v.pitch + turn.pitch * (1 - plans)) * D2R;
  camera.position.set(v.t[0] + d * Math.cos(pitch) * Math.sin(yaw), Math.max(lerp(0.35, 1.5, ramp(S.meadow, S.meadow + 0.4, at)), v.t[1] + d * Math.sin(pitch)), v.t[2] + d * Math.cos(pitch) * Math.cos(yaw)); camera.lookAt(...v.t);
  camera.fov = fov / D2R; camera.aspect = W / H; camera.near = Math.max(0.05, d / 120); camera.setViewOffset(W, H, W / 2 - (box[0] + box[2]) / 2, H / 2 - (box[1] + box[3]) / 2, W, H);
  camera.updateMatrixWorld();
}

function draw(dt) {
  const u = at - S.meadow, out = ramp(0.14, 0.62, u), day = timeAt(at);      // out: how far the meadow is painted in
  look_from(at);

  // the café: what is on the trailer, the film, the parasols
  const load = {}; let kg = TRAILER; LOAD.forEach(([key, , w], i) => { const f = loaded(i, at); load[key] = f; kg += w * smooth(0.55, 0.9, f); put(items[i], '--on', smooth(0.5, 0.9, f).toFixed(2)); });
  cafe.userData.hold = { t: filmAt(at, cafe.userData.film), load, open: smooth(S.shade - 0.02, S.shade + 0.45, at) };
  const sum = $('#sum b'), txt = kilos(kg), last = Math.max(0, LOAD.findLastIndex(([key]) => load[key] > 0)); items.forEach((li, i) => li.classList.toggle('now', i === last));
  if (sum.textContent !== txt) { sum.textContent = txt; sections[S.parts].classList.toggle('over', kg > LIMIT); $('#limit').style.opacity = kg > LIMIT ? 1 : 0; }

  // the light
  const goal = chosen === null ? day : chosen; time = chosen === null && Math.abs(goal - time) < 0.25 ? goal : Math.abs(goal - time) < 0.002 ? goal : time + Math.sign(goal - time) * Math.min(Math.abs(goal - time), dt * 0.9);
  if (lit === null || time !== lit) { place.userData.setTime(time, true); lit = time; }
  now += dt; place.userData.update(now, dt);

  const { land } = place.userData;
  if (out < 1) {
    land.visible = false; sheet.visible = true; scene.background = PAPER; scene.fog = null; shine(paperLight, 4.5, [0, 0.5, 1.2]); renderer.shadowMap.needsUpdate = true; look.render();
    if (out > 0) renderer.copyFramebufferToTexture(page);
  }
  if (out > 0) {
    land.visible = true; sheet.visible = false; const s = shine(place.userData.light, 13, [0, 1, 1.4]), key = s.sky.join(); if (key !== skyKey) { paintSky(s.sky); skyKey = key; }
    scene.background = skyMap; scene.fog = new THREE.Fog(s.sky[2], ...s.fog); renderer.shadowMap.needsUpdate = true; look.render();
    if (out < 1) { const [x, y] = project(0, 0.6, 1.2), un = paint.material.uniforms; un.mid.value.set(x / W, 1 - y / H); un.r.value = Math.pow(out, 1.5) * (W / H + 1.5) * 0.95; renderer.autoClear = false; renderer.render(paintScene, paintCam); renderer.autoClear = true; }
  }

  // the plans, each pinned to the middle of the trailer as seen from the side
  sheets.forEach((s, i) => {
    const f = at - S[s.name], p = ramp(i ? 0.02 : 0.06, 0.52, f), gone = smooth(0.9, 1, f), on = p > 0 && gone < 1; put(s.el, 'visibility', on ? 'visible' : 'hidden'); if (!on) return;
    const [x0, y0] = project(0, s.v1, s.z0), [x1] = project(0, s.v1, s.z1), k = (x1 - x0) / ((s.z1 - s.z0) * s.unit);
    put(s.el, 'transform', `translate(${x0.toFixed(1)}px, ${y0.toFixed(1)}px) scale(${k.toFixed(4)})`); put(s.el, '--p', p.toFixed(3)); put(s.el, 'opacity', (1 - gone).toFixed(2));
  });

  // the page
  put(document.documentElement, '--out', smooth(0.3, 0.8, out).toFixed(2)); put($('#bar'), 'scale', `${ramp(0, S.end + 0.4, at).toFixed(3)} 1`);
  const here = links.filter(a => at >= S[document.querySelector(a.hash).dataset.step] - 0.02).at(-1); links.forEach(a => a === here ? a.setAttribute('aria-current', 'step') : a.removeAttribute('aria-current'));
}

// ------------------------------------------------------------------ start
const calm = matchMedia('(prefers-reduced-motion: reduce)');
function start() {
  place = cafeMeadow.create({ ...Object.fromEntries(Object.entries(cafeMeadow.params).map(([k, s]) => [k, s.value])), time: 'night' }, { mats, detail: 'fine' }); cafe = place.userData.cafe; scene.add(place);
  outlines = addOutlines(place, { color: '#1b1830' }); resize();
  // everything drawn once behind the note, so that nothing has to be prepared on the way
  for (const x of [S.start, S.meadow + 0.4, S.end + 0.4]) { at = x; draw(0); } renderer.getContext().finish();
  at = placeOf(scrollY); time = timeAt(at); lit = null; $('#wait').classList.add('done');
  let before = performance.now();
  renderer.setAnimationLoop(t => {
    const dt = clamp((t - before) / 1000, 0, 0.1), goal = placeOf(scrollY), was = at; before = t;
    at = calm.matches || Math.abs(goal - at) < 0.0004 ? goal : at + (goal - at) * (1 - Math.exp(-dt * 7));
    if (Math.abs(at - was) > 0.0004 && !turn.from) { const k = Math.exp(-dt * 5); turn.yaw *= k; turn.pitch *= k; }
    if (chosen !== null && at < S.end + 0.05) { chosen = null; press(2); }
    const windy = at > S.meadow + 0.1; if (still && at === was && !windy) return;      // on the paper nothing moves by itself
    draw(dt); still = at === was;
  });
  addEventListener('resize', resize); document.fonts?.ready.then(() => { measure(); still = false; });
}
// for poking around from the browser console
window.cafe = { renderer, scene, camera, get at() { return at; }, get time() { return time; }, get place() { return place; }, S, tops: () => tops };
requestAnimationFrame(() => setTimeout(start, 30));
