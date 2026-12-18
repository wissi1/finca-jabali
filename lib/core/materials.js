import * as THREE from 'three';
import { PAL, STYLES, DOUBLE_SIDED, styleIndex } from './palette.js';
import { sstep } from './random.js';
import { createRealisticMaterials } from './realistic.js';
import { drawSurface } from './drawn.js';

// Toon light ramps: the red channel is the light level for N·L from -1 to 1, one ramp per style.
const RAMPS = [0, 1, 2].map(si => {
  const n = 256, a = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const x = i / (n - 1) * 2 - 1; let v;
    if (si === 0) v = x < 0.04 ? 0.0 : x < 0.5 ? 0.6 : 1.0;
    else if (si === 1) v = Math.pow(sstep(-0.3, 0.95, x), 0.85);
    else v = 0.42 * sstep(-0.05, 0.08, x) + 0.3 * sstep(0.16, 0.28, x) + 0.28 * sstep(0.6, 0.74, x);
    a[i * 4] = a[i * 4 + 1] = a[i * 4 + 2] = Math.round(v * 255); a[i * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(a, n, 1, THREE.RGBAFormat);
  t.minFilter = t.magFilter = si === 0 ? THREE.NearestFilter : THREE.LinearFilter;
  t.generateMipmaps = false; t.needsUpdate = true;
  return t;
});

/**
 * A material set for one style. `get(key)` returns one shared material per palette key: a toon material in the drawn
 * styles, a physically based one in the Realistic style.
 * Objects never create their own colours: they ask for a palette key, so a style switch recolours everything.
 */
export function createMaterials(style = 0) {
  const si = styleIndex(style);
  if (STYLES[si].pbr) return createRealisticMaterials(si);
  const cache = new Map();
  const get = (key, opt = {}) => {
    const id = key + (Object.keys(opt).length ? JSON.stringify(opt) : '');
    if (cache.has(id)) return cache.get(id);
    if (!PAL[key]) throw new Error(`no palette entry "${key}"`);
    const m = new THREE.MeshToonMaterial({
      color: PAL[key][si], gradientMap: RAMPS[si],
      side: DOUBLE_SIDED.has(key) ? THREE.DoubleSide : THREE.FrontSide, ...opt,
    });
    m.userData.key = key;
    if (key === 'glass') { Object.assign(m, { transparent: true, opacity: 0.32, depthWrite: false }); m.userData.seeThrough = true; }   // windows: the room behind shows, tinted
    drawSurface(m, key, si);   // laid surfaces (masonry, paving, concrete, tiles): units, joints and the style's texture
    cache.set(id, m);
    return m;
  };
  const color = key => new THREE.Color(PAL[key][si]);
  const owns = m => [...cache.values()].includes(m);
  const dispose = () => { cache.forEach(m => m.dispose()); cache.clear(); };
  return { si, style: STYLES[si], get, color, owns, dispose };
}

/**
 * Inverted-hull outlines in screen space: every mesh under `root` gets a back-face twin pushed out along its normal
 * by `width` pixels. Works for instanced meshes too (they share the instance matrices, so swaying foliage keeps its outline).
 */
export function addOutlines(root, { color = '#1b1830', width = 1.6 } = {}) {
  const mat = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  mat.userData.outline = true;
  const uWidth = { value: width }, uRes = { value: new THREE.Vector2(1, 1) };
  mat.onBeforeCompile = sh => {
    sh.uniforms.uWidth = uWidth; sh.uniforms.uRes = uRes;
    sh.vertexShader = 'uniform float uWidth; uniform vec2 uRes;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec3 oN = normal;
      #ifdef USE_INSTANCING
        oN = mat3(instanceMatrix) * oN;
      #endif
      vec4 oC = projectionMatrix * vec4(normalize(normalMatrix * oN), 0.0);
      gl_Position.xy += normalize(oC.xy + 1e-6) * uWidth * 2.0 / uRes * gl_Position.w;`);
  };
  const hulls = [];
  root.traverse(o => {
    if (!o.isMesh || o.userData.noOutline || o.material?.userData?.outline || o.material?.userData?.seeThrough) return;
    let h;
    if (o.isInstancedMesh) { h = new THREE.InstancedMesh(o.geometry, mat, o.count); h.instanceMatrix = o.instanceMatrix; }
    else h = new THREE.Mesh(o.geometry, mat);
    h.castShadow = h.receiveShadow = false; h.raycast = () => {}; h.userData.hull = true;
    hulls.push([o, h]);
  });
  hulls.forEach(([o, h]) => o.add(h));
  return {
    setResolution: (w, h) => uRes.value.set(w, h),
    setWidth: w => { uWidth.value = w; },
    remove: () => { hulls.forEach(([o, h]) => o.remove(h)); mat.dispose(); },
  };
}
