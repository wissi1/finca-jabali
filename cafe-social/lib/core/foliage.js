import * as THREE from 'three';
import { vnoise } from './random.js';

// A lumpy unit blob: an icosphere pushed in and out by noise, with sphere normals so the toon ramp shades it round.
let BLOB = null;
export function blobGeometry() {
  if (BLOB) return BLOB;
  const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 1 + 0.2 * (vnoise(v.x * 2.2 + 5, v.y * 2.2 + v.z * 1.7) - 0.5) + 0.12 * (vnoise(v.x * 5 + 1, v.z * 5 + v.y * 3) - 0.5);
    n.setXYZ(i, v.x, v.y, v.z); p.setXYZ(i, v.x * k, v.y * k, v.z * k);
  }
  g.userData.shared = true;
  return BLOB = g;
}

let DOT = null;
const dotGeometry = () => DOT || (DOT = new THREE.IcosahedronGeometry(1, 0), DOT.userData.shared = true, DOT);

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();

/**
 * Foliage blobs as one instanced mesh.
 * blobs: [{ x, y, z, sx, sy, sz, rot, key, tone, sway }] — key is a palette key (leafEuc, leafPine, bush …).
 * Returns the mesh; mesh.userData.sway(t) moves the blobs in the wind.
 */
export function foliageMesh(blobs, mats) {
  const mesh = new THREE.InstancedMesh(blobGeometry(), mats.get('white'), blobs.length);
  mesh.name = 'foliage'; mesh.castShadow = mesh.receiveShadow = true; mesh.userData.noCrease = true;   // leaves draw no crease lines
  blobs.forEach((f, i) => mesh.setColorAt(i, _c.copy(mats.color(f.key)).multiplyScalar(f.tone ?? 1)));
  const sway = (t, strength = 1) => {
    for (let i = 0; i < blobs.length; i++) {
      const f = blobs[i], w = (f.sway ?? 0) * 0.28 * strength, ph = f.x * 0.21 + f.z * 0.17;
      _p.set(f.x + (Math.sin(t * 0.9 + ph) + 0.4 * Math.sin(t * 2.3 + ph * 1.7)) * w, f.y, f.z + Math.cos(t * 0.7 + ph) * w * 0.6);
      _e.set(0, f.rot ?? 0, Math.sin(t * 1.1 + ph) * 0.05 * (f.sway ?? 0) * strength);
      mesh.setMatrixAt(i, _m.compose(_p, _q.setFromEuler(_e), _s.set(f.sx, f.sy, f.sz)));
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  };
  sway(0, 0);
  mesh.userData.sway = sway;
  return mesh;
}

/** Small flower dots as one instanced mesh. dots: [{ x, y, z, s, key }] */
export function flowerMesh(dots, mats) {
  const mesh = new THREE.InstancedMesh(dotGeometry(), mats.get('white'), dots.length);
  mesh.name = 'flowers'; mesh.userData.noOutline = true;
  dots.forEach((f, i) => {
    mesh.setMatrixAt(i, _m.compose(_p.set(f.x, f.y, f.z), _q.identity(), _s.set(f.s, f.s * 0.8, f.s)));
    mesh.setColorAt(i, mats.color(f.key));
  });
  return mesh;
}
