// Roofs from the Finca Jabalí walkthrough, in metres, drawn into a Builder.
// Every roof is a slab of thickness t (default 0.09) with an overhang oh past the walls, and a round ridge cap.

/** Gable roof, ridge along z (eaves on the x sides), with plastered gable triangles at both z ends. */
export function gableZ(B, x0, x1, z0, z1, eave, ridge, oh, { key = 'roof', cap = 'roofcap', wall = 'plaster', t = 0.09 } = {}) {
  const s = (ridge - eave) / ((x1 - x0) / 2), xm = (x0 + x1) / 2, E = eave - oh * s, Xa = x0 - oh, Xb = x1 + oh, Za = z0 - oh, Zb = z1 + oh;
  B.slab(key, [[Xa, E, Za], [Xa, E, Zb], [xm, ridge, Zb], [xm, ridge, Za]], t);
  B.slab(key, [[Xb, E, Za], [Xb, E, Zb], [xm, ridge, Zb], [xm, ridge, Za]], t);
  if (wall) for (const z of [z0, z1]) B.poly(wall, [[x0, eave, z], [x1, eave, z], [xm, ridge - 0.06, z]], { n: [0, 0, z === z0 ? -1 : 1], uv: q => [q.x, q.y] });
  if (cap) B.cyl(cap, [xm, ridge + 0.01, Za - 0.03], [xm, ridge + 0.01, Zb + 0.03], 0.1, 0.1, 6, false);
}

/** Gable roof, ridge along x (eaves on the z sides); ohx overhangs the two gable ends separately. */
export function gableX(B, x0, x1, z0, z1, eave, ridge, oh, { ohx = [oh, oh], key = 'roof', cap = 'roofcap', wall = 'plaster', t = 0.09 } = {}) {
  const s = (ridge - eave) / ((z1 - z0) / 2), zm = (z0 + z1) / 2, E = eave - oh * s, Xa = x0 - ohx[0], Xb = x1 + ohx[1], Za = z0 - oh, Zb = z1 + oh;
  B.slab(key, [[Xa, E, Za], [Xb, E, Za], [Xb, ridge, zm], [Xa, ridge, zm]], t);
  B.slab(key, [[Xa, E, Zb], [Xb, E, Zb], [Xb, ridge, zm], [Xa, ridge, zm]], t);
  if (wall) for (const x of [x0, x1]) B.poly(wall, [[x, eave, z0], [x, eave, z1], [x, ridge - 0.06, zm]], { n: [x === x0 ? -1 : 1, 0, 0], uv: q => [q.z, q.y] });
  if (cap) B.cyl(cap, [Xa - 0.03, ridge + 0.01, zm], [Xb + 0.03, ridge + 0.01, zm], 0.1, 0.1, 6, false);
}

/** Hip roof, ridge along z: four slopes, a ridge cap and caps down the four hips. */
export function hipZ(B, x0, x1, z0, z1, eave, ridge, oh, { key = 'roof', cap = 'roofcap', t = 0.09 } = {}) {
  const hx = (x1 - x0) / 2, s = (ridge - eave) / hx, E = eave - oh * s, xm = (x0 + x1) / 2, Xa = x0 - oh, Xb = x1 + oh, Za = z0 - oh, Zb = z1 + oh;
  const r0 = Math.min(Za + hx + oh, (Za + Zb) / 2), r1 = Math.max(Zb - hx - oh, (Za + Zb) / 2);
  B.slab(key, [[Xa, E, Za], [Xa, E, Zb], [xm, ridge, r1], [xm, ridge, r0]], t); B.slab(key, [[Xb, E, Za], [Xb, E, Zb], [xm, ridge, r1], [xm, ridge, r0]], t);
  B.slab(key, [[Xa, E, Za], [Xb, E, Za], [xm, ridge, r0]], t); B.slab(key, [[Xa, E, Zb], [Xb, E, Zb], [xm, ridge, r1]], t);
  if (!cap) return;
  if (r1 - r0 > 0.01) B.cyl(cap, [xm, ridge + 0.01, r0], [xm, ridge + 0.01, r1], 0.1, 0.1, 6, false);
  for (const [cx, cz, rz] of [[Xa, Za, r0], [Xb, Za, r0], [Xa, Zb, r1], [Xb, Zb, r1]]) B.cyl(cap, [cx, E, cz], [xm, ridge + 0.01, rz], 0.08, 0.08, 6, false);
}
