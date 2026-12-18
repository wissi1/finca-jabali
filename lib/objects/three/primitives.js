import * as THREE from 'three';

// The built-in three.js geometries, each with its constructor arguments as parameters.
// They are here as a reference next to the finca objects: what three.js gives you, and what the parameters do.

const look = {
  colour: { value: 'roof', options: ['roof', 'plaster', 'stone', 'wood', 'leafEuc', 'pickup', 'tentC', 'water', 'boar'], label: 'Colour' },
  material: { value: 'toon', options: ['toon', 'standard', 'lambert', 'normal', 'basic'], label: 'Material' },
  flat: { value: false, label: 'Flat shading' },
};

function material(p, mats) {
  const color = mats.color(p.colour);
  switch (p.material) {
    case 'standard': return new THREE.MeshStandardMaterial({ color, flatShading: p.flat, roughness: 0.6, side: THREE.DoubleSide });
    case 'lambert': return new THREE.MeshLambertMaterial({ color, flatShading: p.flat, side: THREE.DoubleSide });
    case 'normal': return new THREE.MeshNormalMaterial({ flatShading: p.flat, side: THREE.DoubleSide });
    case 'basic': return new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
    default: {
      const m = mats.get(p.colour).clone();
      m.flatShading = p.flat; m.side = THREE.DoubleSide;
      return m;
    }
  }
}

const prim = (id, name, description, params, make, lift = true) => ({
  id: 'three-' + id, name, category: 'three.js basics', description,
  params: { ...params, ...look },
  docs: `https://threejs.org/docs/#api/en/geometries/${name}`,
  create(p, { mats }) {
    const geo = make(p), mesh = new THREE.Mesh(geo, material(p, mats));
    mesh.castShadow = mesh.receiveShadow = true;
    if (lift) { geo.computeBoundingBox(); mesh.position.y = -geo.boundingBox.min.y; }
    const g = new THREE.Group(); g.add(mesh);
    return g;
  },
});

const n = (value, min, max, step, label) => ({ value, min, max, step, label });
const seg = (value, min = 1, max = 64) => n(value, min, max, 1);
const PI2 = Math.PI * 2;

export default [
  prim('box', 'BoxGeometry', 'A cuboid. Segments split each face into a grid.', {
    width: n(1, 0.1, 5, 0.05), height: n(1, 0.1, 5, 0.05), depth: n(1, 0.1, 5, 0.05),
    widthSegments: seg(1, 1, 16), heightSegments: seg(1, 1, 16), depthSegments: seg(1, 1, 16),
  }, p => new THREE.BoxGeometry(p.width, p.height, p.depth, p.widthSegments, p.heightSegments, p.depthSegments)),

  prim('capsule', 'CapsuleGeometry', 'A cylinder with half-spheres on both ends.', {
    radius: n(0.5, 0.05, 3, 0.05), length: n(1, 0, 5, 0.05), capSegments: seg(4, 1, 32), radialSegments: seg(12, 3, 64),
  }, p => new THREE.CapsuleGeometry(p.radius, p.length, p.capSegments, p.radialSegments)),

  prim('circle', 'CircleGeometry', 'A flat disc or pie slice, facing +z.', {
    radius: n(1, 0.1, 5, 0.05), segments: seg(32, 3, 128), thetaStart: n(0, 0, PI2, 0.01), thetaLength: n(PI2, 0.01, PI2, 0.01),
  }, p => new THREE.CircleGeometry(p.radius, p.segments, p.thetaStart, p.thetaLength)),

  prim('cone', 'ConeGeometry', 'A cone. With 4 radial segments it becomes the finca tents.', {
    radius: n(1, 0.05, 5, 0.05), height: n(2, 0.1, 6, 0.05), radialSegments: seg(16, 3, 64), heightSegments: seg(1, 1, 32), openEnded: { value: false },
    thetaStart: n(0, 0, PI2, 0.01), thetaLength: n(PI2, 0.01, PI2, 0.01),
  }, p => new THREE.ConeGeometry(p.radius, p.height, p.radialSegments, p.heightSegments, p.openEnded, p.thetaStart, p.thetaLength)),

  prim('cylinder', 'CylinderGeometry', 'A cylinder or truncated cone. The Builder\'s cyl() and every trunk use it.', {
    radiusTop: n(1, 0, 5, 0.05), radiusBottom: n(1, 0, 5, 0.05), height: n(2, 0.1, 6, 0.05), radialSegments: seg(16, 3, 64), heightSegments: seg(1, 1, 32),
    openEnded: { value: false }, thetaStart: n(0, 0, PI2, 0.01), thetaLength: n(PI2, 0.01, PI2, 0.01),
  }, p => new THREE.CylinderGeometry(p.radiusTop, p.radiusBottom, p.height, p.radialSegments, p.heightSegments, p.openEnded, p.thetaStart, p.thetaLength)),

  prim('dodecahedron', 'DodecahedronGeometry', 'Twelve pentagons. Detail subdivides towards a sphere.', {
    radius: n(1, 0.1, 5, 0.05), detail: seg(0, 0, 5),
  }, p => new THREE.DodecahedronGeometry(p.radius, p.detail)),

  prim('extrude', 'ExtrudeGeometry', 'A 2D shape pushed into depth, with optional bevels. The vehicles are extruded side profiles.', {
    points: seg(5, 3, 12), outer: n(1, 0.2, 3, 0.05), inner: n(0.5, 0.1, 3, 0.05), depth: n(0.4, 0.01, 3, 0.01),
    bevelEnabled: { value: true }, bevelThickness: n(0.1, 0, 0.5, 0.01), bevelSize: n(0.08, 0, 0.5, 0.01), bevelSegments: seg(3, 1, 12),
  }, p => {
    const s = new THREE.Shape();
    for (let i = 0; i < p.points * 2; i++) { const a = i / (p.points * 2) * PI2 + Math.PI / 2, r = i % 2 ? p.inner : p.outer; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    return new THREE.ExtrudeGeometry(s, { depth: p.depth, bevelEnabled: p.bevelEnabled, bevelThickness: p.bevelThickness, bevelSize: p.bevelSize, bevelSegments: p.bevelSegments });
  }),

  prim('icosahedron', 'IcosahedronGeometry', 'Twenty triangles. Detail 2 with noise is the finca foliage blob.', {
    radius: n(1, 0.1, 5, 0.05), detail: seg(0, 0, 6),
  }, p => new THREE.IcosahedronGeometry(p.radius, p.detail)),

  prim('lathe', 'LatheGeometry', 'A profile line spun around the y axis — vases, bottles, bowls.', {
    segments: seg(24, 3, 64), phiStart: n(0, 0, PI2, 0.01), phiLength: n(PI2, 0.01, PI2, 0.01), belly: n(0.6, 0.1, 1.5, 0.01), neck: n(0.2, 0.05, 1, 0.01),
  }, p => {
    const pts = [];
    for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push(new THREE.Vector2(0.15 + p.belly * Math.sin(t * Math.PI) ** 1.5 * (1 - t * 0.4) + (t > 0.8 ? (t - 0.8) * 5 * (p.neck - 0.15) : 0), t * 2)); }
    return new THREE.LatheGeometry(pts, p.segments, p.phiStart, p.phiLength);
  }),

  prim('octahedron', 'OctahedronGeometry', 'Eight triangles.', {
    radius: n(1, 0.1, 5, 0.05), detail: seg(0, 0, 5),
  }, p => new THREE.OctahedronGeometry(p.radius, p.detail)),

  prim('plane', 'PlaneGeometry', 'A flat rectangle facing +z; the usual start for terrain and water.', {
    width: n(2, 0.1, 10, 0.1), height: n(2, 0.1, 10, 0.1), widthSegments: seg(1, 1, 64), heightSegments: seg(1, 1, 64),
  }, p => new THREE.PlaneGeometry(p.width, p.height, p.widthSegments, p.heightSegments)),

  prim('ring', 'RingGeometry', 'A flat ring or arc.', {
    innerRadius: n(0.5, 0, 5, 0.05), outerRadius: n(1, 0.1, 5, 0.05), thetaSegments: seg(32, 3, 128), phiSegments: seg(1, 1, 16),
    thetaStart: n(0, 0, PI2, 0.01), thetaLength: n(PI2, 0.01, PI2, 0.01),
  }, p => new THREE.RingGeometry(p.innerRadius, p.outerRadius, p.thetaSegments, p.phiSegments, p.thetaStart, p.thetaLength)),

  prim('sphere', 'SphereGeometry', 'A UV sphere. The boar is built from scaled copies of one of these.', {
    radius: n(1, 0.1, 5, 0.05), widthSegments: seg(32, 3, 64), heightSegments: seg(16, 2, 64),
    phiStart: n(0, 0, PI2, 0.01), phiLength: n(PI2, 0.01, PI2, 0.01), thetaStart: n(0, 0, Math.PI, 0.01), thetaLength: n(Math.PI, 0.01, Math.PI, 0.01),
  }, p => new THREE.SphereGeometry(p.radius, p.widthSegments, p.heightSegments, p.phiStart, p.phiLength, p.thetaStart, p.thetaLength)),

  prim('tetrahedron', 'TetrahedronGeometry', 'Four triangles.', {
    radius: n(1, 0.1, 5, 0.05), detail: seg(0, 0, 5),
  }, p => new THREE.TetrahedronGeometry(p.radius, p.detail)),

  prim('torus', 'TorusGeometry', 'A doughnut.', {
    radius: n(1, 0.1, 5, 0.05), tube: n(0.4, 0.01, 2, 0.01), radialSegments: seg(12, 2, 64), tubularSegments: seg(48, 3, 200), arc: n(PI2, 0.01, PI2, 0.01),
  }, p => new THREE.TorusGeometry(p.radius, p.tube, p.radialSegments, p.tubularSegments, p.arc)),

  prim('torus-knot', 'TorusKnotGeometry', 'A tube wound around a torus p times one way and q times the other.', {
    radius: n(1, 0.1, 5, 0.05), tube: n(0.3, 0.01, 2, 0.01), tubularSegments: seg(96, 3, 300), radialSegments: seg(8, 3, 32), p: seg(2, 1, 12), q: seg(3, 1, 12),
  }, p => new THREE.TorusKnotGeometry(p.radius, p.tube, p.tubularSegments, p.radialSegments, p.p, p.q)),

  prim('tube', 'TubeGeometry', 'A tube along any curve; here a helix.', {
    turns: n(3, 0.5, 10, 0.25), radius: n(1, 0.2, 3, 0.05), rise: n(2.5, 0, 6, 0.05), tube: n(0.15, 0.01, 1, 0.01),
    tubularSegments: seg(128, 8, 400), radialSegments: seg(8, 3, 32),
  }, p => {
    const curve = new THREE.Curve(); curve.getPoint = (t, v = new THREE.Vector3()) => v.set(Math.cos(t * PI2 * p.turns) * p.radius, t * p.rise, Math.sin(t * PI2 * p.turns) * p.radius);
    return new THREE.TubeGeometry(curve, p.tubularSegments, p.tube, p.radialSegments, false);
  }),
];
