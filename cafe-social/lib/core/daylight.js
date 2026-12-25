import { STYLES, styleIndex } from './palette.js';

// Times of day. A style brings one light of its own; an object that is a whole place (a scene) can ask for another one by
// carrying it as userData.light. A light has the same fields as a style (sun, sunC, sunI, hemiS …, sky, zenith …, exposure),
// so a viewer lays it over the style: { ...STYLES[i], ...object.userData.light }. Besides those it says:
//   lamps  0..1, how much the lamps of the place are needed (0 by day)
//   fog    [near, far], the haze in metres, in the colour of the sky at the horizon
//   reach  the metres round the object's middle that the sun's shadows cover, where the object is larger than what is framed
//   disc   the colour of the sun or the moon in the sky

//   sunAt, moonAt  where the sun and the moon stand in the sky (sun, as in a style, is where the light comes from)
//
// The time is one of TIMES or a number between them, 0 (day) over 1 (evening) to 2 (night): the sun goes down, and once it is
// behind the hills the moon comes up.

export const TIMES = ['day', 'evening', 'night'];

// where the sun stands (at night the moon): high over the viewer's shoulder by day, low behind the trees in the evening
const SUN = { day: [0.62, 0.9, -0.3], evening: [-0.5, 0.2, 0.84], night: [-0.49, 0.24, 0.84] };
const LAMPS = { day: 0, evening: 0.6, night: 1 }, FOG = { day: [45, 420], evening: [30, 300], night: [28, 260] };

const LIGHT = {
  ink: {
    day: { sunC: '#fff4dc', sunI: 3.1, disc: '#fff7d8' },
    evening: { sunC: '#ffae63', sunI: 2.9, hemiS: '#c3a5e6', hemiG: '#c98f63', hemiI: 1.45, sky: ['#3d4c9c', '#e9836a', '#ffcf87'], disc: '#fff0b8' },
    night: { sunC: '#9db4ff', sunI: 0.95, hemiS: '#4a60b8', hemiG: '#28345c', hemiI: 0.95, sky: ['#0a0f2e', '#17245a', '#33477f'], disc: '#f4f1dc' },
  },
  pastel: {
    day: { sunC: '#fff0d8', sunI: 2.5, sky: ['#8fbbe6', '#cfe2ee', '#f7efe2'], disc: '#fffaf0' },
    evening: { sunC: '#ffbd8c', sunI: 2.4, hemiS: '#d7b4e4', hemiG: '#e0ab8c', hemiI: 1.75, sky: ['#8583c0', '#eda9a4', '#fbd9ae'], disc: '#fff3d2' },
    night: { sunC: '#b4c2ff', sunI: 0.9, hemiS: '#6f7cc4', hemiG: '#454c78', hemiI: 1.15, sky: ['#262c58', '#3f4a80', '#6a76a8'], disc: '#f7f3e4' },
  },
  painted: {
    day: { sunC: '#fff0cf', sunI: 3.0, hemiS: '#b4c8ea', hemiG: '#c9b88a', hemiI: 1.95, sky: ['#5b93c4', '#b9d3dc', '#efe6cd'], disc: '#fff6da' },
    evening: { sunC: '#ffa552', sunI: 3.0, hemiS: '#a58fc6', hemiG: '#b98458', hemiI: 1.45, sky: ['#3c4a7c', '#d9794f', '#f7c474'], disc: '#ffe9ac' },
    night: { sunC: '#9fb2e8', sunI: 0.95, hemiS: '#4b5a94', hemiG: '#2c3350', hemiI: 0.95, sky: ['#10152f', '#222f57', '#46557e'], disc: '#efe8cc' },
  },
  real: {
    day: { sunC: '#fff0da', sunI: 6, zenith: [0.06, 0.21, 0.72], horizon: [0.40, 0.61, 0.94], bounce: [0.18, 0.22, 0.10], glow: [0.9, 0.8, 0.6], envI: 0.8, exposure: 0.8, disc: '#fff8e6' },
    evening: { sunC: '#ffab66', sunI: 4.4, zenith: [0.13, 0.20, 0.46], horizon: [0.62, 0.36, 0.27], bounce: [0.12, 0.13, 0.08], glow: [1.1, 0.46, 0.15], envI: 0.95, exposure: 0.85, disc: '#ffd9a0', fog: [40, 480] },
    night: { sunC: '#9fb8ff', sunI: 0.55, zenith: [0.010, 0.017, 0.050], horizon: [0.030, 0.042, 0.090], bounce: [0.008, 0.010, 0.012], glow: [0.05, 0.06, 0.10], envI: 1.1, exposure: 1.2, disc: '#f2f0e2' },
  },
};

const step = (a, b, x) => { const f = Math.min(1, Math.max(0, (x - a) / (b - a))); return f * f * (3 - 2 * f); };
const mix = (a, b, f) => typeof a === 'number' ? a + (b - a) * f : Array.isArray(a) ? a.map((v, i) => mix(v, b[i], f)) :
  '#' + [1, 3, 5].map(i => Math.round(mix(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), f)).toString(16).padStart(2, '0')).join('');

/** The light of a style at a time of day (TIMES, or a number 0 to 2 between them), to be laid over the style. */
export function daylight(style, time = 'day') {
  const x = typeof time === 'number' ? Math.min(2, Math.max(0, time)) : TIMES.indexOf(time); if (!(x >= 0)) throw new Error(`no time of day "${time}"`);
  const st = STYLES[styleIndex(style)], full = t => ({ time: t, sun: SUN[t], lamps: LAMPS[t], fog: FOG[t], ...LIGHT[st.id][t] });
  const low = mix(SUN.evening, [-0.5, -0.12, 0.86], (x - 1) / 0.42), bodies = { sunAt: x <= 1 ? mix(SUN.day, SUN.evening, x) : low, moonAt: mix([-0.5, -0.12, 0.86], SUN.night, Math.max(0, (x - 1.42) / 0.58)) };
  if (Number.isInteger(x)) return { ...full(TIMES[x]), ...bodies };
  const i = Math.floor(x), f = x - i, a = full(TIMES[i]), b = full(TIMES[i + 1]), out = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (k !== 'time') out[k] = mix(a[k] ?? st[k], b[k] ?? st[k], i ? step(0, 1, f) : f);
  if (i) { const moon = x > 1.42; Object.assign(out, { sun: moon ? bodies.moonAt : bodies.sunAt, sunC: moon ? b.sunC : a.sunC, sunI: moon ? b.sunI * step(1.5, 2, x) : a.sunI * (1 - step(1, 1.38, x)), disc: moon ? b.disc : a.disc }); }
  else out.lamps = LAMPS.evening * step(0.45, 1, f);
  return { ...out, time: TIMES[Math.round(x)], ...bodies };
}
