import * as THREE from 'three';
import { Builder, isFine } from '../../core/builder.js';
import { vaultCeiling, vaultCeilingCut, vaultWall, vaultShell, archFace, archGlazing, vaultKeys, passageFaces, passageBack, passageExtrados, passageMouth, vaultSurfaceZ, shellRadius, shellRings } from '../parts/barrel-vault.js';
import { P, VF, VZS, VWC, VWS, VXE, VXF, VOPEN, PASS, passEnds, SAUX, FACE_TOP, saunaRoom, placeVault } from './vaults.js';

// The vault sauna on its own: the east end of the south vault, from the sauna's timber front to the warm glazed arch toward
// the pond. Everything inside is the same build as in the vaulted cellar (saunaRoom), so the two stay alike.

export default {
  id: 'sauna',
  name: 'Vault sauna',
  category: 'Buildings',
  description: 'The sauna in the south vault: a timber front with a glass door, wood lining under the arch, duckboards, two tiers of benches, the stove with its stones and flue, and the arch toward the pond glazed and glowing warm.',
  params: {
    door: { value: 'open', options: ['open', 'closed'], label: 'Glass door' },
    passage: { value: false, label: 'Glazed passage to the cool room' },
    vault: { value: true, label: 'Stone vault round it' },
    glazing: { value: true, label: 'Glazed arch' },
    cut: { value: 1.35, min: 0.3, max: 3.6, step: 0.05, label: 'Cut at height (m, 3.6 = whole)' },
    placement: { value: 'on its floor', options: ['on its floor', 'in the site'], label: 'Placement' },
  },
  create(p, { mats, detail }) {
    const inner = new THREE.Group(), B = new Builder(), G2 = VOPEN[1];
    B.fine = isFine(mats, detail);
    const { wall: S, floor: F } = vaultKeys(B);
    if (p.cut < 3.6) B.clipY = VF + p.cut;
    if (p.vault) {
      const back = passageBack(PASS[1]), Rs = shellRadius(P), zs = VZS - P.half - 0.5;          // zs: the outer face of the masonry on the passage's side
      if (!p.passage) vaultCeiling(B, S, P, VZS, SAUX, VXE);
      else {
        // the arched passage from the cool room, cut off at the masonry's outer face: it runs through the wall and up into the
        // vault, with its own mouth in that face and an arched covering where it rises out of the vault's shell
        vaultCeiling(B, S, P, VZS, SAUX, G2[0]); vaultCeilingCut(B, S, P, VZS, G2[0], G2[1], PASS[1], -1); vaultCeiling(B, S, P, VZS, G2[1], VXE);
        passageFaces(B, S, PASS[1], () => zs, passEnds.south);
        B.poly(F, [[G2[0], VF, zs], [G2[1], VF, zs], [G2[1], VF, VWC[1]], [G2[0], VF, VWC[1]]], { n: [0, 1, 0], uv: q => [VXE - q.x, q.z - VWC[1]] });
        passageExtrados(B, S, back, () => zs, y => vaultSurfaceZ(P, VZS, -1, y, Rs), { rings: shellRings(P), down: P.cy + Rs * Math.sin(P.a0) });
        passageMouth(B, S, PASS[1], back, zs, -1, VF - 0.3);
      }
      vaultWall(B, S, P, VWC[1], 1, p.passage ? [[SAUX, G2[0]], [G2[1], VXE]] : [[SAUX, VXE]]);
      vaultWall(B, S, P, VWS[0], -1, [[SAUX, VXE]]);
      vaultShell(B, S, P, VZS, SAUX, VXE, { back: 'ring', cuts: p.passage ? [{ pass: back, side: -1 }] : [] });
      archFace(B, P, { x0: VXE, x1: VXF, zs: [VZS], z0: VZS - 2.6, z1: VZS + 2.6, top: FACE_TOP, key: S });
    }
    B.poly(F, [[SAUX, VF, VWC[1]], [VXE, VF, VWC[1]], [VXE, VF, VWS[0]], [SAUX, VF, VWS[0]]], { n: [0, 1, 0], uv: q => [VXE - q.x, q.z - VWC[1]] });
    if (p.glazing) archGlazing(B, P, VXE + 0.05, VZS, { glow: true, mullions: [-0.6, 0.6] });
    saunaRoom(B, { passage: p.passage, door: p.door });
    B.build(inner, mats);
    return placeVault(inner, p.placement, [(SAUX + VXF) / 2, VZS]);
  },
};
