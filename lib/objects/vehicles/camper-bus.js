import { vehicleKit, driveParams, animateWheels } from './kit.js';

export default {
  id: 'camper-bus',
  name: 'Camper bus with roof deck',
  category: 'Vehicles',
  description: 'The white bus from pitch 3: boxy body, raked windscreen, ribbed roof with a hatch, and a wooden deck with a rail on top.',
  params: { ...driveParams, cushion: { value: true, label: 'Roof cushion' } },
  create(p, { mats }) {
    const { g, bx, ext, both, arch, wheels, wheelsOut, finish } = vehicleKit(mats);
    const C = 'van', fz = -1.42, rz = 1.48, wr = 0.34;
    ext(C, [[2.32, 0.42], [2.34, 1.80], [2.25, 1.93], [-2.05, 1.93], [-2.2, 1.84], [-2.33, 1.08], [-2.36, 0.48], [-2.3, 0.42], ...arch(fz, 0.44, wr, 0.42), ...arch(rz, 0.44, wr, 0.42)], -0.92, 0.92);
    for (const [z0, z1] of [[-1.3, -0.22], [-0.06, 1.04], [1.2, 2.16]]) ext('vanWin', [[z0, 1.12], [z1, 1.12], [z1, 1.76], [z0, 1.76]], -0.93, 0.93);   // side windows
    ext('vanWin', [[-2.12, 1.12], [-1.46, 1.12], [-1.46, 1.76], [-2.0, 1.76]], -0.93, 0.93);                                                 // cab windows
    ext('vanWin', [[-2.348, 1.12], [-2.218, 1.8], [-2.205, 1.8], [-2.335, 1.12]], -0.8, 0.8);                                                 // windscreen
    bx('vanWin', -0.76, 0.76, 1.16, 1.72, 2.33, 2.352);                                                                                       // rear window
    bx('dark', -0.78, 0.78, 0.86, 1.0, -2.372, -2.34); both((a, b) => bx('frame', a, b, 0.84, 1.0, -2.38, -2.35), 0.55, 0.82);           // grille band, headlights
    bx('dark', -0.95, 0.95, 0.42, 0.6, -2.5, -2.3); bx('dark', -0.95, 0.95, 0.42, 0.6, 2.3, 2.48);                                         // bumpers
    both((a, b) => {                                                                                                                         // rub strip, door seams
      bx('dark', a, b, 1.02, 1.07, -2.3, 2.3); bx('dark', a, b, 0.48, 1.76, -1.39, -1.375);
      bx('dark', a, b, 0.48, 1.76, -0.15, -0.135); bx('dark', a, b, 0.48, 1.76, 1.11, 1.125);
    }, 0.92, 0.93);
    both((a, b) => bx('suitB', a, b, 0.72, 0.96, 2.33, 2.355), 0.72, 0.9); both((a, b) => bx('dark', a, b, 1.3, 1.44, -2.0, -1.88), 0.92, 1.04);  // tail lights, mirrors
    for (const x of [-0.7, -0.35, 0, 0.35, 0.7]) bx(C, x - 0.04, x + 0.04, 1.93, 1.96, -1.95, 2.18);                                        // roof ribs
    bx(C, -0.5, 0.5, 1.93, 1.99, -1.45, -0.55); bx('vanWin', -0.44, 0.44, 1.99, 2.08, -1.39, -0.61);                                        // roof hatch
    for (const z of [-0.36, 0.9, 2.1]) bx('oldwood', -0.9, 0.9, 1.95, 2.02, z - 0.05, z + 0.05);                                            // deck joists
    for (let x = -0.9; x < 0.89; x += 0.15) bx('wood', x + 0.008, x + 0.142, 2.02, 2.06, -0.42, 2.2);                                       // deck boards
    both((a, b) => bx('dark', a, b, 2.06, 2.5, -0.40, -0.36), 0.84, 0.88); bx('dark', -0.88, 0.88, 2.47, 2.51, -0.40, -0.36);              // rail across the front of the deck
    bx('dark', -0.88, -0.84, 2.06, 2.5, 2.12, 2.16); bx('dark', -0.88, -0.84, 2.47, 2.51, -0.40, 2.16);                                    // side rail
    if (p.cushion) bx('tentC', -0.78, -0.36, 2.06, 2.2, -0.26, 0.16);                                                                        // yellow cushion
    wheels([fz, rz], wr, 0.8);
    finish({ glassOpacity: p.glass });
    animateWheels(g, wheelsOut, p);
    return g;
  },
};
