import * as THREE from 'three';
import { Builder, isFine } from '../../core/builder.js';
import { SITE_ORIGIN } from '../terrain/site.js';
import { vaultProfile, vaultCeiling, vaultCeilingCut, vaultEndWall, vaultWall, vaultShell, archFace, archGlazing, vaultKeys, passageArch, passageBack, passageFaces, passageExtrados, archRib, vaultSurfaceZ, shellRadius, shellRings } from '../parts/barrel-vault.js';
import { saunaStove, saunaBucket } from '../parts/sauna-stove.js';
import { saunaBenches } from '../parts/sauna-bench.js';
import { coldTub, rainShower } from '../parts/bath.js';
import { lounger, sideTable, pottedPlant, towelBench } from '../parts/furniture.js';
import { spiralStair } from '../parts/spiral-stair.js';

// The double vault of the walkthrough's new design (its v3, "blender/build_scene.py"): two barrel vaults under the outbuilding
// and the grass mound east of it. The north vault is the cool room (rain shower, cold tub, towel bench), the south one the rest
// room and, behind a timber front, the sauna. Two arched passages through the middle wall join them; a spiral stair climbs from the
// cool room into the outbuilding. The end face toward the pond has two glazed arches, the north one with the door.
// Site coordinates in metres, absolute heights (the outbuilding's floor today is −1.20).
// The passages: the walkthrough cuts them flat at the vaults' second ring, 1.39 m, too low to walk through; here each is an
// arch, jambs to 1.5 m and its crown at 1.95 m, cutting up into both vaults.

export const VF = -3.8;
export const P = vaultProfile({ floor: VF, spring: 1.0, crown: 2.05, half: 1.6 });
export const VZN = 12.93, VZS = 16.73, VWN = [10.73, 11.33], VWC = [14.53, 15.13], VWS = [18.33, 18.93], VXW = 18.05, VXE = 26.4, VXF = 26.9;
export const VOPEN = [[20.0, 21.2], [22.3, 23.5]], SAUX = 22.0, STOVE = [25.8, 15.6], STR = { x: 18.9, z: 12.93, r: 0.8, w: 0.875 }, RELAX_FLOOR = -1.18;
export const VDOOR = [VZN - 0.45, VZN + 0.45], SDOOR = [15.25, 15.95], FACE_TOP = -1.15, FACE_Z = [10.33, 19.33];
export const PASS = VOPEN.map(([a, b]) => passageArch(P, { x: (a + b) / 2, width: b - a, spring: 1.5, crown: 1.95 }));
/** Where a passage meets each vault at height y: the face of the middle wall below the springing, the vault's strips above it. */
export const passEnds = { north: y => y <= P.sp ? VWC[0] : vaultSurfaceZ(P, VZN, 1, y), south: y => y <= P.sp ? VWC[1] : vaultSurfaceZ(P, VZS, -1, y) };
const passAt = (a, b) => PASS.find(p => Math.abs(p.x - p.h - a) < 1e-6 && Math.abs(p.x + p.h - b) < 1e-6);
const inStair = (x, z) => Math.hypot(x - STR.x, z - STR.z) < STR.w;
const inStairCell = (xa, xb, i, za, zb) => inStair(xa, za) && inStair(xb, za) && inStair(xa, zb) && inStair(xb, zb);

/**
 * The masonry: vault ceilings (cut for the stair and the passages), walls, west end walls, floors, passages, outer shell, end face.
 * In a fine build it is concrete on a tiled floor (vaultKeys); the floor tiles start whole at the glazed end and the north wall.
 */
export function vaultStructure(B, { stair = true, shell = true, face = true } = {}) {
  const { wall: S, floor: F } = vaultKeys(B), tiles = { n: [0, 1, 0], uv: q => [VXE - q.x, q.z - VWN[1]] };
  const xsN = [VXW, 19.8, 20.0, 21.2, 22.3, 23.5, VXE], xsS = [VXW, 20.0, 21.2, 22.3, 23.5, VXE];
  for (let k = 0; k < xsN.length - 1; k++) {
    const a = xsN[k], b = xsN[k + 1], pass = passAt(a, b);
    if (pass) vaultCeilingCut(B, S, P, VZN, a, b, pass, 1); else vaultCeiling(B, S, P, VZN, a, b, P.r, k === 0 && stair ? inStairCell : null);
  }
  for (let k = 0; k < xsS.length - 1; k++) { const a = xsS[k], b = xsS[k + 1], pass = passAt(a, b); if (pass) vaultCeilingCut(B, S, P, VZS, a, b, pass, -1); else vaultCeiling(B, S, P, VZS, a, b); }
  const mid = [[VXW, 20.0], [21.2, 22.3], [23.5, VXE]];
  vaultWall(B, S, P, VWN[1], 1, [[VXW, VXE]]); vaultWall(B, S, P, VWC[0], -1, mid); vaultWall(B, S, P, VWC[1], 1, mid); vaultWall(B, S, P, VWS[0], -1, [[VXW, VXE]]);
  for (const zc of [VZN, VZS]) vaultEndWall(B, S, P, VXW, zc, 1);
  B.poly(F, [[VXW, VF, VWN[1]], [VXE, VF, VWN[1]], [VXE, VF, VWC[0]], [VXW, VF, VWC[0]]], tiles);
  B.poly(F, [[VXW, VF, VWC[1]], [VXE, VF, VWC[1]], [VXE, VF, VWS[0]], [VXW, VF, VWS[0]]], { ...tiles, uv: q => [VXE - q.x, q.z - VWC[1]] });
  // passages: the floor, and the jambs and arch through the wall and up into both vaults
  for (const pass of PASS) {
    const a = pass.x - pass.h, b = pass.x + pass.h;
    B.poly(F, [[a, VF, VWC[0]], [b, VF, VWC[0]], [b, VF, VWC[1]], [a, VF, VWC[1]]], tiles);
    passageFaces(B, S, pass, passEnds.north, passEnds.south);
  }
  if (shell) {
    // the shells are open where the passages run through them, or they would hang into the passages as beams; and the passages
    // rise higher than the groove where the two shells meet: there each gets its own arched covering
    const backs = PASS.map(pass => passageBack(pass)), Rs = shellRadius(P), north = y => vaultSurfaceZ(P, VZN, 1, y, Rs), south = y => vaultSurfaceZ(P, VZS, -1, y, Rs);
    vaultShell(B, S, P, VZN, VXW, VXE, { sides: [true, false], skip: stair ? inStairCell : null, cuts: backs.map(pass => ({ pass, side: 1 })) });
    vaultShell(B, S, P, VZS, VXW, VXE, { sides: [false, true], cuts: backs.map(pass => ({ pass, side: -1 })) });
    for (const back of backs) passageExtrados(B, S, back, north, south, { rings: shellRings(P) });
  }
  if (face) archFace(B, P, { x0: VXE, x1: VXF, zs: [VZN, VZS], z0: FACE_Z[0], z1: FACE_Z[1], top: FACE_TOP, key: S });
}

/** Glazing in both arches: the north one (cool room) with the door, open outwards; the south one (sauna) fixed and lit warm. */
export function vaultGlazing(B) {
  archGlazing(B, P, VXE + 0.05, VZN, { door: VDOOR });
  archGlazing(B, P, VXE + 0.05, VZS, { glow: true, mullions: [-0.6, 0.6] });
}

/** The cool room in the north vault: rain shower with a glass screen, cold tub, the cushioned bench with towels, a plant by the door. */
export function coolRoom(B) {
  const z0 = VWN[1];
  const wall = y => VF + y <= P.sp ? 0 : vaultSurfaceZ(P, VZN, -1, VF + y) - z0;                     // the vault leaning in above its springing
  B.place({ x: 20.75, y: VF, z: z0 }, () => rainShower(B, { screenTop: z => Math.min(-1.8, P.arcH(VZN, z0 + z) - 0.04) - VF, wall }));
  B.place({ x: 22.9, y: VF, z: z0 + 0.72, yaw: Math.PI }, () => coldTub(B));
  B.place({ x: 26.0, y: VF, z: z0, yaw: Math.PI }, () => towelBench(B, { cushions: true, hooks: false }));
  B.place({ x: 25.9, y: VF, z: 14.1 }, () => pottedPlant(B));
}

/** The rest room in the west part of the south vault: two loungers, a side table with tea, a rug, a plant. */
export function restRoom(B) {
  [16.0, 17.2].forEach((z0, i) => B.place({ x: 19.6, y: VF, z: z0 + 0.35 }, () => lounger(B, { seed: i + 1 })));
  B.place({ x: 21.1, y: VF, z: 17.0 }, () => sideTable(B));
  B.box('straw', 18.5, 21.5, VF + 0.004, VF + 0.012, 15.5, 18.1);
  B.place({ x: 18.4, y: VF, z: 15.45 }, () => pottedPlant(B, { size: 1.2, leaves: 12 }));
}

/**
 * The sauna in the east part of the south vault: timber front with a glass door and a glass panel, wood lining, duckboards,
 * two tiers of benches, the stove with its flue up through the mound. passage: the glazed passage from the cool room.
 */
export function saunaRoom(B, { passage = true, door = 'open' } = {}) {
  const G2 = VOPEN[1];
  for (let zb = VWC[1]; zb < VWS[0] - 0.01; zb += 0.095) {
    const z0 = zb, z1 = Math.min(zb + 0.095, VWS[0]), top = P.arcH(VZS, (z0 + z1) / 2) - 0.01;
    if (z1 > SDOOR[0] && z0 < SDOOR[1]) continue;
    const segs = z1 > 16.1 && z0 < 17.4 ? [[VF, VF + 0.9], [VF + 1.9, top]] : [[VF, top]];
    for (const [h0, h1] of segs) if (h1 > h0 + 0.01) B.box('wood', SAUX, SAUX + 0.08, h0, h1, z0 + 0.003, z1 - 0.003);
  }
  B.box('glass', SAUX + 0.02, SAUX + 0.035, VF + 0.9, VF + 1.9, 16.1, 17.4);
  if (door === 'open') {               // swung open into the rest room, against the front
    B.box('glass', SAUX - 0.67, SAUX - 0.01, VF + 0.03, VF + 1.81, SDOOR[1] - 0.0275, SDOOR[1] - 0.0125);
    for (const y of [VF + 0.05, VF + 1.8]) B.box('oldwood', SAUX - 0.68, SAUX, y - 0.03, y + 0.03, SDOOR[1] - 0.045, SDOOR[1]);
    B.cyl('oldwood', [SAUX - 0.6, VF + 0.95, SDOOR[1] - 0.06], [SAUX - 0.6, VF + 1.25, SDOOR[1] - 0.06], 0.02, 0.02, 6);
  } else {
    const za = SDOOR[0] + 0.01, zb = SDOOR[1] - 0.01, x = SAUX + 0.04, leaf = [[x, VF + 0.03, za], [x, VF + 0.03, zb], [x, P.arcH(VZS, zb) - 0.03, zb], [x, P.arcH(VZS, za) - 0.03, za]];   // the leaf follows the arch
    B.poly('glass', leaf, { n: [1, 0, 0] }); B.poly('glass', leaf, { n: [-1, 0, 0] });
    B.box('oldwood', SAUX - 0.005, SAUX + 0.06, VF + 0.02, VF + 0.08, SDOOR[0], SDOOR[1]);
    B.cyl('oldwood', [SAUX - 0.04, VF + 0.95, SDOOR[0] + 0.1], [SAUX - 0.04, VF + 1.25, SDOOR[0] + 0.1], 0.02, 0.02, 6);
  }
  // wood lining under the vault and on both walls
  if (passage) {
    vaultCeiling(B, 'wood', P, VZS, SAUX + 0.08, G2[0], P.r - 0.03); vaultCeilingCut(B, 'wood', P, VZS, G2[0], G2[1], PASS[1], -1, P.r - 0.03); vaultCeiling(B, 'wood', P, VZS, G2[1], VXE - 0.02, P.r - 0.03);
    for (const [a, c] of [[SAUX + 0.08, G2[0]], [G2[1], VXE - 0.02]]) B.box('wood', a, c, VF, P.sp, VWC[1], VWC[1] + 0.03);
    // the passage from the cool room is glazed: you look into the sauna from the cold tub. A pane in the arch, oak posts, sill and an arched head
    const G = PASS[1], pane = G.outline().map(([x, y]) => [x, y, VWC[1] + 0.02]);
    B.poly('glass', pane, { n: [0, 0, 1] }); B.poly('glass', pane, { n: [0, 0, -1] });
    for (const x of [G2[0] + 0.03, G.x, G2[1] - 0.03]) B.box('oldwood', x - 0.03, x + 0.03, VF, G.top(x) - 0.03, VWC[1] - 0.01, VWC[1] + 0.05);
    B.box('oldwood', G2[0], G2[1], VF, VF + 0.06, VWC[1] - 0.01, VWC[1] + 0.05);
    archRib(B, 'oldwood', G, VWC[1] - 0.01, VWC[1] + 0.05);
  } else {
    vaultCeiling(B, 'wood', P, VZS, SAUX + 0.08, VXE - 0.02, P.r - 0.03);
    B.box('wood', SAUX + 0.08, VXE - 0.02, VF, P.sp, VWC[1], VWC[1] + 0.03);
  }
  B.box('wood', SAUX + 0.08, VXE - 0.02, VF, P.sp, VWS[0] - 0.03, VWS[0]);
  for (let x = SAUX + 0.1; x < VXE - 0.1; x += 0.12) B.box('wood', x, x + 0.09, VF, VF + 0.03, VWC[1] + 0.05, 16.9);       // duckboards
  B.place({ x: SAUX + 0.1, y: VF, z: VWS[0] - 0.03 }, () => saunaBenches(B, { length: VXE - 0.05 - SAUX - 0.1 }));
  B.place({ x: STOVE[0], y: VF, z: STOVE[1], yaw: Math.PI / 2 }, () => saunaStove(B, { flue: 0.86 - VF }));
  B.place({ x: 22.7, y: VF + 0.55, z: 16.95 }, () => saunaBucket(B));                                                                                          // on the lower bench
  B.box('glow', SAUX + 0.15, VXE - 0.1, VF + 0.95, VF + 0.98, 17.53, 17.56);                                                                                   // light strip under the bench
}

/** The spiral stair from the cool room up into the outbuilding, and the stairwell through the fill above the vault. */
export function vaultStair(B, { well = true } = {}) {
  const F = RELAX_FLOOR;
  B.place({ x: STR.x, y: VF, z: STR.z }, () => spiralStair(B, { height: F - VF, radius: STR.r }));
  if (!well) return;
  const W = STR.w;
  for (let k = 0; k < 48; k++) {
    const a0 = 2 * Math.PI * k / 48, a1 = 2 * Math.PI * (k + 1) / 48, am = (a0 + a1) / 2, p0 = [STR.x + W * Math.cos(a0), STR.z + W * Math.sin(a0)], p1 = [STR.x + W * Math.cos(a1), STR.z + W * Math.sin(a1)];
    const b0 = Math.min(P.arcH(VZN, p0[1]), -1.35) - 0.03, b1 = Math.min(P.arcH(VZN, p1[1]), -1.35) - 0.03;
    B.poly('plaster', [[p0[0], b0, p0[1]], [p1[0], b1, p1[1]], [p1[0], F, p1[1]], [p0[0], F, p0[1]]], { n: [-Math.cos(am), 0, -Math.sin(am)] });
  }
}

/** Stand a site-frame build on its floor at the origin with its arches facing −z, or leave it in the site frame (lines up with house and terrain). */
export function placeVault(inner, placement, centre) {
  const g = new THREE.Group();
  if (placement === 'in the site') inner.position.set(-SITE_ORIGIN[0], 0, -SITE_ORIGIN[1]);
  else { inner.position.set(-centre[0], -VF, -centre[1]); g.rotation.y = Math.PI / 2; }
  g.add(inner);
  return g;
}

export default {
  id: 'vaulted-cellar',
  name: 'Vaulted cellar',
  category: 'Buildings',
  description: 'The double barrel vault of the new design: the cool room with rain shower and cold tub in the north vault, the rest room and the sauna in the south one, two arched passages between them, a spiral stair up into the outbuilding, and a glazed arched end face toward the pond. Placed in the site it lines up with the house and the terrain, under the outbuilding.',
  params: {
    rooms: { value: true, label: 'Cool room and rest room' },
    sauna: { value: true, label: 'Sauna' },
    stair: { value: true, label: 'Spiral stair' },
    glazing: { value: true, label: 'Glazed arches' },
    shell: { value: true, label: 'Outer masonry' },
    cut: { value: 1.25, min: 0.3, max: 3.6, step: 0.05, label: 'Cut at height (m, 3.6 = whole)' },
    placement: { value: 'on its floor', options: ['on its floor', 'in the site'], label: 'Placement' },
  },
  create(p, { mats, detail }) {
    const inner = new THREE.Group(), B = new Builder();
    B.fine = isFine(mats, detail);
    if (p.cut < 3.6) B.clipY = VF + p.cut;
    vaultStructure(B, { stair: p.stair, shell: p.shell });
    if (p.glazing) vaultGlazing(B);
    if (p.rooms) { coolRoom(B); restRoom(B); }
    if (p.sauna) saunaRoom(B);
    if (p.stair) vaultStair(B);
    B.build(inner, mats);
    return placeVault(inner, p.placement, [22.3, 14.83]);
  },
};
