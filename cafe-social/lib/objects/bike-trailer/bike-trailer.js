import * as THREE from 'three';
import { Builder, isFine } from '../../core/builder.js';
import { trailerLines, trailerFrame, trailerDeck, trailerWheel, trailerHitch, redBand, WHEEL, DECK_Y } from './parts.js';

// The bike trailer chapter: the whole trailer, and each of its parts to look at alone.

const size = {
  length: { value: 0.87, min: 0.6, max: 1.4, step: 0.01, label: 'Deck length (m)' },
  width: { value: 0.54, min: 0.36, max: 0.8, step: 0.01, label: 'Deck width (m)' },
};
const hitch = { value: 90, min: -90, max: 90, step: 1, label: 'Clamp turned to the left (°)' };
const speed = { value: 0, min: -3, max: 8, step: 0.1, label: 'Wheel speed (m/s)' };
const D2R = Math.PI / 180;

// a wheel in a group of its own, so it can turn; the left one faces the other way
const wheel = (mats, fine, at, left, tape) => {
  const spin = new THREE.Group(), hub = new THREE.Group(), B = new Builder(); B.fine = fine;
  B.place({ yaw: left ? Math.PI : 0 }, () => trailerWheel(B, { tape })); B.build(spin, mats);
  hub.position.set(...at); hub.add(spin); return { hub, spin };
};
const turning = (g, spins, v) => { g.userData.update = (t, dt) => { for (const s of spins) s.rotation.x -= v * Math.min(dt, 0.1) / WHEEL.r; }; };

export default {
  id: 'bike-trailer', name: 'Bike trailer', category: 'Trailer',
  description: 'A home-welded flatbed trailer for a bicycle: green tube and angle iron, two softwood boards 54 × 87 cm, 12-inch wheels boxed in beside the deck, and a bow that rises to a clamp at seat post height. Built from two photographs. With the detailed builds (the Realistic style draws them, any style can) it has its weld beads, the paint worn through on the rails, the tyres\' tread, the star knob and spring of the clamp, and the red band at the back.',
  params: { ...size, hitch, band: { value: true, label: 'Red band at the back' }, tape: { value: true, label: 'Yellow tape on the left hub' }, speed },
  create(p, { mats, detail }) {
    const g = new THREE.Group(), B = new Builder(), L = trailerLines(p), W = L.wheel; B.fine = isFine(mats, detail);
    trailerFrame(B, p); trailerDeck(B, p);
    B.place({ x: L.hitch[0], y: L.hitch[1], z: L.hitch[2] - 0.008, yaw: p.hitch * D2R }, () => trailerHitch(B));
    if (p.band) B.place({ x: -L.xr + 0.032, y: L.rail, z: L.end[2] }, () => redBand(B));
    B.build(g, mats);
    const ws = [wheel(mats, B.fine, [-W.x, W.y, W.z], true, p.tape), wheel(mats, B.fine, [W.x, W.y, W.z], false, false)];
    ws.forEach(w => g.add(w.hub)); turning(g, ws.map(w => w.spin), p.speed);
    g.userData.wheels = ws.map(w => w.spin);                               // for something bigger that rolls the trailer along itself
    return g;
  },
};

const part = (id, name, description, params, draw) => ({
  id, name, category: 'Parts', description, params,
  create(p, { mats, detail }) { const g = new THREE.Group(), B = new Builder(); B.fine = isFine(mats, detail); draw(B, p); B.build(g, mats); return g; },
});

export const trailerFrameDef = part('trailer-frame', 'Frame', 'The trailer\'s welded frame alone, at its height above the ground: angle iron round the deck, the rail on its posts, the bow with its two crossbars, the handle, and the boxes that carry the axles.', { ...size }, (B, p) => trailerFrame(B, p));
export const trailerDeckDef = part('trailer-deck', 'Deck', 'The two softwood boards of the deck, a wide and a narrow one, lying on the ground.', { ...size }, (B, p) => B.place({ y: 0.018 - DECK_Y }, () => trailerDeck(B, p)));
export const trailerHitchDef = part('trailer-hitch', 'Hitch clamp', 'The clamp that holds the trailer to the bicycle: aluminium jaws round a ball, closed by a star knob against a spring, and a toothed block for the seat post.', {}, B => B.place({ y: 0.046, z: 0.07 }, () => trailerHitch(B)));
export const trailerWheelDef = {
  id: 'trailer-wheel', name: 'Wheel', category: 'Parts',
  description: 'A 12-inch wheel: a pneumatic tyre with a lightning tread on a dished disc, with its hub, bolts and valve.',
  params: { tape: { value: true, label: 'Yellow tape round the hub' }, speed },
  create(p, { mats, detail }) { const g = new THREE.Group(), w = wheel(mats, isFine(mats, detail), [0, WHEEL.r, 0], false, p.tape); g.add(w.hub); turning(g, [w.spin], p.speed); return g; },
};
