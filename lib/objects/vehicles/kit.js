import * as THREE from 'three';
import { Builder } from '../../core/builder.js';

/**
 * Drawing kit for vehicles. Local frame: front towards -z, x across, y up from the ground.
 * Side profiles are [z, y] outlines extruded across x.
 */
export function vehicleKit(mats) {
  const B = new Builder(), I = new THREE.Matrix4(), g = new THREE.Group(), wheelsOut = [];
  const bx = (key, x0, x1, y0, y1, z0, z1) => B.geo(key, new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), new THREE.Matrix4().makeTranslation((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
  const ext = (key, pts, x0, x1) => {
    const geo = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))), { depth: x1 - x0, bevelEnabled: false, curveSegments: 1 });
    B.geo(key, geo, new THREE.Matrix4().set(0, 0, -1, x1, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1)); geo.dispose();
  };
  const both = (f, a, b) => { f(-b, -a); f(a, b); };   // mirror a part to both sides
  const arch = (zc, r, cy, yb) => {
    const a0 = Math.asin((yb - cy) / r), o = [];
    for (let k = 0; k <= 10; k++) { const a = Math.PI - a0 - (Math.PI - 2 * a0) * k / 10; o.push([zc + r * Math.cos(a), cy + r * Math.sin(a)]); }
    return o;
  };
  const wheels = (zs, r, xw) => {
    for (const z of zs) for (const s of [-1, 1]) {
      const WB = new Builder(), steer = new THREE.Group(), spin = new THREE.Group();
      WB.geo('tyre', new THREE.CylinderGeometry(r, r, 0.24, 16).rotateZ(Math.PI / 2), I);
      WB.geo('metal', new THREE.CylinderGeometry(r * 0.52, r * 0.52, 0.26, 12).rotateZ(Math.PI / 2), I);
      for (let k = 0; k < 2; k++) WB.geo('dark', new THREE.BoxGeometry(0.27, 0.06, r * 0.86).rotateX(k * Math.PI / 2), I);   // a dark cross on the hub, so the turning shows
      steer.position.set(s * xw, r, z); steer.add(spin); WB.build(spin, mats); g.add(steer);
      wheelsOut.push({ steer, spin, r, front: z < 0 });
    }
  };
  const finish = ({ glassOpacity = 0.45 } = {}) => {
    B.build(g, mats);
    g.traverse(o => { if (o.isMesh && o.material.userData.key === 'vanWin' && glassOpacity < 1) { o.material = o.material.clone(); Object.assign(o.material, { transparent: true, opacity: glassOpacity, depthWrite: false }); o.userData.noOutline = true; } });
    return g;
  };
  return { B, g, bx, ext, both, arch, wheels, wheelsOut, finish };
}

export const driveParams = {
  speed: { value: 0, min: -3, max: 8, step: 0.1, label: 'Wheel speed (m/s)' },
  steer: { value: 0, min: -0.6, max: 0.6, step: 0.01, label: 'Steer' },
  glass: { value: 0.45, min: 0.1, max: 1, step: 0.05, label: 'Glass opacity' },
};

/** Steering angle now, wheel spin every frame. */
export function animateWheels(g, wheels, p) {
  for (const w of wheels) if (w.front) w.steer.rotation.y = -p.steer;
  g.userData.update = (t, dt) => { for (const w of wheels) w.spin.rotation.x -= p.speed * Math.min(dt, 0.1) / w.r; };
}
