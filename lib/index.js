// Finca Jabalí three.js library: every object, plus the core it is built from.
//
//   import { objects, createMaterials, build } from './lib/index.js';
//   const mats = createMaterials('ink');
//   scene.add(build('eucalyptus', { height: 18 }, mats));
//
// An object definition is a plain module:
//   { id, name, category, description, params: { name: { value, min, max, step, label } | { value: bool } | { value, options } },
//     create(params, { mats, detail }) → THREE.Object3D }
// detail: 'auto' (the style's: fine in Realistic, simple in the drawn styles), 'simple' or 'fine', in any style (isFine).
// The returned object may carry userData.update(t, dt) for animation (wind, walking, wheels),
// and userData.ownGround = true when it brings its own ground (a viewer should then hide its own).
// def.lineup holds parameter overrides (or false to leave it out) for showing it next to the others (e.g. the house without its site).

import eucalyptus from './objects/nature/eucalyptus.js';
import eucalyptusGrove from './objects/nature/eucalyptus-grove.js';
import pine from './objects/nature/pine.js';
import bush from './objects/nature/bush.js';
import meadowPlants from './objects/nature/meadow-plants.js';
import boar from './objects/animals/boar.js';
import dryStoneWallDef from './objects/structures/dry-stone-wall.js';
import gardenTable from './objects/structures/garden-table.js';
import danceDeck from './objects/structures/dance-deck.js';
import washingLine from './objects/structures/washing-line.js';
import tent from './objects/structures/tent.js';
import piglet from './objects/animals/piglet.js';
import terrain from './objects/terrain/terrain.js';
import stream from './objects/terrain/stream.js';
import vaultedCellar from './objects/buildings/vaults.js';
import sauna from './objects/buildings/sauna.js';
import stones from './objects/parts/stones.js';
import saunaStoveDef, { saunaBucketDef } from './objects/parts/sauna-stove.js';
import saunaBenchDef from './objects/parts/sauna-bench.js';
import { coldTubDef, rainShowerDef } from './objects/parts/bath.js';
import { loungerDef, sideTableDef, pottedPlantDef, towelBenchDef, chairDef, dayBedDef, armchairDef, coffeeTableDef, bookshelfDef, pendantLampDef } from './objects/parts/furniture.js';
import footbridgeDef from './objects/parts/footbridge.js';
import flumeDef from './objects/parts/flume.js';
import pond from './objects/terrain/pond.js';
import relaxRoomDef from './objects/buildings/relax-room.js';
import spiralStairDef from './objects/parts/spiral-stair.js';
import barrelVaultDef from './objects/parts/barrel-vault.js';
import roofDef from './objects/parts/roof.js';
import fincaHouse from './objects/buildings/finca-house.js';
import granary from './objects/buildings/granary.js';
import breadOvenDef from './objects/buildings/bread-oven.js';
import carport from './objects/buildings/carport.js';
import pickup from './objects/vehicles/pickup.js';
import camperBus from './objects/vehicles/camper-bus.js';
import primitives from './objects/three/primitives.js';

export { Builder, isFine, DETAILS } from './core/builder.js';
export { createMaterials, addOutlines } from './core/materials.js';
export { PAL, STYLES, colorOf } from './core/palette.js';
// the Realistic style: its surfaces and sky (realistic.js), the renderer set-up for it (realistic-render.js), geometry for fine parts (shapes.js)
export { SURFACES, skyEnvironment, surfaceSteps } from './core/realistic.js';
export { textureSteps } from './core/textures.js';
export { realisticRendering } from './core/realistic-render.js';
export { drawnRendering, drawSurface, LAID } from './core/drawn.js';
export { SoftenPass, SOFTEN_GLSL } from './core/soften.js';      // the distance blur both renderers take as their `soften` option
export { rod, turned, roundedRect, roundedPoly, ribbon, sweep, sweepAxis, board, pillow, tube, soften, leafBlade } from './core/shapes.js';
export { foliageMesh, flowerMesh, blobGeometry } from './core/foliage.js';
export { makeRng, vnoise, fbm, clamp, sstep } from './core/random.js';
export { finish } from './core/steps.js';
export { makeBoar, poseBoar } from './objects/animals/boar.js';
export { dryStoneWall } from './objects/structures/dry-stone-wall.js';
export { chair } from './objects/structures/garden-table.js';
export { breadOven } from './objects/buildings/bread-oven.js';
export { gableX, gableZ, hipZ } from './core/roofs.js';
export { SITE_ORIGIN, hAt, hAtNew, yardAt, riverNear, groundMesh, paintedGround, paintedGroundSteps, groundIndex } from './objects/terrain/site.js';
export { streamSurface, streamStones } from './objects/terrain/stream.js';
export { grassTufts } from './objects/terrain/grass.js';
export { meadow, meadowSteps, meadowMaterial, plantMaterial, plantInstances, LOD as MEADOW_LOD } from './objects/terrain/meadow.js';
export { PLANT_KINDS, plantGeos } from './objects/nature/plant-shapes.js';
export { pondWater, pondDeck, pondStones, pondReeds, POND, WL as POND_LEVEL } from './objects/terrain/pond.js';
export { relaxRoom } from './objects/buildings/relax-room.js';
export { farLand } from './objects/terrain/terrain.js';
// parts: small pieces written at the origin, placed into bigger objects with B.place({ x, y, z, yaw }, () => part(B, …))
export { boulder, pebble, stoneSill, stonePile, stone } from './objects/parts/stones.js';
export { STONES, STONE_KINDS, stoneGeometry, fineStone, stoneRng, wetStones } from './objects/parts/stones-fine.js';
export { saunaStove, saunaBucket } from './objects/parts/sauna-stove.js';
export { saunaBenches } from './objects/parts/sauna-bench.js';
export { coldTub, rainShower } from './objects/parts/bath.js';
export { lounger, sideTable, pottedPlant, towelBench, dayBed, armchair, coffeeTable, bookshelf, pendantLamp } from './objects/parts/furniture.js';
export { finePottedPlant } from './objects/parts/plant-fine.js';
export { fineTowelBench } from './objects/parts/bench-fine.js';
export { fineColdTub } from './objects/parts/tub-fine.js';
export { fineLounger, fineSideTable } from './objects/parts/furniture-fine.js';
export { eucalyptusTree, eucalyptusMesh, eucalyptusForest, eucalyptusForestSteps, fallingLeaves, mouldRadius, EUC_SHAPES } from './objects/nature/eucalyptus-fine.js';
export { fineRainShower } from './objects/parts/shower-fine.js';
export { fineSaunaStove, fineSaunaBucket } from './objects/parts/sauna-fine.js';
export { staves, hoop } from './objects/parts/tub-fine.js';
export { footbridge } from './objects/parts/footbridge.js';
export { flume } from './objects/parts/flume.js';
export { spiralStair } from './objects/parts/spiral-stair.js';
export { vaultProfile, vaultCeiling, vaultCeilingCut, vaultEndWall, vaultWall, vaultShell, archFace, archGlazing, vaultKeys, passageArch, passageBack, passageFaces, passageExtrados, passageMouth, archRib, vaultSurfaceZ, shellRadius, shellRings } from './objects/parts/barrel-vault.js';
export { vaultStructure, vaultGlazing, coolRoom, restRoom, saunaRoom, vaultStair, PASS, passEnds } from './objects/buildings/vaults.js';

export const objects = [
  eucalyptus, eucalyptusGrove, pine, bush, meadowPlants,
  boar, piglet,
  terrain, stream, pond,
  fincaHouse, granary, breadOvenDef, carport, vaultedCellar, sauna, relaxRoomDef,
  dryStoneWallDef, gardenTable, danceDeck, washingLine, tent,
  pickup, camperBus,
  stones, saunaStoveDef, saunaBucketDef, saunaBenchDef, coldTubDef, rainShowerDef, towelBenchDef, loungerDef, sideTableDef, pottedPlantDef, chairDef,
  dayBedDef, armchairDef, coffeeTableDef, bookshelfDef, pendantLampDef,
  spiralStairDef, barrelVaultDef, roofDef, footbridgeDef, flumeDef,
  ...primitives,
];

export const byId = Object.fromEntries(objects.map(o => [o.id, o]));

/** Default parameter values of an object definition, with overrides. */
export const defaults = (def, overrides = {}) => ({ ...Object.fromEntries(Object.entries(def.params).map(([k, v]) => [k, v.value])), ...overrides });

/** Builds an object by id (or definition) with partial params; detail: 'auto', 'simple' or 'fine' (isFine). */
export function build(idOrDef, params = {}, mats, { detail = 'auto' } = {}) {
  const def = typeof idOrDef === 'string' ? byId[idOrDef] : idOrDef;
  if (!def) throw new Error(`unknown object "${idOrDef}"`);
  const obj = def.create(defaults(def, params), { mats, detail });
  obj.name ||= def.id;
  obj.userData.def = def.id;
  return obj;
}
