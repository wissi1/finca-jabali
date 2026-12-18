import * as THREE from 'three';
import { Builder, isFine } from '../../core/builder.js';
import { makeRng } from '../../core/random.js';
import { boulder, pebble, stoneSill, wetStones } from '../parts/stones.js';
import { stoneRng } from '../parts/stones-fine.js';
import { RIV, RIVS, riverNear, hAt, groundMesh, TX0, TX1, TZ0, TZ1, SITE_ORIGIN } from './site.js';
import { ripples } from '../../core/textures.js';

// The stream through the finca: water level that only ever falls (pools and small drops), its own surface shader with
// darker pools, light shallow edges, white water below each drop and streaks drifting downstream; stones in and along it.

const riverVert = `attribute vec4 aRiv; varying vec2 vUv; varying vec4 vR; varying vec3 vW;
  void main(){ vUv = uv; vR = aRiv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const riverFrag = `uniform vec3 uCol; uniform float uTime, uFlat; varying vec2 vUv; varying vec4 vR; varying vec3 vW;
  float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hs(i), hs(i + vec2(1, 0)), f.x), mix(hs(i + vec2(0, 1)), hs(i + vec2(1, 1)), f.x), f.y); }
  void main(){
    float e = abs(vUv.x * 2.0 - 1.0) / vR.x;           // 0 in the middle, 1 at the bank
    float foam = vR.z, deep = clamp(vR.y * 2.2, 0.0, 1.0) * (1.0 - smoothstep(0.35, 1.0, e));
    float tau = vUv.y - uTime;                          // drifts downstream at the local speed
    vec3 shallow = mix(uCol, vec3(0.62, 0.53, 0.37), 0.42);
    vec3 c = mix(shallow, uCol * 0.9, smoothstep(0.98, 0.55, e)); c = mix(c, uCol * 0.55, deep * 0.8);
    float st = vn(vec2(vUv.x * 7.0, tau * 1.6)) * vn(vec2(vUv.x * 3.0 + 9.0, tau * 0.7));
    float fo = vn(vec2(vUv.x * 9.0, tau * 5.0) + vec2(0.0, vn(vec2(vUv.x * 4.0, tau * 2.0)) * 2.0));
    float white = smoothstep(0.74 - foam * 0.3, 0.86 - foam * 0.26, fo) * smoothstep(0.15, 0.55, foam);
    float shore = smoothstep(0.86, 0.98, e) * smoothstep(0.6, 0.8, vn(vec2(vW.x * 3.0 + vW.z * 2.0, uTime * 0.6)));
    float glint = smoothstep(0.9, 0.97, vn(vec2(vW.x * 6.0 + uTime * 0.7, vW.z * 6.0 - uTime * 0.5))) * (1.0 - foam);
    if (uFlat > 0.5) {
      c = e > 0.8 ? shallow : (deep > 0.5 ? uCol * 0.74 : uCol);
      float s2 = step(0.68, st) * step(e, 0.7); c = mix(c, vec3(1.0), s2 * 0.6);
      c = mix(c, vec3(1.0), step(0.5, white + shore * 0.6));
    } else {
      c = mix(c, c * 1.2 + 0.05, smoothstep(0.5, 0.85, st) * (0.35 + foam * 0.6) * (1.0 - e * 0.6));
      c = mix(c, vec3(1.0), white * 0.85 + shore * 0.25 + glint * 0.4);
    }
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }`;

/** The stream's water material (needs the aRiv attribute: half width share, depth, white water); uniforms.uTime moves it. */
export function riverMaterial(mats) {
  return new THREE.ShaderMaterial({
    uniforms: { uCol: { value: mats.color('water') }, uTime: { value: 0 }, uFlat: { value: mats.si === 0 ? 1 : 0 } },
    vertexShader: riverVert, fragmentShader: riverFrag, side: THREE.DoubleSide,
  });
}

/**
 * Running water in the Realistic style: clear, lit like the pond's (it mirrors the sky and glitters in the sun), see-through
 * where it is shallow, with ripples that run downstream at the speed of the water and stretch where it is fast, and white
 * water where it breaks. Needs the attributes aRiv (the water's share of the sheet's width, depth 0..1, white water, the
 * sheet's width in metres), aFlow (the way it runs in x and z, its depth in metres) and aLen (metres along the course),
 * and uv (across 0..1, time of travel along the course). uTime: { value } moves it.
 */
export function flowMaterial(mats, uTime = { value: 0 }) {
  const uni = { uTime, uRip: { value: ripples().normalMap }, uShallow: { value: new THREE.Color('#347a6d') }, uDeep: { value: new THREE.Color('#155049') } };
  // under a hazy sky a mirror of it is only grey, so it mirrors less than still water and shows its own colour and its streaks
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.1, metalness: 0, transparent: true, envMapIntensity: 0.45, side: THREE.DoubleSide });
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = 'attribute vec4 aRiv; attribute vec3 aFlow; attribute float aLen; varying vec4 vR; varying vec3 vFl, vWp; varying vec2 vFuv; varying float vLen;\n' + sh.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vR = aRiv; vFl = aFlow; vFuv = uv; vLen = aLen; vWp = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = `uniform float uTime; uniform sampler2D uRip; uniform vec3 uShallow, uDeep; varying vec4 vR; varying vec3 vFl, vWp; varying vec2 vFuv; varying float vLen;
      float fHs(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float fVn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(fHs(i), fHs(i + vec2(1, 0)), f.x), mix(fHs(i + vec2(0, 1)), fHs(i + vec2(1, 1)), f.x), f.y); }
      // noise at p = (metres across, metres along the course), sc to the metre each way, carried downstream at v (m/s): two sets that take turns
      float fFlowN(vec2 p, float v, vec2 sc){ float t0 = fract(uTime * 0.3), t1 = fract(uTime * 0.3 + 0.5); return mix(fVn(vec2(p.x, p.y - v * t0 * 3.3) * sc), fVn(vec2(p.x, p.y - v * t1 * 3.3) * sc + 7.3), abs(t0 * 2.0 - 1.0)); }\n` + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      float fE = abs(vFuv.x * 2.0 - 1.0) / vR.x, fFoam = vR.z, fTau = vFuv.y - uTime, fAcross = vFuv.x * vR.w;   // fE: 0 in the middle, 1 at the bank
      vec3 fEye = normalize(cameraPosition - vWp);
      float fSpd = 0.35 + 1.5 * fFoam; vec2 fVel = normalize(vFl.xy + vec2(1e-4, 0.0)) * fSpd, fP = vec2(fAcross, vLen);
      float fDep = vFl.z * (1.0 - smoothstep(0.55, 1.0, fE) * 0.8);
      float fThick = 1.0 - exp(-fDep / max(abs(fEye.y), 0.25) * 1.5), fFres = 0.02 + 0.98 * pow(1.0 - abs(fEye.y), 5.0);
      diffuseColor.rgb = mix(uShallow, uDeep, 1.0 - exp(-fDep * 2.2));
      diffuseColor.a = max(mix(0.5, 0.93, fThick), fFres * 0.85);
      // streaks drawn out along the flow, lighter where the water runs over something
      float fSt = fVn(vec2(fAcross * 8.0, fTau * 1.6)) * fVn(vec2(fAcross * 3.5 + 9.0, fTau * 0.7));
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.7 + 0.05, smoothstep(0.22, 0.55, fSt) * (0.55 + fFoam) * (1.0 - 0.5 * smoothstep(0.6, 1.0, fE)));
      // white water: broken where it falls, in threads along the streaks below, a thin line of it at the bank
      float fo = fFlowN(fP, fSpd, vec2(10.0, 3.4)) * 0.42 + fFlowN(fP, fSpd, vec2(27.0, 9.0)) * 0.34 + fFlowN(fP, fSpd, vec2(64.0, 23.0)) * 0.24;   // drawn out along the flow
      float fWhite = smoothstep(0.58 - fFoam * 0.2, 0.72 - fFoam * 0.2, fo) * smoothstep(0.1, 0.5, fFoam);
      fWhite = max(fWhite, smoothstep(0.42, 0.56, fSt) * smoothstep(0.45, 0.62, fo) * (0.25 + fFoam * 1.6) * 0.7);
      fWhite = max(fWhite, smoothstep(0.86, 0.97, fE) * smoothstep(0.55, 0.75, fFlowN(fP, fSpd * 0.3, vec2(9.0, 5.0))) * 0.4);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.96), fWhite); diffuseColor.a = max(diffuseColor.a, fWhite * 0.95);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n      roughnessFactor = mix(roughnessFactor, 1.0, fWhite);')
      .replace('#include <normal_fragment_maps>', `
      {
        // ripples carried along by the water, steeper where it is rough. They are drawn at their true size on the ground and
        // moved downstream for a few seconds at a time, two sets taking turns, so they never stretch or shear
        float t0 = fract(uTime * 0.3), t1 = fract(uTime * 0.3 + 0.5); vec2 q = vWp.xz;
        vec2 ra = texture2D(uRip, (q - fVel * t0 * 3.3) * 1.6).xy + texture2D(uRip, (q - fVel * t0 * 3.3) * 0.6 + 0.37).xy * 1.3 - 1.15;
        vec2 rb = texture2D(uRip, (q - fVel * t1 * 3.3) * 1.6 + 0.51).xy + texture2D(uRip, (q - fVel * t1 * 3.3) * 0.6 + 0.83).xy * 1.3 - 1.15;
        vec2 sl = mix(ra, rb, abs(t0 * 2.0 - 1.0)) * 2.0 * (1.6 + fFoam * 2.4) * (1.0 - fWhite * 0.6);
        normal = normalize((viewMatrix * vec4(normalize(vec3(-sl.x, 1.0, sl.y)), 0.0)).xyz);
      }`);
  };
  mat.customProgramCacheKey = () => 'flow-water';
  mat.userData.uTime = uTime;
  return mat;
}

/** The stream's water surface: flat across, falling along the course. mesh.userData.update(t) moves the water. */
export function streamSurface(mats, { speed = 1 } = {}) {
  const pos = [], uv = [], rv = [], fl = [], ln = [], idx = [], C = mats.real ? [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1] : [-1, -0.5, 0, 0.5, 1], NC = C.length; let tau = 0;
  for (let i = 0; i < RIV.length; i++) {
    const p = RIV[i], a = RIV[Math.max(0, i - 1)], b = RIV[Math.min(RIV.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l, W = p.hw + 0.4;
    if (i) { const ds = RIVS[i] - RIVS[i - 1], sl = Math.max(0, RIV[i - 1].wl - p.wl) / ds; tau += ds / (0.35 + 2.6 * Math.min(1, sl * 3) + 0.4 * p.foam); }
    for (const c of C) { const x = p.x + nx * c * W, z = p.z + nz * c * W; pos.push(x, p.wl, z); uv.push(c * 0.5 + 0.5, tau); rv.push(p.hw / W, Math.min(1, p.dep), p.foam, 2 * W); fl.push(nz, -nx, Math.max(0, p.wl - hAt(x, z))); ln.push(RIVS[i]); }
    if (i) for (let q = 0; q < NC - 1; q++) { const a0 = (i - 1) * NC + q, a1 = a0 + 1, b0 = i * NC + q, b1 = b0 + 1; idx.push(a0, b0, a1, a1, b0, b1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aRiv', new THREE.Float32BufferAttribute(rv, 4)); g.setAttribute('aFlow', new THREE.Float32BufferAttribute(fl, 3)); g.setAttribute('aLen', new THREE.Float32BufferAttribute(ln, 1));
  g.setIndex(idx); g.computeVertexNormals();
  // clear, lit water in the Realistic style, the drawn surface otherwise
  const mat = mats.real ? flowMaterial(mats) : riverMaterial(mats), uTime = mats.real ? mat.userData.uTime : mat.uniforms.uTime;
  const m = new THREE.Mesh(g, mat);
  m.name = 'water'; m.userData.noOutline = true; m.receiveShadow = !!mats.real;
  m.userData.update = t => { uTime.value = t * speed; };
  return m;
}

/**
 * Stones: a sill of stones at the head of each drop, boulders on the banks, pebbles in the shallows (see the Stones part).
 * Field stone and river stones; built in detail when B.fine is set, the boulders above the water with moss on some, those
 * on the bank sunk into it. Returns the boulders as [{ x, z, r }] (for the meadow to grow round).
 */
export function streamStones(B, { seed = 1, boulders = 90, pebbles = 160 } = {}) {
  const rng = makeRng(seed * 7717), { rnd, R } = rng, big = [];
  const inT = (x, z) => x > TX0 + 1.5 && x < TX1 - 1.5 && z > TZ0 + 1.5 && z < TZ1 - 1.5;
  const side = i => { const a = RIV[Math.max(0, i - 1)], b = RIV[Math.min(RIV.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return [-(b.z - a.z) / l, (b.x - a.x) / l]; };
  for (let i = 1; i < RIV.length - 1; i++) {
    const p = RIV[i]; if (!(p.foam > 0.45 && RIV[i - 1].foam <= 0.45) || !inT(p.x, p.z)) continue; if (rnd() < 0.35) continue;
    const [nx, nz] = side(i); stoneSill(B, rng, p.x, p.z, nx, nz, p.hw, RIV[i - 1].wl, 'field', { res: 0.65, wet: RIV[i - 1].wl });
  }
  for (let i = 0; i < boulders; i++) {
    const k = 2 + (rnd() * (RIV.length - 4) | 0), p = RIV[k]; if (!inT(p.x, p.z)) continue;
    const [nx, nz] = side(k), sd = rnd() < 0.5 ? -1 : 1, u = sd * (p.hw + R(-0.15, 0.7)), x = p.x + nx * u, z = p.z + nz * u, s = R(0.18, 0.62) * (rnd() < 0.15 ? 1.5 : 1);
    const y = Math.max(hAt(x, z), p.wl - 0.1), m = stoneRng(x, 0, z, 9).rnd();                // moss on some of those out of the water
    const dry = y > p.wl + 0.05;
    boulder(B, rng, x, y, z, s, 'field', { res: 0.65, moss: dry && m < 0.6 ? 0.25 + m : 0, sit: dry ? 0.2 : 0.42, wet: p.wl });
    if (dry) big.push({ x, z, r: s * 1.1 });
  }
  for (let i = 0; i < pebbles; i++) {
    const k = 2 + (rnd() * (RIV.length - 4) | 0), p = RIV[k]; if (!inT(p.x, p.z)) continue;
    const [nx, nz] = side(k), u = (rnd() < 0.5 ? -1 : 1) * p.hw * R(0.55, 1.0), x = p.x + nx * u + R(-0.2, 0.2), z = p.z + nz * u + R(-0.2, 0.2);
    pebble(B, x, p.wl - 0.03, z, R(0.05, 0.12), 'river', { res: 0.65, wet: p.wl });
  }
  return big;
}

export const nearStream = (x, z, m) => { const n = riverNear(x, z); return !!n && n.d < n.hw + m; };

export default {
  id: 'stream',
  name: 'Stream',
  category: 'Terrain',
  description: 'The stream along the low side of the finca: pools and small drops, white water below each drop, stones in and along it, and the bed it has cut.',
  params: {
    banks: { value: true, label: 'Banks (the ground along it)' },
    width: { value: 4, min: 1, max: 7, step: 0.5, label: 'Bank width (m)' },
    stones: { value: true, label: 'Stones' },
    speed: { value: 1, min: 0, max: 3, step: 0.05, label: 'Flow speed' },
    seed: { value: 1, min: 1, max: 999, step: 1, label: 'Stone seed' },
  },
  lineup: false,
  create(p, { mats, detail }) {
    const g = new THREE.Group(), inner = new THREE.Group();
    const water = streamSurface(mats, { speed: p.speed }); inner.add(water);
    if (p.stones) { const B = new Builder(); B.fine = isFine(mats, detail); const film = mats.real && B.fine ? wetStones(B) : null; streamStones(B, { seed: p.seed }); B.build(inner, mats); const fm = film?.(); if (fm) inner.add(fm); }
    if (p.banks) {
      const xs = RIV.map(q => q.x), zs = RIV.map(q => q.z), pad = p.width + 2;
      inner.add(groundMesh(mats, { x0: Math.min(...xs) - pad, x1: Math.max(...xs) + pad, z0: Math.min(...zs) - pad, z1: Math.max(...zs) + pad, keep: (x, z) => nearStream(x, z, p.width) }));
      g.userData.ownGround = true;
    }
    g.userData.update = t => water.userData.update(t);
    inner.position.set(-SITE_ORIGIN[0], 0, -SITE_ORIGIN[1]);
    g.add(inner);
    return g;
  },
};
