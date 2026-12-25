import * as THREE from 'three';
import { PAL, STYLES, DOUBLE_SIDED, styleIndex } from './palette.js';
import * as TEX from './textures.js';

// The Realistic style: what each palette key is made of, as physically based materials, and the sky that lights them.
//
// A surface is { color, roughness, metalness, maps, normalScale, sheen …}. `maps` names drawn textures from textures.js;
// their colour is multiplied by `color`, so one weave serves every cloth. `swatch` is the colour to show in a legend
// where the material colour is only a tint. A key with no entry is a plain matt surface in its painted colour.
// `transmission` makes a see-through surface that bends what lies behind it (water in a vessel); `transparent` fades the whole
// surface, and with `fresnel` it grows opaque towards that value where it is seen at a slant, as glass reflects more there.
// Window glass is transparent, not transmissive: three.js draws a transmissive surface over a picture of the opaque things
// alone, so water, the waterfall and the mist would be missing behind it.

const rock = (map, swatch, normalScale = 1, color = '#ffffff', roughness = 1) => ({ color, swatch, roughness, maps: [map], normalScale, triplanar: true });
const cloth = (color, swatch) => ({ color, swatch: swatch || color, roughness: 0.92, maps: ['linenColor', 'linenWeave'], normalScale: 0.9, sheen: 0.55, sheenRoughness: 0.6, sheenColor: '#fff6e6' });

export const SURFACES = {
  wood: { color: '#ffffff', swatch: '#c69d6b', roughness: 1, maps: ['oak'], normalScale: 0.8 },
  oldwood: { color: '#f0dcc4', swatch: '#bd9a70', roughness: 1, maps: ['oak'], normalScale: 0.8 },
  linen: cloth('#d6c9b1'), olive: cloth('#6f7450'), sand: cloth('#bfab8b'), canvas: cloth('#e6dcc6'),
  suncloth: { ...cloth('#f6f2ea'), backlight: [0.9, 0.9, 0.9] },      // a parasol's: thin, the sun shines through it; its panels bring their own colours
  towel: { color: '#f3efe6', roughness: 1, maps: ['terry'], normalScale: 1.1, sheen: 0.9, sheenRoughness: 0.75, sheenColor: '#ffffff' },
  terracotta: { color: '#ffffff', swatch: '#b5653f', roughness: 1, maps: ['terracotta'], normalScale: 1 },
  soil: { color: '#ffffff', swatch: '#3d2c20', roughness: 1, maps: ['soil'], normalScale: 1 },
  leaf: { color: '#ffffff', swatch: '#3b7a30', roughness: 1, maps: ['leaf'], normalScale: 1.4, backlight: [1.2, 1.6, 0.45] },
  stem: { color: '#5d8a3a', roughness: 0.5 },
  eucBark: { color: '#ffffff', swatch: '#cfc6b2', roughness: 1, maps: ['eucBark'], normalScale: 1 },   // smooth eucalyptus bark; the tree's own vertex colours give it its patches
  stonefloor: { color: '#ffffff', swatch: '#a8a094', roughness: 1, maps: ['stoneTiles'], normalScale: 1 },
  floortile: { color: '#f6f1e8', swatch: '#a39b8f', roughness: 0.62, maps: ['stoneTiles'], normalScale: 0.8 },     // the same tiles, polished, indoors
  concrete: { color: '#ffffff', swatch: '#b4a184', roughness: 1, maps: ['concrete'], normalScale: 1 },
  metal: { color: '#c3c5c8', roughness: 0.32, metalness: 1 },
  black: { color: '#16141a', roughness: 0.6 },
  white: { color: '#f4f2ee', roughness: 0.8 }, ivory: { color: '#ece4d2', roughness: 0.85 },
  glaze: { color: '#f1ebe0', swatch: '#efe6d6', roughness: 0.12 },                    // glazed stoneware: a cream glaze that shines
  tea: { color: '#4a2410', swatch: '#7a4a22', roughness: 0.04 },
  copper: { color: '#d49a72', swatch: '#b2724a', roughness: 0.38, metalness: 1 },     // bands on the sauna bucket, a little dulled by the steam
  glass: { color: '#e8f0ee', roughness: 0.02, transparent: true, opacity: 0.08, depthWrite: false, fresnel: 0.7, seeThrough: true },   // clear, reflecting more at a slant
  // still water in a vessel: clear, under a mirror-smooth surface that barely moves. It tints what lies under it blue-green
  // (attenuation) and bends it a little. `thickness` is how far the bent ray travels before the picture behind is read; that
  // picture is the screen, so a long ray reads past the vessel's rim. Keep it short. swatch: its drawn colour
  water: { color: '#ffffff', swatch: '#619fb5', roughness: 0.03, transmission: 1, ior: 1.33, thickness: 0.12, attenuationColor: '#86cfd6', attenuationDistance: 0.26, maps: ['ripples'], normalScale: 1 },
  glow: { color: '#ffd9a0', emissive: '#ffb45a', emissiveIntensity: 3, roughness: 0.6 },
  // kinds of stone (stones-fine.js), laid on from three sides by position: no UVs needed, no seams
  fieldstone: rock('fieldstone', '#8c8886', 1.2), granite: rock('granite', '#a3928b'), limestone: rock('limestone', '#c9bea3', 1.1),
  sandstone: rock('sandstone', '#bd8657'), slatestone: rock('slatestone', '#5c5f68'), basalt: rock('basalt', '#4a4a4e', 1.2),
  diabase: rock('diabase', '#4e534c'), cobble: rock('cobble', '#988f84', 0.8, '#b9ae9f'), cobbledark: rock('cobble', '#67656b', 0.8, '#7a7880'),
  quartz: rock('cobble', '#e4dfd4', 0.5, '#efe9df', 0.8),
  pondbed: rock('pondBed', '#a89c80', 1.2),                                           // the bed of the pond, seen through its water
  // the bike trailer (objects/bike-trailer): brushed green paint with chips, the same worn through along the top of a tube, softwood boards
  greenpaint: { color: '#ffffff', swatch: '#2f7a3c', roughness: 1, maps: ['greenPaint'], normalScale: 1 },
  greenworn: { color: '#ffffff', swatch: '#5a8a5c', roughness: 1, maps: ['greenWorn'], normalScale: 1 },
  deckwood: { color: '#ffffff', swatch: '#c2935c', roughness: 1, maps: ['deckWood'], normalScale: 0.9 },
  biketyre: { color: '#ffffff', swatch: '#2b2a2c', roughness: 1, maps: ['bikeTyre'], normalScale: 1.2 },
  wheeldisc: { color: '#6f6d65', roughness: 0.68, metalness: 0.1 },
  yellowtape: { color: '#f2d312', roughness: 0.45 }, redband: { color: '#c8202a', roughness: 0.42 },
  // broadleaf trees (objects/nature/broadleaf.js): ridged bark, in the colours of the wood's own vertices
  trunkOak: { color: '#ffffff', swatch: '#75685a', roughness: 1, maps: ['ridgedBark'], normalScale: 1.5 },
  moss: { ...rock('moss', '#7c9046', 1.5), sheen: 0.5, sheenRoughness: 0.8, sheenColor: '#d6eea0' },
};

// Light that comes through a thin sheet from behind (a leaf against the sun): added to each direct light, in the sheet's own colour.
/**
 * Lays a surface's drawn textures on from three sides, by the mesh's own position in metres, blended by which way the
 * surface faces: for stones, whose shapes have no UVs worth the name. Colour, roughness and relief alike.
 */
function addTriplanar(m) {
  const rep = (m.map || m.normalMap || m.roughnessMap).repeat, uRep = { value: new THREE.Vector2(rep.x, rep.y) };
  m.onBeforeCompile = sh => {
    sh.uniforms.uTriRep = uRep;
    sh.vertexShader = 'varying vec3 vTriP;\nvarying vec3 vTriN;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vTriP = transformed; vTriN = objectNormal;');
    sh.fragmentShader = 'varying vec3 vTriP;\nvarying vec3 vTriN;\nuniform vec2 uTriRep;\nuniform mat3 normalMatrix;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `
  vec3 triW = pow(abs(normalize(vTriN)), vec3(4.0)); triW /= triW.x + triW.y + triW.z;
  vec2 tuX = vTriP.zy * uTriRep, tuY = vTriP.xz * uTriRep, tuZ = vTriP.xy * uTriRep;
  #ifdef USE_MAP
    diffuseColor *= texture2D(map, tuX) * triW.x + texture2D(map, tuY) * triW.y + texture2D(map, tuZ) * triW.z;
  #endif`)
      .replace('#include <roughnessmap_fragment>', `
  float roughnessFactor = roughness;
  #ifdef USE_ROUGHNESSMAP
    roughnessFactor *= texture2D(roughnessMap, tuX).g * triW.x + texture2D(roughnessMap, tuY).g * triW.y + texture2D(roughnessMap, tuZ).g * triW.z;
  #endif`)
      .replace('#include <normal_fragment_maps>', `
  #ifdef USE_NORMALMAP_TANGENTSPACE
  {
    // each side's relief turned to face its own way, then blended (whiteout)
    vec3 on = normalize(vTriN);
    vec3 nX = texture2D(normalMap, tuX).xyz * 2.0 - 1.0, nY = texture2D(normalMap, tuY).xyz * 2.0 - 1.0, nZ = texture2D(normalMap, tuZ).xyz * 2.0 - 1.0;
    nX.xy *= normalScale; nY.xy *= normalScale; nZ.xy *= normalScale;
    nX = vec3(nX.xy + on.zy, abs(nX.z) * on.x); nY = vec3(nY.xy + on.xz, abs(nY.z) * on.y); nZ = vec3(nZ.xy + on.xy, abs(nZ.z) * on.z);
    normal = normalize(normalMatrix * normalize(nX.zyx * triW.x + nY.xzy * triW.y + nZ.xyz * triW.z));
  }
  #endif`);
  };
  m.customProgramCacheKey = () => 'triplanar';
}

function addBacklight(m, tint) {
  const uBack = { value: new THREE.Vector3(...tint) };
  m.onBeforeCompile = sh => {
    sh.uniforms.uBack = uBack;
    sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
      uniform vec3 uBack;
      void RE_Direct_Sheet( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
        RE_Direct_Physical( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
        float through = saturate( dot( - geometryNormal, directLight.direction ) );
        reflectedLight.directDiffuse += through * directLight.color * BRDF_Lambert( material.diffuseColor ) * uBack;
      }
      #undef RE_Direct
      #define RE_Direct RE_Direct_Sheet`);
  };
  m.customProgramCacheKey = () => 'sheet-backlight';
}

/**
 * The textures the Realistic materials for these palette keys draw from, made a few rows at a time (a generator, see
 * core/steps.js and textureSteps), with the ground's and the water's; afterwards asking for those materials is quick.
 */
export function* surfaceSteps(keys) {
  const names = new Set(['meadowEarth', 'ripples']);
  for (const k of keys) for (const n of SURFACES[k]?.maps || []) names.add(n);
  for (const n of names) yield* TEX.textureSteps(n);
}

/** The material set of the Realistic style; the same interface as the drawn styles' set (see createMaterials). */
export function createRealisticMaterials(style = 'real') {
  const cache = new Map(), st = STYLES[styleIndex(style)];
  const colorHex = key => { const s = SURFACES[key]; if (!s && !PAL[key]) throw new Error(`no palette entry "${key}"`); return s?.swatch || s?.color || PAL[key][2]; };
  const get = (key, opt = {}) => {
    const id = key + (Object.keys(opt).length ? JSON.stringify(opt) : '');
    if (cache.has(id)) return cache.get(id);
    if (!PAL[key] && !SURFACES[key]) throw new Error(`no palette entry "${key}"`);
    const s = SURFACES[key] || {}, physical = s.sheen !== undefined || s.transmission !== undefined;
    const par = { color: s.color || PAL[key][2], roughness: s.roughness ?? 0.85, metalness: s.metalness ?? 0, side: DOUBLE_SIDED.has(key) ? THREE.DoubleSide : THREE.FrontSide };
    for (const name of s.maps || []) Object.assign(par, TEX[name]());
    if (par.normalMap) par.normalScale = new THREE.Vector2(s.normalScale ?? 1, s.normalScale ?? 1);
    if (s.sheen !== undefined) Object.assign(par, { sheen: s.sheen, sheenRoughness: s.sheenRoughness ?? 0.6, sheenColor: new THREE.Color(s.sheenColor || '#ffffff') });
    if (s.transmission) Object.assign(par, { transmission: s.transmission, ior: s.ior ?? 1.5, thickness: s.thickness ?? 0 });
    if (s.attenuationColor) Object.assign(par, { attenuationColor: new THREE.Color(s.attenuationColor), attenuationDistance: s.attenuationDistance ?? 1 });
    if (s.emissive) Object.assign(par, { emissive: new THREE.Color(s.emissive), emissiveIntensity: s.emissiveIntensity ?? 1 });
    if (s.transparent) Object.assign(par, { transparent: true, opacity: s.opacity ?? 0.5, depthWrite: s.depthWrite ?? true });
    if (s.fresnel) par.envMapIntensity = 1.6;
    const m = new (physical ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)({ ...par, ...opt });
    if (s.triplanar) addTriplanar(m);
    if (s.backlight) addBacklight(m, s.backlight);
    if (s.fresnel) addFresnel(m, s.fresnel);
    if (s.seeThrough) m.userData.seeThrough = true;
    m.userData.key = key; m.userData.swatch = colorHex(key);
    cache.set(id, m);
    return m;
  };
  const color = key => new THREE.Color(colorHex(key));
  const owns = m => [...cache.values()].includes(m);
  const dispose = () => { cache.forEach(m => m.dispose()); cache.clear(); };   // the drawn textures are shared and stay
  // si is the palette column for code that still draws from the palette (painted ground, flat water): the painted one
  return { si: 2, style: st, real: true, get, color, owns, dispose };
}

/** Opacity that grows from the material's own towards `edge` where the surface is seen at a slant. */
function addFresnel(m, edge) {
  m.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>',
      `diffuseColor.a = mix(diffuseColor.a, ${edge.toFixed(3)}, pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 4.0));\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'fresnel' + edge;
}

/**
 * A sky to light the scene and to reflect in it, as a prefiltered environment map: blue overhead, a warm haze at the
 * horizon, a glow round the sun, and the light the ground throws back up. Colours are linear light, from the style.
 * Returns the texture for scene.environment (and scene.background); dispose it when done.
 * Option sun: [x, y, z], the direction to the sun, where it is not the style's own (a low evening sun for a film shot).
 * Option light: another light than the style's (see daylight.js).
 */
export function skyEnvironment(renderer, style = 'real', { sun = null, light = null } = {}) {
  const st = { ...STYLES[styleIndex(style)], ...light }, v = a => new THREE.Vector3(...a);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { uSun: { value: v(sun || st.sun).normalize() }, uZenith: { value: v(st.zenith) }, uHorizon: { value: v(st.horizon) }, uBounce: { value: v(st.bounce) }, uGlow: { value: v(st.glow) } },
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vDir; uniform vec3 uSun, uZenith, uHorizon, uBounce, uGlow;
      void main() {
        vec3 d = normalize(vDir);
        vec3 col = d.y > 0.0 ? mix(uHorizon, uZenith, pow(d.y, 0.65)) : mix(uHorizon, uBounce, smoothstep(0.0, -0.18, d.y));
        float s = max(dot(d, uSun), 0.0);
        col += uGlow * (0.45 * pow(s, 5.0) + 2.5 * pow(s, 48.0)) * smoothstep(-0.12, 0.05, d.y);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const scene = new THREE.Scene(), dome = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), mat);
  scene.add(dome);
  const pmrem = new THREE.PMREMGenerator(renderer), texture = pmrem.fromScene(scene, 0, 1, 200).texture;
  pmrem.dispose(); dome.geometry.dispose(); mat.dispose();
  return texture;
}
