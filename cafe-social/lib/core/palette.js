// Colours and looks of the Finca Jabalí walkthrough.
// Every palette key has one colour per drawn style: [ink, pastel, painted].
// The fourth style, Realistic, is not drawn but lit: its surfaces (colour, roughness, drawn textures) are in realistic.js,
// and a key without a surface there shows its painted colour as a plain matt material.

export const STYLES = [
  { id: 'ink', name: 'Ink', note: 'Comic look: two or three flat tones per surface, bright daylight.',
    sun: [0.80, 0.86, -0.22], sunC: '#fff4dc', sunI: 3.1, hemiS: '#a9c8ff', hemiG: '#cdbb92', hemiI: 1.75,
    sky: ['#2f93e0', '#74c2ef', '#d4eefa'], ground: '#a6cf5e', outline: true,
    crease: { color: '#1b1830', opacity: 0.85, angle: 32, width: 1 } },
  { id: 'pastel', name: 'Pastel', note: 'Soft gradients and warm afternoon light.',
    sun: [0.70, 0.56, 0.30], sunC: '#ffe2bc', sunI: 2.55, hemiS: '#d6cef6', hemiG: '#f0d4b4', hemiI: 2.3,
    sky: ['#86aede', '#f0cfc4', '#fde8d0'], ground: '#c3d994', outline: false,
    crease: { color: '#6a5a6e', opacity: 0.32, angle: 32, width: 1 } },
  { id: 'painted', name: 'Painted', note: 'Banded washes and golden evening light.',
    sun: [0.82, 0.44, 0.36], sunC: '#ffcf96', sunI: 3.1, hemiS: '#a4b8e0', hemiG: '#d2b48c', hemiI: 2.05,
    sky: ['#4a7cae', '#e7b98c', '#f9dc9e'], ground: '#b8c86a', outline: true,
    crease: { color: '#4a3a34', opacity: 0.55, angle: 32, width: 1 } },
  // pbr: physically based materials, a sky to light and reflect, filmic tone mapping, ambient occlusion (see realistic.js).
  // fine: parts that have a detailed build use it. Colours below are linear light, not screen colours.
  { id: 'real', name: 'Realistic', note: 'Lit like a photograph: drawn wood, cloth and leaf surfaces, low evening sun, soft shadows.',
    sun: [-0.45, 0.55, -0.70], sunC: '#ffd3a2', sunI: 5.0, hemiS: '#ffffff', hemiG: '#ffffff', hemiI: 0,
    sky: ['#4a7cae', '#e7b98c', '#f9dc9e'], ground: '#b8c86a', outline: false, grid: false, pbr: true, fine: true,
    zenith: [0.22, 0.29, 0.44], horizon: [0.66, 0.56, 0.45], bounce: [0.34, 0.28, 0.22], glow: [1.0, 0.62, 0.30], envI: 0.9, exposure: 0.92 },
];

export const PAL = {
  white: ['#ffffff', '#ffffff', '#ffffff'],
  plaster: ['#f1e7d1', '#f4e8d4', '#e9dcc4'], interior: ['#d9c7a6', '#e6d2b5', '#cdb896'], roof: ['#cf4a30', '#dc7150', '#b84c30'], fibre: ['#8d9098', '#a9a9ae', '#85847f'], roofcap: ['#a93a26', '#c75f43', '#96402a'],
  frame: ['#ffffff', '#fff9ef', '#f5eddc'], glass: ['#62aed0', '#a3cbd9', '#5d8598'], door: ['#7d4c2b', '#a36c45', '#6f462c'],
  stone: ['#9496a3', '#b9b1a8', '#85807d'], slab: ['#bcbdc6', '#d2cac0', '#a59f98'], masonry: ['#b5a78f', '#d4c6b0', '#a8957a'], paving: ['#868892', '#aca7ab', '#77736f'], concrete: ['#b3aca4', '#d4c8b6', '#a99a85'], floortile: ['#8b8a91', '#b0aaa8', '#837d77'], oldwood: ['#8f5d3b', '#b38766', '#7e5538'], slate: ['#4d5068', '#807a8b', '#4d4c5a'], dark: ['#2a2433', '#5d4c54', '#2d2731'],
  wood: ['#cc9354', '#dbab7a', '#ba8552'], canvas: ['#f7f0e0', '#fcf4e5', '#f0e6d0'], metal: ['#9ba4ae', '#babdc3', '#8b9097'], bottle: ['#3f9a5a', '#7fb58f', '#4a8a5a'],
  suitA: ['#2c3046', '#4c4c66', '#303242'], suitB: ['#d3443d', '#e17360', '#ba483d'], suitC: ['#2f6fb0', '#6f9cc4', '#3f6a94'],
  van: ['#f5f5f0', '#faf6ee', '#ece7da'], carRed: ['#b3262e', '#c9575a', '#9c3236'], pickup: ['#2347b4', '#5a7cc9', '#2d4b93'], vanWin: ['#3d4b5d', '#6d7d8d', '#404b57'], tyre: ['#27252d', '#4b454d', '#2b282d'],
  tentA: ['#e96c3d', '#ef8e68', '#d16a40'], tentB: ['#4090a9', '#76b0bd', '#4b8295'], tentC: ['#ebb43d', '#f1c770', '#d7a745'], tentD: ['#80a14b', '#a0b974', '#7d9651'],
  trunkEuc: ['#dbd0bb', '#e5d8c5', '#d1c4ad'], trunkPine: ['#6d4c3b', '#906e5c', '#614637'],
  leafEuc: ['#5f9d7c', '#90ba9c', '#6b9c82'], leafEuc2: ['#4a8a6c', '#7fae8e', '#5a8c74'], leafPine: ['#2f6d4b', '#609271', '#3d7256'], bush: ['#4f8c3d', '#87af6b', '#648f48'],
  trunkOak: ['#7a5d47', '#9b8069', '#6d5644'], leafOak: ['#5fa23a', '#9dc174', '#7c9c46'], leafOak2: ['#478a35', '#82ad63', '#66883f'],
  g1: ['#82bb4b', '#abcb7c', '#9db85a'], g2: ['#5e9d3d', '#91ba6c', '#7a9e4a'], g3: ['#dcc55b', '#e5d28c', '#dcbc5e'], g4: ['#a6cf5e', '#c3d994', '#b8c86a'],
  dirt: ['#ccab7a', '#dec6a2', '#ba9c70'], dirt2: ['#b39162', '#cfb58e', '#a5875e'], road: ['#b3b5b8', '#c3c8cf', '#a4a6a6'], road2: ['#9a9da1', '#a9b0ba', '#8e9092'],
  heather: ['#b364c7', '#c99cd8', '#9e5caa'], gorse: ['#f6d12f', '#f4db6c', '#e5bd33'], daisy: ['#ffffff', '#fffaf0', '#f4eddf'],
  boar: ['#6e4c36', '#8e7058', '#76583f'], boarDark: ['#3b2a20', '#614c42', '#3b2d27'], boarMid: ['#5e412f', '#7c5f4b', '#634833'], boarBelly: ['#9a7656', '#b89b80', '#977659'],
  blush: ['#e58f7a', '#eeab9a', '#d28470'], straw: ['#e0bd52', '#ecd38a', '#d4ad4f'], snout: ['#c28c7c', '#d5a797', '#b28172'], ivory: ['#fff6e0', '#fff8e8', '#f6ecd6'], glaze: ['#fbf3e3', '#fdf6ea', '#f1e6d2'], copper: ['#c27a4c', '#dba27c', '#b2724a'], tea: ['#8a5228', '#b58a62', '#8a5d36'], black: ['#17141c', '#3a3238', '#1b171c'],
  piglet: ['#bb8b5b', '#d1a87e', '#af8153'], stripe: ['#f1ddb0', '#f6e7c6', '#e7d1a2'],
  water: ['#51b5db', '#a1d2de', '#619fb5'], pondDeep: ['#2f7fb0', '#6fa9bf', '#3c6f86'], glow: ['#ffd27a', '#ffe3ad', '#f5c27a'], rock: ['#9c9eaa', '#bfb8b2', '#8c8886'],
  // kinds of stone (see stones-fine.js); fieldstone has the colours of rock, which stays for stones in walls and on banks
  fieldstone: ['#9c9eaa', '#bfb8b2', '#8c8886'], granite: ['#b9aca8', '#d6c7c1', '#a3928b'], limestone: ['#d9d2bf', '#ebe3cf', '#c9bea3'],
  sandstone: ['#d29c66', '#e6bd92', '#bd8657'], slatestone: ['#5f6678', '#9096a6', '#5c5f68'], basalt: ['#4d4f57', '#7d7c83', '#4a4a4e'],
  diabase: ['#4f5652', '#838a83', '#4e534c'], cobble: ['#a8a39a', '#c8c0b5', '#988f84'], cobbledark: ['#6d7079', '#9b99a1', '#67656b'],
  quartz: ['#efebe3', '#f4f0e8', '#e4dfd4'], moss: ['#83a443', '#adc47c', '#7c9046'],
  far1: ['#71b04d', '#a5c688', '#7e9c53'], far2: ['#3f8251', '#81ab8c', '#507c59'], far3: ['#a9cfe0', '#e6d6cc', '#c9b99a'],
  cloud: ['#ffffff', '#fff5e8', '#fcefdf'], sea: ['#3193c8', '#93c2d3', '#5188a2'], smoke: ['#f3f3f3', '#f7ede1', '#e9e0d3'], gull: ['#ffffff', '#fffaf2', '#f7f0e4'],
  // the finely built parts: cloth, the plant and its pot, the stone floor
  linen: ['#efe4cc', '#f3e9d6', '#e6d9c0'], suncloth: ['#ffffff', '#ffffff', '#ffffff'], olive: ['#7d8a4a', '#a3ad7c', '#7b8552'], sand: ['#dcc9a3', '#e6d7b8', '#cfbb96'], towel: ['#ffffff', '#fffaf2', '#f6efe2'],
  terracotta: ['#c9693f', '#d98f6c', '#b8643f'], soil: ['#5b4334', '#8a7262', '#57423a'], leaf: ['#3f8f3a', '#7fb06c', '#4c8743'], stem: ['#6aa84a', '#9cc383', '#6f9a4f'],
  stonefloor: ['#bcbdc6', '#d2cac0', '#a59f98'],
  // the bike trailer: green paint and the same paint worn through on top, softwood boards, tyre and wheel disc, tape, a red band
  greenpaint: ['#2f8f45', '#76b384', '#3f7d4a'], greenworn: ['#4aa05a', '#8dbf96', '#5d9062'], deckwood: ['#dfa765', '#e8c594', '#cb9759'],
  biketyre: ['#27252d', '#4b454d', '#2b282d'], wheeldisc: ['#8e8d8a', '#b3aeaa', '#85817a'], yellowtape: ['#f6d91f', '#f5e072', '#e6c62c'], redband: ['#d8383c', '#e4706a', '#bf3f3a'],
};

// surfaces that are seen from both sides (thin sheets)
export const DOUBLE_SIDED = new Set(['roof', 'fibre', 'canvas', 'suitA', 'suitB', 'suitC', 'gull', 'slate', 'plaster', 'interior', 'leaf']);

export const styleIndex = style => typeof style === 'number' ? style : Math.max(0, STYLES.findIndex(s => s.id === style));
/** The palette column a style draws from: its own, or the painted one for a style without drawn colours (Realistic). */
export const paletteIndex = style => Math.min(styleIndex(style), 2);
export const colorOf = (key, style = 0) => {
  const c = PAL[key];
  if (!c) throw new Error(`no palette entry "${key}"`);
  return c[paletteIndex(style)];
};
