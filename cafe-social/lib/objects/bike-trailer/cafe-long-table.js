import * as THREE from 'three';
import { Builder, isFine } from '../../core/builder.js';
import { clamp } from '../../core/random.js';
import { tube } from '../../core/shapes.js';
import bikeTrailer from './bike-trailer.js';
import { DECK_Y, WHEEL, trailerLines } from './parts.js';
import * as C from './cafe-parts.js';
import { parasol } from './parasol.js';

// The long table: a mobile café on the bike trailer that unpacks itself. Every loose piece has a track, the places it is in
// from packed to set up; a moment in time is worked out from the tracks alone, so the film runs forward, backward or stands
// still anywhere. Front (the bicycle) toward −z, the cook on the right (+x), the table growing out to the back (+z).
//
// A page can lead the film itself: userData.hold = { t, load, open } shows the moment t (userData.film says when it is packed
// and when set up), with only the pieces that load names on the trailer (load[LOADS] 0..1: 1 there, less: still above it) and
// the parasols as far open as open says. Leave load or open out and they are as in the film; hold = null lets the film run on.

const H = 0.72, HALF = Math.PI / 2, { l: LL, pitch } = C.LEAF;      // the table's height; a leaf's length and its share of the pile
const smooth = (a, b, x) => { const f = clamp((x - a) / (b - a), 0, 1); return f * f * (3 - 2 * f); };
const place = ({ x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0 }) => ({ p: new THREE.Vector3(x, y, z), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')) });

/** Where a piece is at any time: it starts at a place (on another track it rides along with that one) and is carried from there step by step. */
class Track {
  constructor(start, on = null) { this.start = place(start); this.on = on; this.steps = []; }
  /** From t0 on, within dur seconds, to another place: up to `clear` above the higher end, across, and down. */
  to(t0, dur, end, clear = 0.15) { this.steps.push({ t0, dur, end: place(end), clear }); return this; }
  at(t) { let k = this.steps.length - 1; while (k >= 0 && t < this.steps[k].t0) k--; return this.#after(k, t); }
  #after(k, t) {
    if (k < 0) { if (!this.on) return this.start; const c = this.on.at(t); return { p: this.start.p.clone().applyQuaternion(c.q).add(c.p), q: c.q.clone().multiply(this.start.q) }; }
    const { t0, dur, end, clear } = this.steps[k], f = (t - t0) / dur; if (f >= 1) return end;
    const a = this.#after(k - 1, t0), p = a.p.clone().lerp(end.p, smooth(0.3, 0.7, f)), top = Math.max(a.p.y, end.p.y) + clear;
    p.y = f < 0.5 ? a.p.y + (top - a.p.y) * smooth(0, 0.4, f) : top + (end.p.y - top) * smooth(0.6, 1, f);
    return { p, q: a.q.clone().slerp(end.q, smooth(0.18, 0.82, f)) };
  }
}

/** The kinds of pieces, in the order they are put on the trailer. */
// (in the order they can really be loaded: what lies low first, the frame with its top over it, the rest on the top, two straps over it all)
export const LOADS = ['gas', 'water', 'lower', 'upper', 'cooker', 'board', 'frame', 'leaves', 'stools', 'parasols', 'straps'];
// where the parasols stand: behind the guests on either side, leaning a little over them
const SUNNY = [{ x: 1.35, z: 2.7, rz: 0.09, ry: 0.2 }, { x: -1.4, z: 0.95, rz: -0.09, ry: 0.5 }];

const COLOURS = { coloured: ['redband', 'pickup', 'yellowtape', 'greenpaint'], black: ['black'], white: ['van'] };

export default {
  id: 'cafe-long-table', name: 'Long table café', category: 'Mobile café',
  description: 'A first version of the mobile café: it rolls in on the trailer and unpacks itself into one long table, then packs up again. A light frame on the rails carries the first table top; the leaves hook on behind it, 88 cm each. Cups, food, games and music ride in two 60 × 40 cm crates under the top, poles and menu board beside them, gas (the small 904 bottle) and water at the front. Two straps from rail to rail hold it all down on the road. The cook works on the right, the guests sit behind the menu board, which shields them from the flames. Space stops the film; switch it off to hold any moment.',
  params: {
    play: { value: true, label: 'Play the film' },
    moment: { value: 100, min: 0, max: 100, step: 1, label: 'Film off: packed 0, set up 100' },
    speed: { value: 1, min: 0.25, max: 3, step: 0.05, label: 'Speed' },
    leaves: { value: 3, min: 1, max: 3, step: 1, label: 'Table leaves' },
    seats: { value: 8, min: 0, max: 8, step: 1, label: 'Stools' },
    colour: { value: 'coloured', options: Object.keys(COLOURS), label: 'Stools\' colour' },
    decoration: { value: true, label: 'Lights and paper flags' },
    parasols: { value: 0, min: 0, max: 2, step: 1, label: 'Parasols' },
  },
  lineup: { play: false },
  create(p, { mats, detail }) {
    const root = new THREE.Group(), g = new THREE.Group(), fine = isFine(mats, detail), acts = []; root.add(g);
    // a piece drawn once, in a group of its own; piece(group, track) makes it follow its track
    const draw = fn => { const o = new THREE.Group(), B = new Builder(); B.fine = fine; fn(B); B.build(o, mats); return o; };
    let kind = 'frame'; const loads = [];                                  // what a piece belongs to (LOADS): the kind named last
    const piece = (o, track) => { g.add(o); loads.push([o, kind]); acts.push(t => { const { p, q } = track.at(t); o.position.copy(p); o.quaternion.copy(q); }); return o; };
    const shown = (o, from) => acts.push(t => { o.visible = t >= from; });
    const D = DECK_Y, n = p.seats, L = p.leaves * LL, end = 0.44 + L;

    // ── what stays on the trailer
    const trailer = bikeTrailer.create({ ...Object.fromEntries(Object.entries(bikeTrailer.params).map(([k, s]) => [k, s.value])) }, { mats, detail }); g.add(trailer);
    piece(draw(C.tableFrame), new Track({})); kind = 'gas'; piece(draw(C.gasBottle), new Track({ x: 0.15, y: D, z: -0.31 })); kind = 'water'; piece(draw(C.waterTank), new Track({ x: -0.125, y: D, z: -0.31 }));

    // ── the film, in seconds
    const PARKED = 2.6, hooked = j => 10.4 + (j - 1) * 1.3, set = hooked(p.leaves) + 1.7, T = set + 3.9;
    acts.push(t => { const z = 2.6 * (1 - smooth(-PARKED, PARKED, t) * 2 + 1); g.position.z = Math.max(0, z); for (const w of trailer.userData.wheels) w.rotation.x = g.position.z / WHEEL.r; });
    const foot = draw(B => C.foot(B)); for (const x of [-0.22, 0.22]) for (const e of [-1, 1]) { const f = foot.clone(); f.position.set(x, 0.147, e * 0.42); g.add(f); acts.push(t => { f.rotation.x = e * HALF * (1 - smooth(PARKED, PARKED + 0.7, t)); }); }
    kind = 'board'; const chock = draw(C.chock); [[1, -1], [1, 1], [-1, -1], [-1, 1]].forEach(([s, e], i) => piece(chock.clone(), new Track(s > 0 ? { x: 0.2, y: 0.58, z: 0.05 + i * 0.09 } : { x: -0.2, y: 0.53, z: -0.42 + (i - 2) * 0.17 }).to(3 + i * 0.1, 0.9, { x: s * 0.317, z: -0.01 - e * 0.135, ry: e < 0 ? Math.PI : 0 }, 0.02)));

    // the pile of leaves and the first top beside it, off while the crates come out
    const pile = new Track({ y: H, z: -0.44 }).to(4.8, 1.6, { x: 1.2, z: -0.1 }, 0.25), top = draw(B => C.leaf(B, { hook: false }));
    kind = 'frame'; piece(top, new Track({ y: H, z: -0.44 }).to(6.1, 1.1, { x: 1.2, y: p.leaves * pitch + 0.033, z: -0.1 }, 0.3).to(9.1, 1.1, { y: H, z: -0.44 }, 0.3));
    kind = 'leaves'; const leaf = draw(B => C.leaf(B)), legs = draw(B => C.leafLegs(B, H - 0.022));
    for (let j = 1; j <= p.leaves; j++) {                                  // the uppermost leaf is hooked on first: held tilted, dropped in, its legs swung down on the way
      const o = leaf.clone(), f = legs.clone(), t0 = hooked(j), z = 0.44 + (j - 1) * LL; f.position.set(0, -0.022, C.LEAF.leg); o.add(f);
      piece(o, new Track({ y: (p.leaves - j + 1) * pitch }, pile).to(t0, 1.2, { y: H + 0.03, z: z + 0.025, rx: -0.26 }, 0.3).to(t0 + 1.2, 0.45, { y: H, z }, 0));
      acts.push(t => { f.rotation.x = HALF * (1 - smooth(t0 + 0.5, t0 + 1.3, t)); });
    }

    // the crates: the upper one with the cooker, games and music to the cook's right, the lower one with cups and food to the left as a sideboard
    const upper = new Track({ x: -0.065, y: D + 0.223, z: 0.13 }).to(7, 1.3, { x: 0.86, z: -0.52 }, 0.42), lower = new Track({ x: -0.065, y: D + 0.002, z: 0.13 }).to(8, 1.2, { x: -0.66, z: -0.12 }, 0.62);
    kind = 'upper'; piece(draw(B => C.crate(B, 'tentC', 0.4, 0.17, 0.6)), upper); kind = 'lower'; piece(draw(B => { C.crate(B, 'tentB', 0.4, 0.22, 0.6); B.place({ x: 0.08, y: 0.01, z: -0.04 }, () => C.groceries(B)); }), lower);
    kind = 'cooker'; const stove = new Track({ y: 0.17, z: 0.06 }, upper).to(10, 1.1, { x: 0.05, y: H, z: 0.05 }, 0.3), o = piece(draw(C.cooker), stove), lid = draw(C.cookerLid);
    lid.position.set(-0.155, C.COOKER.h + 0.004, 0); o.add(lid); acts.push(t => { lid.rotation.z = HALF * 1.04 * smooth(11.1, 11.8, t); });
    const pan = s => ({ x: 0.04, y: H + C.COOKER.h + 0.028, z: 0.05 + s * C.COOKER.flames });
    const boiler = draw(C.coffeePot); kind = 'lower'; piece(boiler, new Track({ x: -0.06, y: 0.012, z: 0.17, ry: 2.4 }, lower).to(12, 1, { ...pan(-1), ry: 0.35 }, 0.3)); piece(boiler.clone(), new Track({ x: -0.09, y: 0.01, z: -0.05 }, lower).to(12.4, 1, pan(1), 0.3));
    const fire = draw(C.flames); fire.name = 'flames'; for (const s of [-1, 1]) { const f = fire.clone(); f.position.set(-0.01, C.COOKER.h + 0.006, s * C.COOKER.flames); o.add(f); shown(f, s < 0 ? 13 : 13.4); acts.push((t, now) => { f.scale.y = 1 + 0.18 * Math.sin(now * 23 + s) * Math.sin(now * 9.1); }); }
    const hose = draw(B => { const h = tube([[0.15, D + 0.236, -0.355], [0.155, 0.5, -0.43], [0.15, 0.67, -0.475], [0.13, 0.752, -0.445], [0.1, 0.742, -0.3], [0.08, H + 0.035, -0.195]], [0.0055], { radial: 8, per: 6 }); B.geo('tentA', h); h.dispose(); }); g.add(hose); shown(hose, 11.4);

    // the poles and the menu board leave their slot together, as long as it is open
    const slot = new Track({ x: 0.2, y: D, z: 0.13 }).to(8.4, 1.1, { x: 0.72, z: 0.3 }, 0.6);
    kind = 'board'; piece(draw(C.menuBoard), new Track({ x: 0.04, y: 0.004, ry: HALF }, slot).to(11.6, 1, { y: H, z: 0.3525 }, 0.25));

    // the stools: one stack lying on the pile, stood on the ground, then handed out from its upper end
    kind = 'stools'; const S = C.STOOL, long = S.h + S.pitch * Math.max(0, n - 1), stack = new Track({ y: H + p.leaves * pitch + S.r + 0.003, z: -long / 2, rx: HALF }).to(3.5, 1.6, { x: -1.15, z: 0.5 }, 0.3);
    const keys = COLOURS[p.colour], kinds = keys.map(k => draw(B => C.stool(B, k))), side = Math.round(L / 0.6), seated = Math.min(n, side * 2), right = Math.ceil(seated / 2), spots = [];
    for (let i = 0; i < seated; i++) { const s = i % 2 ? -1 : 1, m = s > 0 ? right : seated - right; spots.push({ s, z: 0.44 + L * ((i >> 1) + 0.5) / m }); }
    for (let i = 0; i < n; i++) {
      const tr = new Track({ y: i * S.pitch }, stack), k = n - 1 - i, at = spots[k]; if (at) tr.to(set - 1 + k * 0.2, 1.1, { x: at.s * 0.5, z: at.z, ry: 0.2 * Math.sin(k * 2.7) }, at.s > 0 ? 0.95 : 0.35);
      piece(kinds[(k + (k >> 2)) % kinds.length].clone(), tr);                // every colour on both sides of the table
    }

    // on the table: chess, cards, music, a cup for every guest
    kind = 'upper'; piece(draw(C.chess), new Track({ y: 0.012, z: 0.1 }, upper).to(set + 0.2, 1.1, { y: H, z: 0.44 + LL / 2 }, 0.3));
    piece(draw(C.speaker), new Track({ y: 0.012, z: -0.17 }, upper).to(set + 1.2, 1.1, { y: H, z: p.leaves > 1 ? 0.44 + L * 0.47 : 0.54 }, 0.3));
    kind = 'lower'; if (p.leaves > 1) {
      const zc = end - 0.46, pack = new Track({ x: 0.08, y: 0.012, z: 0.12 }, lower).to(set + 0.5, 1, { y: H, z: zc }, 0.3); piece(draw(C.cardPack), pack);
      [[0.1, 0.02, 0.3], [0.12, 0.07, -0.5], [0.14, -0.05, 0.9], [-0.11, 0.09, 0.2], [-0.13, 0.05, -0.15], [-0.09, 0.0, 0.55], [0.02, -0.13, 1.4]].forEach(([x, z, a], i) => piece(draw(B => C.card(B, i % 2)), new Track({ y: 0.004 + i * 0.0012 }, pack).to(set + 1.6 + i * 0.09, 0.45, { x, y: H + 0.0006 * i, z: zc + z, ry: a }, 0.02)));
    }
    const cup = draw(B => C.cup(B)); for (let i = 0; i < 8; i++) {
      const tr = new Track({ x: -0.135 + (i % 4) * 0.09, y: 0.012, z: -0.24 + (i >> 2) * 0.09 }, lower), at = spots[i]; if (at) tr.to(set + 0.8 + i * 0.16, 0.95, { x: at.s * 0.22, y: H, z: at.z - 0.15, ry: i * 1.9 }, 0.3); piece(cup.clone(), tr);
    }

    // two poles of four lengths that slide out of each other, and what hangs between them: strung from the cook's end, then lit
    if (p.decoration) {
      kind = 'board'; const raise = set - 0.4, feet = [{ x: -0.318, y: 0.36, z: 0.4025, len: 0.425 }, { x: 0, y: 0, z: end + 0.2, len: 0.515 }];
      feet.forEach(({ len, ...at }, k) => {
        const m = new THREE.Group(), arms = []; for (let i = 0; i < 4; i++) { const s = draw(B => B.cyl('greenpaint', [0, 0, 0], [0, len, 0], 0.0135 - i * 0.002, 0.0135 - i * 0.002, 12, false)); m.add(s); acts.push(t => { s.position.y = i * (len - 0.004) * smooth(raise + 0.1, raise + 1, t) + i * 0.001; }); }
        if (k) for (let i = 0; i < 3; i++) { const yaw = new THREE.Group(), a = draw(B => B.cyl('greenpaint', [0, 0, 0], [0, -0.3, 0], 0.007, 0.007, 10, false)); yaw.rotation.y = i * Math.PI * 2 / 3; yaw.position.y = 0.16; yaw.add(a); m.add(yaw); arms.push(a); }
        else m.add(draw(B => { for (const y of [0.05, 0.25]) C.block(B, 'metal', 0.018, y, 0, 0.05, 0.022, 0.03); }));
        acts.push(t => arms.forEach(a => { a.rotation.x = Math.PI - (Math.PI - 1.008) * smooth(raise - 0.2, raise + 0.3, t); }));
        piece(m, new Track({ x: -0.035 + k * 0.035, y: 0.04 + k * 0.06, z: -0.27, rx: HALF }, slot).to(raise - 1.2, 1.2, at, 0.3));
      });
      const [a, b] = feet, span = b.z - a.z, line = (h, sag) => f => new THREE.Vector3(a.x + (b.x - a.x) * f, h - sag * 4 * f * (1 - f), a.z + span * f), N = 24;
      const string = (f, from, hang, every, first) => {
        // the wire is drawn as far as it has been strung: its faces lie in order along it
        const h = tube(Array.from({ length: N + 1 }, (_, i) => f(i / N).toArray()), [0.0028], { radial: 5, per: 1 }), w = draw(B => B.geo('dark', h)); h.dispose(); g.add(w);
        const { geometry } = w.children[0], ring = 30, rings = geometry.index.count / ring; acts.push(t => geometry.setDrawRange(0, ring * Math.round(rings * clamp((t - from) / 1.3, 0, 1))));
        const m = Math.round(span / every), places = []; for (let i = 0; i < m; i++) { const q = (i + first) / (m - 1 + 2 * first), o = hang(i), at = from + 1.3 * q; places.push(f(q)); o.position.copy(f(q)); g.add(o); acts.push(t => { const s = smooth(at, at + 0.35, t); o.visible = s > 0; o.scale.setScalar(Math.max(0.001, s)); }); }
        return places;
      };
      const off = draw(B => C.bulb(B, false)), on = draw(B => C.bulb(B, true)), flag = C.FLAGS.map(k => draw(B => C.paperFlag(B, k)));
      root.userData.bulbs = string(line(2.03, 0.09), set + 0.7, i => { const h = new THREE.Group(), u = off.clone(), v = on.clone(); h.add(u, v); acts.push(t => { v.visible = t > T - 0.5 + i * 0.03; u.visible = !v.visible; }); return h; }, 0.24, 1);
      string(line(1.82, 0.12), set + 1.3, i => { const o = flag[i % flag.length].clone(); acts.push((t, now) => { o.rotation.z = 0.12 * Math.sin(now * 1.7 + i * 0.6) + 0.05 * Math.sin(now * 3.9 + i); }); return o; }, 0.2, 0.7);
    }

    // the parasols lie furled on the leaves, one on each side of the stools; they are stood up first and opened when all is set
    kind = 'parasols'; for (let i = 0; i < p.parasols; i++) {
      const o = parasol(mats, { colours: ['rainbow', 'striped'][i], fine }), s = i ? -1 : 1; piece(o, new Track({ x: s * 0.245, y: H + p.leaves * pitch + 0.055, z: -0.48, rx: HALF }).to(3.1 + i * 0.4, 1.5, SUNNY[i], 0.5));
      acts.push((t, now, hold) => { o.userData.set(hold?.open ?? smooth(set + 1.6 + i * 0.3, set + 3.2 + i * 0.3, t), smooth(4.4 + i * 0.4, 5.4 + i * 0.4, t)); o.userData.flutter(now); });
    }

    // ── the clock: roll in and unpack, stand for a while, pack up faster, rest, unpack again
    // for a scene round it: how far its string of lights is lit, 0..1 (its bulbs hang at userData.bulbs)
    root.userData.lamps = 0; acts.push(t => { root.userData.lamps = p.decoration ? smooth(T - 0.5, T - 0.05, t) : 0; });
    // Two straps over the packed load, from rail to rail, pulled tight over whatever is there. They are rolled up toward the
    // cook's side before anything else happens (the film's own times begin after that) and hang there by their hooks.
    const LASH = 1.5, ALL = T + LASH, lash = []; for (const f of acts) f(PARKED, 0); g.updateMatrixWorld(true);
    const { xr, rail } = trailerLines(), load = loads.filter(([, k]) => ['frame', 'leaves', 'stools', 'parasols'].includes(k)).map(([o]) => o), hook = draw(C.strapHook), ratchet = draw(C.strapRatchet), roll = draw(C.strapRoll);
    [-0.2, 0.22].forEach((z, i) => {
      const w = C.STRAP.w / 2, way = C.strapWay([...C.sliceAt(load, z - w), ...C.sliceAt(load, z), ...C.sliceAt(load, z + w)], [xr + 0.0125, rail + 0.03]), h = C.strapBand(way), s = new THREE.Group(), band = draw(B => B.geo('tentA', h)), r = ratchet.clone(), coil = roll.clone(), right = hook.clone(), left = hook.clone(); h.dispose();
      const BUCKLE = 0.16, b = way.at(BUCKLE); r.position.set(b.p[0], b.p[1], 0); r.rotation.z = Math.atan2(b.n[1], b.n[0]); right.position.set(xr, rail, 0); left.position.set(-xr, rail, 0); left.rotation.y = Math.PI; s.position.z = z; s.add(band, r, coil, right, left); g.add(s);
      lash.push((t, hold) => {
        const here = hold?.load?.straps ?? 1, on = Math.min(1 - smooth(PARKED + i * 0.5, PARKED + i * 0.5 + 0.95, t), here < 1 ? smooth(i * 0.45, i * 0.45 + 0.55, here) : 1), { p, n } = way.at(on), size = Math.sqrt(0.00012 + (1 - on) * way.length * C.STRAP.t * 0.45);
        s.visible = here > i * 0.45; band.visible = on > 0; band.children[0].geometry.setDrawRange(0, 24 * Math.round(way.steps * on)); r.visible = on > BUCKLE; left.visible = on === 1; coil.visible = on < 1;
        coil.position.set(p[0] + n[0] * size, p[1] + n[1] * size, 0); coil.scale.set(size, size, 1); coil.rotation.z = on * way.length / 0.03;
      });
    });

    const pose = (at, now, hold) => {
      const t = at <= PARKED ? at : Math.max(PARKED, at - LASH); for (const f of acts) f(t, now, hold); for (const f of lash) f(at, hold);
      for (const [o, k] of loads) { const f = hold?.load?.[k] ?? 1; o.visible = f > 0; if (f < 1) o.position.y += 1.1 * (1 - f) * (1 - f); }
    }, 
      STAY = 5, REST = 1.4, BACK = 2.2, back = (ALL - PARKED) / BACK, loop = ALL - PARKED + STAY + back + REST;
    const film = s => { if (s < PARKED) return s; const u = (s - PARKED) % loop, up = ALL - PARKED; return u < up ? PARKED + u : u < up + STAY ? ALL : u < up + STAY + back ? ALL - (u - up - STAY) * BACK : PARKED; };
    let s = 0; const still = ALL * p.moment / 100;
    pose(p.play ? ALL : still, 0);                                           // built set up, so that a viewer frames all of it
    root.userData.film = { packed: PARKED, set: ALL }; root.userData.hold = null;
    root.userData.update = (now, dt) => { const { hold } = root.userData; if (hold) return pose(hold.t, now, hold); if (p.play) s += Math.min(dt, 0.1) * p.speed; pose(p.play ? film(s) : still, now); };
    return root;
  },
};
