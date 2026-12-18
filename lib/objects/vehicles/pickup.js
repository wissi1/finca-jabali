import { vehicleKit, driveParams, animateWheels } from './kit.js';

export default {
  id: 'pickup',
  name: 'Double-cab pickup',
  category: 'Vehicles',
  description: 'The blue double-cab pickup from pitch 0, with an aluminium dropside bed and a slatted headboard.',
  params: { ...driveParams },
  create(p, { mats }) {
    const { g, bx, ext, both, arch, wheels, wheelsOut, finish } = vehicleKit(mats);
    const C = 'pickup', fz = -1.62, rz = 1.48, wr = 0.37;
    ext(C, [[0.25, 0.42], [0.25, 1.1], [-1.42, 1.12], [-2.45, 1.03], [-2.62, 0.93], [-2.64, 0.56], [-2.55, 0.42], ...arch(fz, 0.47, wr, 0.42)], -0.88, 0.88);
    ext('vanWin', [[-1.42, 1.11], [-0.93, 1.70], [0.15, 1.72], [0.22, 1.11]], -0.79, 0.79);        // cab glass
    ext(C, [[-0.97, 1.69], [-0.9, 1.77], [0.15, 1.79], [0.17, 1.70]], -0.81, 0.81);                 // roof
    both((a, b) => {                                                                                // A, B and C pillars
      ext(C, [[-1.42, 1.11], [-1.3, 1.11], [-0.85, 1.71], [-0.95, 1.71]], a, b);
      ext(C, [[-0.44, 1.11], [-0.34, 1.11], [-0.34, 1.72], [-0.44, 1.72]], a, b);
      ext(C, [[0.06, 1.11], [0.22, 1.11], [0.15, 1.72], [0.03, 1.72]], a, b);
    }, 0.785, 0.805);
    both((a, b) => { bx('dark', a, b, 0.5, 1.1, -1.37, -1.355); bx('dark', a, b, 0.5, 1.1, -0.40, -0.385); }, 0.88, 0.89);   // door seams
    both((a, b) => bx('dark', a, b, 1.2, 1.32, -1.26, -1.14), 0.88, 1.0);                                                   // mirrors
    bx('dark', -0.9, 0.9, 0.40, 0.62, -2.72, -2.56); bx('dark', -0.55, 0.55, 0.66, 0.9, -2.665, -2.6);                      // bumper, grille
    both((a, b) => bx('frame', a, b, 0.72, 0.88, -2.66, -2.6), 0.6, 0.83);                                                   // headlights
    bx('dark', -0.45, 0.45, 0.42, 0.88, 0.25, 2.4); bx('metal', -0.93, 0.93, 0.88, 0.96, 0.38, 2.52);                        // chassis, bed floor
    both((a, b) => bx('metal', a, b, 0.96, 1.26, 0.38, 2.52), 0.89, 0.93); bx('metal', -0.93, 0.93, 0.96, 1.26, 2.48, 2.52); // dropsides, tailgate
    bx('metal', -0.93, 0.93, 0.96, 1.02, 0.38, 0.44); both((a, b) => bx('metal', a, b, 1.02, 1.78, 0.38, 0.44), 0.86, 0.93); // headboard frame
    bx('metal', -0.93, 0.93, 1.72, 1.78, 0.38, 0.44); for (let y = 1.12; y < 1.7; y += 0.13) bx('dark', -0.86, 0.86, y, y + 0.025, 0.39, 0.43);
    both((a, b) => { bx('dark', a, b, 0.80, 0.87, 1.02, 1.94); bx('suitB', a, b, 0.70, 0.84, 2.52, 2.55); }, 0.64, 0.92);   // mudguards, tail lights
    wheels([fz, rz], wr, 0.78);
    finish({ glassOpacity: p.glass });
    animateWheels(g, wheelsOut, p);
    return g;
  },
};
