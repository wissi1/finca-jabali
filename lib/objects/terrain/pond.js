import * as THREE from 'three';
import { Builder, isFine } from '../../core/builder.js';
import { hash, makeRng, vnoise, sstep } from '../../core/random.js';
import { hAtNew as h2At, riverNear, riverDist, segDist, groundMesh, earthAt, groundIndex, SITE_ORIGIN } from './site.js';
import { riverMaterial, flowMaterial } from './stream.js';
import { grassMaterial, tuftGeo } from './grass.js';
import { meadow, plantMaterial, plantInstances } from './meadow.js';
import { footbridge } from '../parts/footbridge.js';
import { flume, lengths } from '../parts/flume.js';
import { stone, pebble, wetStones } from '../parts/stones.js';
import { stoneRng } from '../parts/stones-fine.js';
import { ripples } from '../../core/textures.js';

// The swimming pond of the new design, east of the vaults: a planted shallow shelf round a deep swimming zone, a sunken rock
// platform in front of the vaults with a deck over the water and a ladder, a footbridge to the far bank, a wooden flume
// bringing water from the stream to a waterfall, and an overflow running back down to the stream. Site coordinates;
// the ground is the new design's (site.js TH_NEW), sampled from the walkthrough.

export const WL = -4.05, PITY = -3.82, DECKY = -3.70;
const PONDC = [[28.4, 10.0], [29.6, 9.3], [31.6, 9.1], [33.9, 9.5], [35.9, 10.6], [37.0, 12.5], [37.2, 14.9], [36.8, 17.3], [35.5, 19.0], [33.2, 19.8], [30.8, 19.6], [29.1, 18.7], [28.4, 17.4], [28.3, 13.7]];
export const POND = (() => {
  const out = [], N = PONDC.length;
  for (let i = 0; i < N; i++) {
    const p0 = PONDC[(i + N - 1) % N], p1 = PONDC[i], p2 = PONDC[(i + 1) % N], p3 = PONDC[(i + 2) % N];
    for (let k = 0; k < 8; k++) { const t = k / 8; out.push([0, 1].map(j => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t * t + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t * t * t))); }
  }
  return out;
})();
const inPolyP = (P, x, z) => { let r = false; for (let k = 0, n = P.length; k < n; k++) { const a = P[k], b = P[(k + 1) % n]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) r = !r; } return r; };
/** Signed distance from the pond's edge: negative in the water. */
export const pondD = (x, z) => (inPolyP(POND, x, z) ? -1 : 1) * segDist(POND, x, z, true);
export const SWIM = [28.45, 32.6, 11.2, 18.3], PIT = [26.9, 28.45, 10.9, 18.8], DECKR = [27.65, 29.25, 12.2, 17.1], BRIDGE = [29.25, 37.6, 12.2, 13.2];
const inR = (r, x, z) => x >= r[0] && x <= r[1] && z >= r[2] && z <= r[3];
const rdist = (x, z, r) => Math.hypot(Math.max(r[0] - x, 0, x - r[1]), Math.max(r[2] - z, 0, z - r[3]));
const hv = (x, z, s) => hash(x * 3.17 + s, z * 1.93 - s);
// the channel from the stream: a buried pipe, then from point OPEN an open wooden flume to the waterfall
export const LEAT = [[-0.3, -23.0], [0.5, -21.0], [1.0, -18.0], [2.0, -12.0], [2.5, -9.0], [3.5, -6.0], [5.0, -3.0], [6.0, 0.0], [7.6, 3.6], [12.0, 5.2], [16.0, 6.0], [20.0, 6.6], [24.0, 7.6], [26.6, 8.6], [28.7, 9.65]];
const LEATS = lengths(LEAT), LEATL = LEATS[LEATS.length - 1], OPEN = 11, leatH = s => -1.8 - 0.2 * s / LEATL;
export const OVER = (() => { const o = [[37.1, 15.6], [39.8, 14.9], [42.2, 14.1], [44.2, 13.3]], n = riverNear(44.2, 13.3); if (n) o.push([(44.2 + n.x) / 2, (13.3 + n.z) / 2], [n.x, n.z]); return o; })();

const NOISE = `float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hs(i), hs(i + vec2(1, 0)), f.x), mix(hs(i + vec2(0, 1)), hs(i + vec2(1, 1)), f.x), f.y); }`;

/** The flat sheet of the pond's surface at the water level, a little wider than the pond; aDepth is the depth of the basin under each point. */
function pondSurface() {
  const S0 = 0.25, xa = 27.6, za = 8.4, nx = Math.round(10.4 / S0), nz = Math.round(12.2 / S0), pos = [], dep = [], idx = [], vid = new Map();
  const v = (i, j) => { const key = i + ',' + j; if (vid.has(key)) return vid.get(key); const x = xa + i * S0, z = za + j * S0; pos.push(x, WL, z); dep.push(Math.max(0, WL - h2At(x, z))); vid.set(key, pos.length / 3 - 1); return pos.length / 3 - 1; };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const cx = xa + (i + 0.5) * S0, cz = za + (j + 0.5) * S0; if (pondD(cx, cz) > 0.7) continue; const a = v(i, j), b = v(i + 1, j), c = v(i, j + 1), d = v(i + 1, j + 1); idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aDepth', new THREE.Float32BufferAttribute(dep, 1)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/** The pond's surface, shaded by the depth of the basin under it. mesh.userData.update(t) moves the ripples. */
export function pondWater(mats) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uCol: { value: mats.color('water') }, uDeep: { value: mats.color('pondDeep') }, uTime: { value: 0 }, uFlat: { value: mats.si === 0 ? 1 : 0 } },
    vertexShader: `attribute float aDepth; varying float vDep; varying vec2 vP; void main(){ vDep = aDepth; vP = (modelMatrix * vec4(position, 1.0)).xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 uCol, uDeep; uniform float uTime, uFlat; varying float vDep; varying vec2 vP;
      void main(){ float t = smoothstep(0.25, 1.7, vDep); if (uFlat > 0.5) t = step(1.0, vDep) * 0.9;
        vec3 c = mix(uCol, uDeep, t);
        float w = sin(vP.x * 2.3 + uTime * 0.9 + sin(vP.y * 1.7 + uTime * 0.5) * 1.8) * sin(vP.y * 2.9 - uTime * 0.7);
        c = mix(c, vec3(1.0), smoothstep(0.8, 0.93, w) * (uFlat > 0.5 ? 0.65 : 0.3));
        c = mix(c, vec3(1.0), (1.0 - smoothstep(0.03, 0.16, vDep)) * 0.5);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(pondSurface(), mat); m.name = 'pond'; m.userData.noOutline = true;
  m.userData.update = t => { mat.uniforms.uTime.value = t; };
  return m;
}

/**
 * The pond's surface in the Realistic style: clear water. It is see-through where it is shallow and takes its colour with
 * depth, turquoise over the shelf and dark over the swimming zone; looked at flat it shows more water and more of the sky
 * (which it mirrors, with the sun's glitter). Small ripples drift over it and rings run out from under the waterfall.
 * mesh.userData.update(t) moves them; mesh.userData.foot(x, z) says where the fall lands.
 */
export function pondWaterClear(mats) {
  const rip = ripples().normalMap, uni = { uTime: { value: 0 }, uRip: { value: rip }, uShallow: { value: new THREE.Color('#6fd6c6') }, uDeep: { value: new THREE.Color('#0f5c61') }, uFoot: { value: new THREE.Vector3(0, 0, 0) } };
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.09, metalness: 0, transparent: true, envMapIntensity: 0.8 });
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = 'attribute float aDepth; varying float vDep; varying vec3 vWp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vDep = aDepth; vWp = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = 'uniform float uTime; uniform sampler2D uRip; uniform vec3 uShallow, uDeep, uFoot; varying float vDep; varying vec3 vWp;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 eyeW = normalize(cameraPosition - vWp);
      float path = vDep / max(eyeW.y, 0.22);                       // how much water the eye looks through
      float thick = 1.0 - exp(-path * 0.8), fres = 0.02 + 0.98 * pow(1.0 - max(eyeW.y, 0.0), 5.0);
      diffuseColor.rgb = mix(uShallow, uDeep, 1.0 - exp(-vDep * 1.0));
      diffuseColor.a = max(mix(0.08, 0.96, thick), fres * 0.8);`)
      .replace('#include <normal_fragment_maps>', `
      {
        vec2 q = vWp.xz;
        vec2 r1 = texture2D(uRip, q * 1.25 + uTime * vec2(0.026, 0.017)).xy * 2.0 - 1.0, r2 = texture2D(uRip, q * 0.43 - uTime * vec2(0.014, 0.022) + 0.37).xy * 2.0 - 1.0;
        vec2 slope = (r1 + r2 * 1.4) * 2.6;
        // rings running out from where the waterfall lands
        vec2 d = q - uFoot.xy; float rr = length(d) + 1e-3;
        slope += d / rr * sin(rr * 11.0 - uTime * 6.0) * 0.32 * exp(-rr * 0.75) * uFoot.z;
        normal = normalize((viewMatrix * vec4(normalize(vec3(-slope.x, 1.0, slope.y)), 0.0)).xyz);
      }`);
  };
  mat.customProgramCacheKey = () => 'pond-clear';
  const m = new THREE.Mesh(pondSurface(), mat); m.name = 'pond'; m.userData.noOutline = true; m.receiveShadow = true;
  m.userData.update = t => { uni.uTime.value = t; };
  m.userData.foot = (x, z) => { uni.uFoot.value.set(x, z, 1); };
  return m;
}

/**
 * The pond's bed for the Realistic style, where the water is clear: sand, gravel and pebbles laid over the basin, a
 * little way up the banks.
 */
export function pondBed(mats) {
  const S0 = 0.25, xa = 27.6, za = 8.4, nx = Math.round(10.4 / S0), nz = Math.round(12.2 / S0), pos = [], idx = [], vid = new Map();
  const v = (i, j) => { const key = i + ',' + j; if (vid.has(key)) return vid.get(key); const x = xa + i * S0, z = za + j * S0; pos.push(x, h2At(x, z) + 0.012, z); vid.set(key, pos.length / 3 - 1); return pos.length / 3 - 1; };
  const rock = (x, z) => x > PIT[0] - 0.2 && x < PIT[1] && z > PIT[2] - 0.2 && z < PIT[3] + 0.2;                    // the rock platform keeps its own stone
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const cx = xa + (i + 0.5) * S0, cz = za + (j + 0.5) * S0; if (pondD(cx, cz) > 0.12 || rock(cx, cz)) continue; const a = v(i, j), b = v(i + 1, j), c = v(i, j + 1), d = v(i + 1, j + 1); idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mats.get('pondbed', { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.name = 'pond bed'; m.receiveShadow = true; m.userData.noOutline = true;
  return m;
}

/** Stones lying on the pond's bed, seen through the water: river stones over the shelf, a few bigger field stones among them. */
export function pondBedStones(B) {
  for (let i = 0; i < 520; i++) {
    const x = 28.2 + hv(i, 51, 3) * 9.4, z = 8.8 + hv(i, 52, 4) * 11.4, d = pondD(x, z); if (d > -0.15 || rdist(x, z, SWIM) < 0.35 || x < PIT[1] + 0.2) continue;
    const y = h2At(x, z), big = hv(i, 53, 5) < 0.07;
    if (big) { const r = 0.12 + 0.16 * hv(i, 54, 6); stone(B, 'field', [x, y + r * 0.2, z], [r * 1.3, r * 0.7, r], { yaw: hv(i, 55, 7) * 6.283, tilt: 0.15, res: 0.5 }); }
    else pebble(B, x, y - 0.01, z, 0.035 + 0.06 * hv(i, 56, 8) ** 2, 'river', { res: 0.5 });
  }
}

/** A ribbon of moving water along points ([x, y, z]) w wide: the flume's water, the overflow; fall: a waterfall sheet widening to w1. */
function ribbon(r, riverMat, fallMat) {
  const pos = [], uv = [], rv = [], fl = [], ln = [], idx = [], n = r.pts.length; let len = 0, tau = 0, total = 0;
  for (let i = 1; i < n; i++) total += Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1], r.pts[i][2] - r.pts[i - 1][2]);
  r.pts.forEach((p, i) => {
    const q = r.pts[Math.min(i + 1, n - 1)], o = r.pts[Math.max(i - 1, 0)], dx = q[0] - o[0], dz = q[2] - o[2], l = Math.hypot(dx, dz) || 1;
    if (i) { const ds = Math.hypot(p[0] - r.pts[i - 1][0], p[1] - r.pts[i - 1][1], p[2] - r.pts[i - 1][2]); len += ds; tau += ds / ((r.speed || 1) + 3 * Math.max(0, r.pts[i - 1][1] - p[1]) / (ds || 1)); }
    const W = r.fall ? r.w + (r.w1 - r.w) * Math.sqrt(len / total) : r.w + 0.06, nx = -dz / l * W / 2, nz = dx / l * W / 2;
    pos.push(p[0] - nx, p[1], p[2] - nz, p[0] + nx, p[1], p[2] + nz);
    const v = r.fall ? len / total : tau; uv.push(0, v, 1, v);
    for (let k = 0; k < 2; k++) { rv.push(r.w / W, 0.12, r.fall ? 0 : r.foam ?? 0.06, W); fl.push(dx / l, dz / l, r.depth ?? 0.07); ln.push(len); }
    if (i) { const a = i * 2; idx.push(a - 2, a - 1, a, a - 1, a + 1, a); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aRiv', new THREE.Float32BufferAttribute(rv, 4)); g.setAttribute('aFlow', new THREE.Float32BufferAttribute(fl, 3)); g.setAttribute('aLen', new THREE.Float32BufferAttribute(ln, 1)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, r.fall ? fallMat : riverMat); m.userData.noOutline = true; m.name = r.fall ? 'waterfall' : 'water'; if (r.fall) m.renderOrder = 2;
  return m;
}

function fallMaterial(mats, uniforms) {
  return new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 uCol; uniform float uTime, uFlat; varying vec2 vUv; ${NOISE}
      void main(){ float u = vUv.x, t = vUv.y, e = abs(u * 2.0 - 1.0);
        float fray = vn(vec2(u * 9.0, t * 6.0 - uTime * 5.0)); if (e > 0.72 + 0.28 * (1.0 - t) - fray * 0.35 * t) discard;
        float st = vn(vec2(u * 14.0, t * 5.0 - uTime * 6.5)) * 0.6 + vn(vec2(u * 30.0, t * 9.0 - uTime * 9.0)) * 0.4;
        float white = smoothstep(0.15, 0.95, t) * 0.75 + smoothstep(0.55, 0.85, st) * 0.6;
        vec3 c = mix(uCol * 1.08, vec3(1.0), clamp(white, 0.0, 1.0));
        c = mix(c, uCol * 0.8, smoothstep(0.35, 0.95, e) * (1.0 - t) * 0.5);
        if (uFlat > 0.5) c = mix(uCol, vec3(1.0), step(0.55, white) * 0.85 + step(0.7, st) * 0.15);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

function splashMaterial(uniforms) {
  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 uCol; uniform float uTime, uFlat; varying vec2 vP; ${NOISE}
      void main(){ float r = length(vP), a = atan(vP.y, vP.x);
        float n = vn(vec2(a * 3.0, r * 5.0 - uTime * 2.2)) * 0.6 + vn(vec2(a * 7.0 + 3.0, r * 11.0 - uTime * 3.5)) * 0.4;
        float k = 1.0 - smoothstep(0.15, 1.0, r); float w = smoothstep(0.62 - k * 0.5, 0.75 - k * 0.45, n) * smoothstep(1.0, 0.75, r);
        if (w < 0.08) discard; vec3 c = mix(uCol, vec3(1.0), uFlat > 0.5 ? step(0.4, w) : w);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

/**
 * The waterfall's sheet in the Realistic style: lit, glassy and see-through where it leaves the flume, breaking into white
 * strands as it falls, frayed at the edges.
 */
function fallMaterialClear(uni) {
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.14, metalness: 0, transparent: true, depthWrite: false, envMapIntensity: 0.8, side: THREE.DoubleSide });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = uni.uTime;
    sh.vertexShader = 'varying vec2 vFuv;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vFuv = uv;');
    sh.fragmentShader = `uniform float uTime; varying vec2 vFuv; ${NOISE}\n` + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      float u = vFuv.x, t = vFuv.y, e = abs(u * 2.0 - 1.0);
      float fray = vn(vec2(u * 9.0, t * 6.0 - uTime * 5.0)); if (e > 0.72 + 0.28 * (1.0 - t) - fray * 0.35 * t) discard;
      float st = vn(vec2(u * 14.0, t * 5.0 - uTime * 6.5)) * 0.55 + vn(vec2(u * 30.0, t * 9.0 - uTime * 9.0)) * 0.3 + vn(vec2(u * 70.0, t * 16.0 - uTime * 13.0)) * 0.15;
      float fWhite = clamp(smoothstep(0.0, 0.75, t) * 0.7 + smoothstep(0.38, 0.72, st) * (0.35 + 0.6 * t), 0.0, 1.0);
      diffuseColor.rgb = mix(vec3(0.66, 0.88, 0.86), vec3(1.0), fWhite);
      diffuseColor.a = mix(0.5, 0.97, fWhite) * (1.0 - 0.4 * smoothstep(0.6, 1.0, e));`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n      roughnessFactor = mix(roughnessFactor, 1.0, fWhite);')
      .replace('#include <normal_fragment_maps>', '\n      normal = normalize(mix(normal, vec3(0.0, 0.35, 1.0), 0.55) + vec3((vn(vec2(vFuv.x * 22.0, vFuv.y * 4.0 - uTime * 6.0)) - 0.5) * 1.1 * (1.0 - fWhite * 0.6), 0.0, 0.0));')
      // light goes through falling water, so it is never quite dark, whichever side the sun is on
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n      totalEmissiveRadiance += vec3(0.2, 0.22, 0.22) * (0.35 + 0.65 * fWhite);');
  };
  mat.customProgramCacheKey = () => 'pond-fall';
  return mat;
}

/** The foam where the fall lands, for the Realistic style: lit white froth on the water, thinning outwards. */
function splashMaterialClear(uni) {
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, metalness: 0, transparent: true, depthWrite: false });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = uni.uTime;
    sh.vertexShader = 'varying vec2 vP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vP = position.xy;');
    sh.fragmentShader = `uniform float uTime; varying vec2 vP; ${NOISE}\n` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float r = length(vP), a = atan(vP.y, vP.x);
      float n = vn(vec2(a * 3.0, r * 5.0 - uTime * 2.2)) * 0.5 + vn(vec2(a * 7.0 + 3.0, r * 11.0 - uTime * 3.5)) * 0.3 + vn(vP * 22.0 + uTime * 0.7) * 0.2;
      float k = 1.0 - smoothstep(0.1, 1.0, r), w = smoothstep(0.6 - k * 0.5, 0.78 - k * 0.42, n) * smoothstep(1.0, 0.7, r);
      if (w < 0.04) discard; diffuseColor = vec4(vec3(0.97), w * 0.92);`);
  };
  mat.customProgramCacheKey = () => 'pond-splash';
  return mat;
}

/** A drift of fine mist rising where the fall lands (Realistic): soft puffs that turn to the eye, swell and fade. */
function fallMist(uni, x, y, z) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: uni.uTime, uAt: { value: new THREE.Vector3(x, y, z) } }, transparent: true, depthWrite: false,
    vertexShader: `uniform float uTime; uniform vec3 uAt; varying vec2 vQ; varying float vA;
      float h(float n){ return fract(sin(n * 91.7) * 43758.5); }
      void main(){ float i = float(gl_InstanceID), per = 2.4 + 1.8 * h(i), k = fract((uTime + h(i + 3.0) * 7.0) / per), a = h(i + 5.0) * 6.283, rad = (0.1 + 0.7 * k) * (0.35 + 0.65 * h(i + 7.0));
        vec3 c = uAt + vec3(cos(a) * rad, 0.08 + k * (0.45 + 0.8 * h(i + 9.0)), sin(a) * rad);
        vec4 mv = viewMatrix * modelMatrix * vec4(c, 1.0); mv.xy += position.xy * (0.35 + 0.85 * k);
        vQ = position.xy * 2.0; vA = sin(k * 3.1416) * (0.07 + 0.07 * h(i + 11.0)); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec2 vQ; varying float vA;
      void main(){ float a = vA * smoothstep(1.0, 0.15, length(vQ)); if (a < 0.004) discard; gl_FragColor = vec4(vec3(0.86, 0.89, 0.9), a);
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, 16), at = new THREE.Matrix4().makeTranslation(x, y + 0.5, z);
  for (let i = 0; i < 16; i++) m.setMatrixAt(i, at);     // where it is, for whoever measures the scene (the shader places the puffs itself)
  m.frustumCulled = false; m.renderOrder = 3; m.name = 'mist'; m.userData.noOutline = true; m.userData.noCrease = true;
  return m;
}

/** Sunken rock platform in front of the vaults, a wooden deck over the water on posts, a steel ladder into the deep zone. */
export function pondDeck(B) {
  [[26.9, 27.6, 10.35, 12.4, 0.01], [26.9, 27.6, 12.45, 13.8, -0.015], [26.9, 27.6, 13.85, 15.0, 0.01], [26.9, 27.6, 15.05, 16.3, -0.01], [26.9, 27.6, 16.35, 17.6, 0.015], [26.9, 27.6, 17.65, 19.3, -0.01]].forEach(([x0, x1, z0, z1, r]) => {
    const w = x1 - x0 - 0.04, d = z1 - z0 - 0.04; B.place({ x: (x0 + x1) / 2, y: PITY + 0.02 - 0.08 + hv(x0, z0, 1) * 0.03, z: (z0 + z1) / 2, yaw: r }, () => B.box('slab', -w / 2, w / 2, -0.08, 0.08, -d / 2, d / 2));
  });
  // granite boulders by the platform, mossed on top (none at the vaults' end face, where the ground is the mound's top)
  for (const [x, z, s] of [[28.1, 10.9, 0.42], [27.9, 18.9, 0.35], [29.9, 19.0, 0.4], [28.7, 18.4, 0.3]]) stone(B, 'granite', [x, h2At(x, z) + s * 0.3, z], [s * 1.2, s * 0.85, s], { yaw: hv(x, z, 2) * 6.283, moss: 0.45, res: 0.65 });
  for (let z = DECKR[2]; z < DECKR[3] - 0.01; z += 0.25) B.box('wood', DECKR[0], DECKR[1], DECKY - 0.06, DECKY, z + 0.01, z + 0.24);
  for (const z of [12.3, 14.65, 17.0]) B.box('oldwood', DECKR[0] + 0.05, DECKR[1] - 0.05, DECKY - 0.2, DECKY - 0.06, z - 0.06, z + 0.06);
  for (const [x, z] of [[27.75, 12.3], [27.75, 17.0], [29.15, 12.3], [29.15, 14.65], [29.15, 17.0], [28.45, 12.3], [28.45, 17.0]]) B.cyl('oldwood', [x, h2At(x, z) - 0.2, z], [x, DECKY - 0.06, z], 0.07, 0.07, 7);
  for (const z of [15.2, 15.7]) { B.cyl('metal', [29.3, DECKY + 0.85, z], [29.42, WL - 1.2, z], 0.025, 0.025, 6); B.cyl('metal', [29.3, DECKY + 0.85, z], [29.2, DECKY + 0.85, z], 0.025, 0.025, 6); }
  for (let k = 0; k < 5; k++) { const y = DECKY - 0.2 - k * 0.3, x = 29.32 + k * 0.02; B.cyl('metal', [x, y, 15.2], [x, y, 15.7], 0.02, 0.02, 5); }
}

/** Edge point i of the pond: where it is, which way is out (away from the water), and the yaw that runs a stone along it. */
function edgeAt(i) {
  const N = POND.length, a = POND[(i + N - 1) % N], b = POND[(i + 1) % N], [x, z] = POND[i];
  let nx = b[1] - a[1], nz = a[0] - b[0]; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
  if (pondD(x + nx * 0.5, z + nz * 0.5) < 0) { nx = -nx; nz = -nz; }
  return { x, z, nx, nz, yaw: Math.atan2(-nx, -nz) };
}

/**
 * Stones round the water, lying as they would have been left there. Where the ground falls away outside the pond they
 * gather in loose groups: a big stone, a few smaller ones against it and downhill of it, bare ground between the groups,
 * a stray here and there. All round the pond a few stones lie at the water's edge, two or three together: flat ones to step
 * on, rounder ones standing half in the water. On the higher banks a boulder or two of granite or field stone stands on
 * the rim now and then, mossed on top, with river stones at its foot. Returns where the stones lie ({ x, z, r }), for the meadow. Lilies (some flowering) float on the
 * deep water. Detailed stones when B.fine.
 */
export function pondStones(B, { lilies = true } = {}) {
  const N = POND.length, fine = B.fine, big = [], low = e => h2At(e.x + e.nx * 2.6, e.z + e.nz * 2.6) <= WL - 0.7;
  const clear = (x, z) => riverDist(x, z) >= 1.3 && segDist(OVER, x, z) > 0.6 && rdist(x, z, BRIDGE) > 0.5;   // keep off the stream, the overflow and the bridge's ends
  const laid = [], free = (x, z, r, k = 0.8) => clear(x, z) && !laid.some(q => Math.hypot(q.x - x, q.z - z) < (q.r + r) * k);
  const lay = (x, z, r, { flat = false, wet = false, kind = 'field', moss = 0, res = 0.5 } = {}) => {
    const g = stoneRng(x, flat ? 2 : 1, z), ax = [r * g.R(1.1, 1.5), r * (flat ? g.R(0.22, 0.32) : g.R(0.7, 1.0)), r * g.R(0.9, 1.25)];
    laid.push({ x, z, r }); big.push({ x, z, r: r * 1.1 });
    const base = wet ? Math.max(h2At(x, z), WL - 0.1) : h2At(x, z);                     // at the water a stone stands out of it
    // on the bank a stone lies sunk in the ground, more than half of it under the grass roots
    stone(B, kind, [x, base + ax[1] * (wet ? (flat ? 0.2 : 0.28) : flat ? 0.08 : g.R(0.02, 0.2)), z], ax, { yaw: g.rnd() * 6.283, tilt: flat ? 0.05 : 0.18, moss, res, fine, wet: wet ? WL : undefined });
  };
  const built = (x, z) => inR([27.5, 29.6, 11.6, 17.8], x, z) || inR([29.0, 38.0, 11.6, 13.8], x, z) || Math.hypot(x - 28.9, z - 9.8) < 1.2 || Math.hypot(x - 37.1, z - 15.6) < 1.0;   // the deck, the bridge, the waterfall's foot, the overflow's sill
  const spots = [];
  for (let i = 0; i < N; i++) {
    const e = edgeAt(i);
    // stones at the water's edge, a few together here and there: flat ones to step on, rounder ones standing half in the water
    if (!built(e.x, e.z) && vnoise(e.x * 0.7 + 11.3, e.z * 0.7 + 5.1) > 0.47 && hv(e.x, e.z, 25) > 0.45) {
      const flat = hv(e.x, e.z, 37) < 0.5, o = (flat ? 0.05 : -0.3) + 0.7 * hv(e.x, e.z, 26), px = e.x + e.nx * o, pz = e.z + e.nz * o, r = (flat ? 0.16 : 0.1) + 0.24 * hv(px, pz, 27) ** 1.8;
      if (free(px, pz, r)) lay(px, pz, r, { flat, wet: true, moss: !flat && hv(px, pz, 38) < 0.4 ? 0.35 : 0 });
    }
    if (!low(e)) continue;
    for (let o = 0.7; o < 3.2; o += 0.5) {
      const a = (hv(e.x * 7 + o, e.z, 21) - 0.5) * 0.3, px = e.x + e.nx * (o + (hv(e.x, o, 22) - 0.5) * 0.4) - e.nz * a, pz = e.z + e.nz * (o + (hv(e.z, o, 23) - 0.5) * 0.4) + e.nx * a;
      spots.push({ x: px, z: pz, nx: e.nx, nz: e.nz, gather: vnoise(px * 0.45 + 3.1, pz * 0.45 + 7.7), w: hv(px, pz, 24) });   // gather: where stones collect, a couple of metres across
    }
  }
  for (const s of spots.filter(q => q.gather > 0.46).sort((a, b) => a.w - b.w)) {
    const r = (0.2 + 0.3 * hv(s.x, s.z, 28) ** 1.4) * (hv(s.x, s.z, 39) < 0.22 ? 1.5 : 1); if (!free(s.x, s.z, r, 1.75)) continue;   // the groups keep their distance; now and then a big boulder
    lay(s.x, s.z, r, { kind: hv(s.x, s.z, 29) < 0.2 ? 'granite' : 'field', moss: hv(s.x, s.z, 30) < 0.55 ? 0.25 + 0.4 * hv(s.x, s.z, 31) : 0, res: 0.6 });
    for (let k = 0, n = 1 + Math.floor(hv(s.x, s.z, 32) * 5); k < n; k++) {
      const a = hv(s.x + k, s.z, 33) * 6.283, d = r * (1.0 + 1.3 * hv(s.x, s.z + k, 34) ** 2), q = r * (0.22 + 0.36 * hv(s.x + k, s.z + k, 35));
      const px = s.x + Math.cos(a) * d + s.nx * 0.25, pz = s.z + Math.sin(a) * d + s.nz * 0.25;
      if (free(px, pz, q, 0.75)) lay(px, pz, q);
    }
  }
  for (const s of spots) if (s.w > 0.9 && free(s.x, s.z, 0.12, 1.2)) lay(s.x, s.z, 0.07 + 0.09 * hv(s.x, s.z, 36));   // strays
  for (let i = 0; i < N; i += 4) {
    const e = edgeAt(i), { x, z, nx, nz } = e; if (built(x, z) || hv(x, z, 3) < 0.62) continue;
    if (low(e)) continue;                                                              // the low bank has its own
    const s = 0.28 + 0.3 * hv(x, z, 4), kind = hv(x, z, 5) < 0.5 ? 'granite' : 'field', tx = -nz, tz = nx;
    const at = (o, a, sc) => { const px = x + nx * o + tx * a, pz = z + nz * o + tz * a; return [px, h2At(px, pz), pz, sc]; };
    for (const [px, h, pz, sc] of [at(0.15, 0, 1), ...(hv(x, z, 12) < 0.6 ? [at(0.35, s * 1.35, 0.55)] : []), ...(hv(x, z, 6) < 0.3 ? [at(0.3, -s * 1.3, 0.45)] : [])]) {
      const q = s * sc; big.push({ x: px, z: pz, r: q * 1.1 }); stone(B, kind, [px, h + q * 0.18, pz], [q * 1.3, q * 0.8, q * 1.05], { yaw: hv(px, pz, 7) * 6.283, tilt: 0.15, moss: sc === 1 ? 0.3 + 0.4 * hv(x, z, 8) : 0.2, res: 0.65, fine, wet: WL });
    }
    for (let k = 0; k < 4; k++) { const [px, , pz] = at(-0.12 - 0.25 * hv(x, k, 9), (hv(z, k, 10) - 0.5) * s * 3, 1); pebble(B, px, WL - 0.02, pz, 0.05 + 0.04 * hv(px, pz, 11), 'river', { res: 0.6, fine, wet: WL }); }
  }
  if (lilies) for (const [x, z, r, bloom] of lilySpots()) { B.cyl('bush', [x, WL + 0.005, z], [x, WL + 0.02, z], r, r, 10, false); if (bloom) B.ball('daisy', [x + 0.05, WL + 0.07, z], 0.07, 0.05, 0.07, 0); }
  return big;
}

/**
 * Where the meadow may grow round the pond: off the water, the rock platform and the overflow's channel, and not through
 * the bigger stones (stones: what pondStones returned).
 */
export function pondMeadowKeep(stones = []) {
  const S = stones.filter(q => q.r > 0.1);
  return (x, z) => pondD(x, z) > 0.22 && !(x > PIT[0] - 0.6 && x < PIT[1] + 0.15 && z > PIT[2] - 0.4 && z < PIT[3] + 0.4) && segDist(OVER, x, z) > 0.32 && !S.some(q => Math.hypot(q.x - x, q.z - z) < q.r * 0.9);
}

/** Where the reeds stand in the planted zone round the swimming zone: [x, z, size]. stands: gathered into stands, with open water between. */
function reedSpots(stands = false) {
  const R = [];
  for (let i = 0; i < 900 && R.length < 260; i++) { const x = 28.6 + hv(i, 9, 11) * 9, z = 9.0 + hv(i, 10, 12) * 11, d = pondD(x, z); if (d > -0.35 || d < -2.6 || rdist(x, z, SWIM) < 0.5 || inR([29.0, 37.8, 11.9, 13.5], x, z) || Math.hypot(x - 29.2, z - 10.0) < 1.4 || (stands && vnoise(x * 0.6 + 2.3, z * 0.6 + 8.1) < 0.47)) continue; R.push([x, z, 0.8 + 0.5 * hv(i, 11, 13)]); }
  return R;
}
const lilySpots = () => { const L = []; for (let i = 0; i < 40; i++) { const x = 33.4 + hv(i, 1, 5) * 3.4, z = 13.6 + hv(i, 2, 6) * 5.6; if (pondD(x, z) > -0.6 || inR(BRIDGE, x, z) || rdist(x, z, SWIM) < 0.6) continue; L.push([x, z, 0.2 + 0.08 * hv(i, 3, 7), hv(i, 4, 8) < 0.4]); } return L; };

/** How wet the ground is round the pond, 0..1: by the water's edge and along the overflow. */
export const pondWet = (x, z) => Math.max(1 - sstep(0.25, 1.7, pondD(x, z)), 1 - sstep(0.3, 1.4, segDist(OVER, x, z)));

/**
 * The pond's plants in the detailed build (see nature/plant-shapes.js): reeds and cattails in stands on the planted shelf,
 * rooted on the bed; water lilies, some in flower; shrubs and a few saplings on the banks, away from the water, where
 * keep(x, z) lets them. Returns a group; group.userData.update(t) moves them in the wind.
 */
export function pondPlants(mats, { lilies = true, keep = null } = {}) {
  const group = new THREE.Group(), uTime = { value: 0 }, mat = plantMaterial(mats, uTime), gi = groundIndex(mats);
  const reeds = [], cats = [];
  for (const [x, z, s] of reedSpots(true)) (hv(x, z, 61) < 0.3 ? cats : reeds).push({ x, y: Math.max(h2At(x, z), WL - 0.6), z, s: s * 0.95, yaw: hv(x, z, 14) * 6.283, tone: 0.85 + 0.3 * hv(x, z, 15) });
  group.add(plantInstances(mats, 'reed', reeds, { uTime, mat }), plantInstances(mats, 'cattail', cats, { uTime, mat }));
  if (lilies) {
    const pads = [], blooms = [];
    for (const [x, z, r, bloom] of lilySpots()) (bloom ? blooms : pads).push({ x, y: WL + 0.006, z, s: r / 0.25, sy: 1, yaw: hv(x, z, 16) * 6.283, tone: 0.9 + 0.2 * hv(x, z, 17) });
    group.add(plantInstances(mats, 'lilypad', pads, { uTime, mat }), plantInstances(mats, 'lilyflower', blooms, { uTime, mat }));
  }
  // woody plants: on the meadow, a little back from the water, clear of the vaults, the bridge, the overflow and each other
  const woody = [], steep = (x, z) => Math.abs(h2At(x + 0.4, z) - h2At(x - 0.4, z)) > 0.6 || Math.abs(h2At(x, z + 0.4) - h2At(x, z - 0.4)) > 0.6;
  for (let i = 0; i < 500 && woody.length < 14; i++) {
    const x = 16.5 + hv(i, 71, 3) * 27.5, z = 5.6 + hv(i, 72, 4) * 16.4, d = pondD(x, z);
    if (d < 1.3 || d > 9 || (x < 27.6 && z > 9.2 && z < 20.4) || rdist(x, z, BRIDGE) < 1.6 || segDist(OVER, x, z) < 1.2 || riverDist(x, z) < 1.6 || segDist(LEAT, x, z) < 1.4 || steep(x, z) || earthAt(gi, x, z) > 0.35 || (keep && !keep(x, z)) || woody.some(q => Math.hypot(q.x - x, q.z - z) < 2.8)) continue;
    woody.push({ x, y: h2At(x, z) - 0.02, z, s: 0.8 + 0.45 * hv(i, 74, 6), yaw: hv(i, 75, 7) * 6.283, tone: 0.88 + 0.24 * hv(i, 76, 8), tree: hv(i, 73, 5) < 0.38 });
  }
  group.add(plantInstances(mats, 'shrub', woody.filter(q => !q.tree), { uTime, mat, cast: true }), plantInstances(mats, 'sapling', woody.filter(q => q.tree), { uTime, mat, cast: true }));
  group.userData.update = t => { uTime.value = t; };
  return group;
}

/** Reeds in the planted zone round the swimming zone, as tufts (the simple build). */
export function pondReeds(mats, uTime) {
  const R = reedSpots();
  const im = new THREE.InstancedMesh(tuftGeo(makeRng(77), 5, 0.7, 1.4, 0.05, 0.12), grassMaterial(mats, uTime, mats.si === 0 ? 1 : 0), R.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), a = mats.color('g2'), b = mats.color('g3'), c = new THREE.Color();
  R.forEach(([x, z, s], i) => { e.set(0, hv(x, z, 14) * 6.283, 0); im.setMatrixAt(i, m.compose(new THREE.Vector3(x, WL - 0.05, z), q.setFromEuler(e), new THREE.Vector3(s, s, s))); im.setColorAt(i, c.copy(a).lerp(b, hv(x, z, 15) * 0.6)); });
  im.receiveShadow = true; im.userData.noOutline = true; im.userData.noAO = true; im.name = 'reeds';
  return im;
}

export default {
  id: 'pond',
  name: 'Swimming pond',
  category: 'Terrain',
  description: 'The swimming pond of the new design: planted shelf and deep swimming zone, a sunken rock platform with a deck and a ladder, a footbridge, a wooden flume to a waterfall, the overflow back to the stream, rocks, lilies and reeds.',
  params: {
    banks: { value: true, label: 'Banks (the ground round it)' },
    deck: { value: true, label: 'Platform, deck and ladder' },
    bridge: { value: true, label: 'Footbridge' },
    waterfall: { value: true, label: 'Flume and waterfall' },
    overflow: { value: true, label: 'Overflow to the stream' },
    plants: { value: true, label: 'Plants: reeds and lilies (detailed: also flowers, shrubs, saplings)' },
    meadow: { value: 1, min: 0, max: 1.5, step: 0.05, label: 'Meadow on the banks (detailed build, density)' },
    placement: { value: 'on its own', options: ['on its own', 'in the site'], label: 'Placement' },
  },
  lineup: false,
  create(p, { mats, detail }) {
    const g = new THREE.Group(), inner = new THREE.Group(), B = new Builder(), updates = [];
    B.fine = isFine(mats, detail);
    const wetFilm = mats.real && B.fine ? wetStones(B) : null;   // stones in the water are dark and wet at the waterline
    const uni = { uCol: { value: mats.color('water') }, uTime: { value: 0 }, uFlat: { value: mats.si === 0 ? 1 : 0 } };
    // running water: clear and lit in the Realistic style, drawn otherwise
    const riverMat = mats.real ? flowMaterial(mats, uni.uTime) : riverMaterial(mats); if (!mats.real) riverMat.uniforms = uni;
    const fallMat = mats.real ? fallMaterialClear(uni) : fallMaterial(mats, uni), ribbons = [];
    // clear water over a bed of gravel in the Realistic style, the drawn surface otherwise
    const water = mats.real ? pondWaterClear(mats) : pondWater(mats); inner.add(water); updates.push(water.userData.update);
    if (mats.real) { inner.add(pondBed(mats)); pondBedStones(B); }
    if (p.deck) pondDeck(B);
    const stones = pondStones(B, { lilies: p.plants && !B.fine }); g.userData.stones = stones;   // the detailed build has its own lilies (pondPlants)
    if (p.bridge) B.place({ x: BRIDGE[0], z: (BRIDGE[2] + BRIDGE[3]) / 2 }, () => footbridge(B, { length: BRIDGE[1] - BRIDGE[0], width: BRIDGE[3] - BRIDGE[2], y0: -3.72, rise: 0.32, piers: [33.0 - BRIDGE[0], 35.2 - BRIDGE[0]], ground: (x, z) => h2At(x + BRIDGE[0], z + (BRIDGE[2] + BRIDGE[3]) / 2) }));
    let foot = null;
    if (p.waterfall) {
      const f = flume(B, { path: LEAT, s0: LEATS[OPEN], top: leatH, ground: h2At });
      ribbons.push({ pts: f.water, w: 0.42, speed: 1.1, depth: 0.09, foam: 0.12 });
      const { x: ex, z: ez, dx: edx, dz: edz, y: eh } = f.end;
      for (const [sd, o, r] of [[-1, 0.75, 0.42], [1, 0.95, 0.36], [1, 0.1, 0.3]]) { const x = ex + edx * (0.9 + o * 0.3) - edz * sd * (0.75 + o * 0.3), z = ez + edz * (0.9 + o * 0.3) + edx * sd * (0.75 + o * 0.3); stone(B, 'granite', [x, Math.max(h2At(x, z), WL - 0.12) + r * 0.3, z], [r * 1.35, r * 0.95, r * 1.1], { yaw: Math.atan2(edz, edx) + sd, moss: 0.6, res: 0.65, wet: WL }); }   // granite either side of the fall, kept wet and mossy by the spray
      const fall = [], FH = eh - 0.07 - WL;
      for (let i = 0; i <= 28; i++) { const t = i / 28, o = 0.22 + Math.sqrt(2 * 0.8 * 0.8 * FH * t / 9.81) * 1.05; fall.push([ex + edx * o, eh - 0.07 - FH * t * t * (3 - 2 * t) * 0.35 - FH * t * 0.65, ez + edz * o]); }
      ribbons.push({ pts: fall, w: 0.44, w1: 0.62, fall: true });
      foot = [fall[fall.length - 1][0], fall[fall.length - 1][2], edx, edz]; water.userData.foot?.(foot[0] + edx * 0.25, foot[1] + edz * 0.25);
    }
    if (p.overflow) {
      const op = []; for (let i = 0; i < OVER.length - 1; i++) for (let t = 0; t < 1; t += 0.2) op.push([OVER[i][0] + (OVER[i + 1][0] - OVER[i][0]) * t, 0, OVER[i][1] + (OVER[i + 1][1] - OVER[i][1]) * t]);
      op.push([OVER[OVER.length - 1][0], 0, OVER[OVER.length - 1][1]]); { let y = WL - 0.03; for (const q of op) { y = Math.min(y, h2At(q[0], q[2]) + 0.03); q[1] = y; } }
      ribbons.push({ pts: op, w: 0.35, speed: 0.8, depth: 0.06, foam: 0.16 });
      B.box('stone', 36.85, 37.35, WL - 0.25, WL + 0.12, 15.1, 16.1);
      // river stones along the overflow, here and there, no two alike
      for (let i = 0; i < op.length; i++) for (const s of [-1, 1]) {
        const a = op[i], q = op[Math.min(i + 1, op.length - 1)], dx = q[0] - a[0], dz = q[2] - a[2], l = Math.hypot(dx, dz) || 1; if (hv(a[0] * s, a[2], 41) < 0.62) continue;
        const off = (0.24 + 0.3 * hv(a[0], a[2] * s, 42)) * s, x = a[0] - dz / l * off, z = a[2] + dx / l * off, r = 0.07 + 0.1 * hv(x, z, 43);
        stone(B, 'river', [x, h2At(x, z) + r * 0.2, z], [r * 1.3, r * 0.6, r], { yaw: hv(x, z, 44) * 6.283, res: 0.7, wet: a[1] });
      }
    }
    for (const r of ribbons) inner.add(ribbon(r, riverMat, fallMat));
    if (foot) {
      const [FFX, FFZ, FDX, FDZ] = foot;
      const sp = new THREE.Mesh(new THREE.CircleGeometry(1.15, 40), mats.real ? splashMaterialClear(uni) : splashMaterial(uni)); sp.rotation.x = -Math.PI / 2; sp.position.set(FFX + FDX * 0.25, WL + 0.015, FFZ + FDZ * 0.25); sp.userData.noOutline = true; sp.renderOrder = 1; inner.add(sp);
      if (mats.real) inner.add(fallMist(uni, FFX + FDX * 0.2, WL, FFZ + FDZ * 0.2));
      const N = mats.real ? 110 : 40, fineSpray = mats.real ? 0.4 : 1, spray = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), mats.get('cloud'), N), m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s3 = new THREE.Vector3();
      spray.frustumCulled = false; spray.userData.noOutline = true; spray.name = 'spray'; inner.add(spray);
      const move = t => { for (let i = 0; i < N; i++) {
        const per = 0.9 + 0.5 * hv(i, 21, 3), k = ((t + hv(i, 22, 4) * 5) / per) % 1, a = hv(i, 23, 5) * 6.283, spd = 0.3 + 0.7 * hv(i, 24, 6), up = 0.8 + 1.1 * hv(i, 25, 7), tt = k * per;
        const x = FFX + Math.cos(a) * spd * tt + FDX * 0.15, z = FFZ + Math.sin(a) * spd * tt + FDZ * 0.15, y = WL + up * tt - 4.9 * tt * tt * 0.6, s = (0.022 + 0.03 * hv(i, 26, 8)) * fineSpray * (1 - k * 0.5) * (y > WL ? 1 : 0);
        spray.setMatrixAt(i, m.compose(v.set(x, Math.max(y, WL), z), q, s3.set(s, s, s)));
      } spray.instanceMatrix.needsUpdate = true; };
      move(0); updates.push(move);
    }
    const site = p.placement === 'in the site', face = (x, z) => x >= 26.38 && x <= 27.0 && z >= 10.3 && z <= 19.36, room = (x, z) => x >= 17.8 && x <= 23.15 && z >= 10.8 && z <= 18.85;
    const grows = pondMeadowKeep(stones), growsHere = (x, z) => grows(x, z) && !face(x, z) && !(site && room(x, z));
    if (p.plants && B.fine) { const pl = pondPlants(mats, { keep: growsHere }); inner.add(pl); updates.push(pl.userData.update); }
    else if (p.plants) { const uT = { value: 0 }; inner.add(pondReeds(mats, uT)); updates.push(t => { uT.value = t; }); }
    if (p.banks) {
      inner.add(groundMesh(mats, { x0: 15.5, x1: 44.5, z0: 5, z1: 22.5, design: 'new', skirt: site ? 0 : 1.5, keep: (x, z) => !face(x, z) && !(site && room(x, z)) }));
      g.userData.ownGround = true;
      if (B.fine && p.meadow > 0) {
        const md = meadow(mats, { region: [15.5, 44.5, 5, 22.5], heightAt: h2At, density: p.meadow, keep: growsHere, flowers: p.plants ? 1 : 0, wet: pondWet, stones });
        inner.add(md); updates.push(md.userData.update);
      }
    }
    B.build(inner, mats);
    const film = wetFilm?.(); if (film) inner.add(film);
    updates.push(t => { uni.uTime.value = t; });
    g.userData.update = t => updates.forEach(u => u(t));
    if (p.placement === 'in the site') inner.position.set(-SITE_ORIGIN[0], 0, -SITE_ORIGIN[1]);
    else inner.position.set(-32.5, -(WL + 0.25), -14.5);
    g.add(inner);
    return g;
  },
};

