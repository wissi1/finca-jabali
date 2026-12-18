import * as THREE from 'three';
import { STYLES, styleIndex } from './palette.js';
import { SOFTEN_GLSL, softenUniforms, softenDefines, softenFrom, setSoften } from './soften.js';

// The drawn styles' surfaces and lines, beyond one flat colour per palette key.
//
// Laid surfaces (masonry, paving, cast concrete, floor tiles) are drawn as what they are made of: each stone, slab, panel
// or tile its own tone, the joints between them drawn in, and the style's own texture over them: hatching in the shade in
// Ink, a chalky grain in Pastel, uneven brushy washes in Painted. All of it is worked out in the shader from the surface's
// UVs, which the Builder gives in metres, so blocks and joints come out at their true size and where the Realistic style's
// drawn textures put them.
//
// drawnRendering adds lines at creases (a wall meeting the floor, the edge of an arch) to the outlines round silhouettes.

/**
 * Laid surfaces by palette key. size: [across, up] of one unit in metres; joint: half the joint's width in metres;
 * offset: how far each row is pushed along (a fraction of a unit); jitter: how much joints wander along a course.
 */
export const LAID = {
  masonry: { kind: 'courses', size: [0.55, 0.3], joint: 0.006, offset: 0.5, jitter: 0.22 },       // dressed stone in courses
  paving: { kind: 'courses', size: [0.6, 0.6], joint: 0.004, offset: 0.5, jitter: 0 },          // flags, every other row moved on by half
  concrete: { kind: 'courses', size: [2.4, 0.6], joint: 0.0025, offset: 0.5, jitter: 0 },       // panel-cast, as the Realistic texture
  floortile: { kind: 'courses', size: [0.8, 0.8], joint: 0.0016, offset: 0, jitter: 0 },        // tiles, as the Realistic texture
};

// how each drawn style draws them: tone: how much units differ; dark: what a joint does to the colour; px: a joint's
// least half-width on screen
const LOOK = [
  { tone: 0.07, dark: 0.42, px: 0.55 },                // Ink: flat tones, crisp dark joints
  { tone: 0.06, dark: 0.82, px: 0.9 },                 // Pastel: soft, light joints
  { tone: 0.12, dark: 0.62, px: 0.75 },                // Painted: uneven washes, joints that pool
];

const NOISE = /* glsl */`
float dHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float dNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(dHash(i), dHash(i + vec2(1.0, 0.0)), f.x), mix(dHash(i + vec2(0.0, 1.0)), dHash(i + vec2(1.0, 1.0)), f.x), f.y); }
float dFbm(vec2 p) { return dNoise(p) * 0.5 + dNoise(p * 2.03 + 7.1) * 0.3 + dNoise(p * 4.01 + 3.7) * 0.2; }
`;

/**
 * A laid surface at u (metres): x the distance to the nearest joint (metres), y a number for the unit it is on (0..1),
 * z the unit's smaller side (metres). Courses run along u; joints within a course wander by JITTER.
 */
const LAID_GLSL = /* glsl */`
vec3 laid(vec2 u) {
  float row = floor(u.y / SIZE.y), fy = fract(u.y / SIZE.y), sh = OFFSET * mod(row, 2.0);
  float k0 = floor(u.x / SIZE.x - sh), e = 1e3, id = 0.0;
  for (int i = -1; i <= 1; i++) {
    float k = k0 + float(i);
    float a = (k + sh) * SIZE.x + (dHash(vec2(k, row * 1.7 + 3.0)) - 0.5) * JITTER;
    float b = (k + 1.0 + sh) * SIZE.x + (dHash(vec2(k + 1.0, row * 1.7 + 3.0)) - 0.5) * JITTER;
    if (u.x >= a && u.x < b) { e = min(u.x - a, b - u.x); id = dHash(vec2(k, row)); }
  }
  return vec3(min(e, min(fy, 1.0 - fy) * SIZE.y), id, min(SIZE.x, SIZE.y));
}
`;

/** Gives a drawn style's toon material for `key` its laid surface and the style's texture, if the key is a laid surface. */
export function drawSurface(material, key, style) {
  const L = LAID[key], si = styleIndex(style); if (!L || si > 2) return material;
  const S = LOOK[si], f = x => (+x).toFixed(5);
  material.onBeforeCompile = sh => {
    sh.vertexShader = 'varying vec2 vLaid;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vLaid = uv;');
    sh.fragmentShader = `varying vec2 vLaid;
#define SIZE vec2(${f(L.size[0])}, ${f(L.size[1])})
#define OFFSET ${f(L.offset)}
#define JITTER ${f(L.jitter)}
${NOISE}${LAID_GLSL}
` + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
  vec3 lay = laid(vLaid);
  float fw = max(length(fwidth(vLaid)), 1e-6), seen = smoothstep(5.0, 14.0, lay.z / fw);     // metres a pixel covers; joints fade where units get small
  float jw = max(${f(L.joint)}, fw * ${f(S.px)})${si === 2 ? ' * (0.7 + 0.6 * dNoise(vLaid * 23.0))' : ''};
  float joint = (1.0 - smoothstep(jw - fw * 0.7, jw + fw * 0.7, lay.x)) * seen;
  float tone = 1.0 + ${f(S.tone)} * (lay.y - 0.5) * 2.0;
  ${si === 1 ? 'tone *= 0.95 + 0.1 * dFbm(vLaid * 7.0 + lay.y * 9.0); tone *= 1.0 - 0.05 * dNoise(vLaid * 90.0) * smoothstep(1.5, 4.0, 0.011 / fw);' : ''}
  ${si === 2 ? 'tone *= 0.88 + 0.24 * dFbm(vec2(vLaid.x * 1.3, vLaid.y * 5.5) + lay.y * 13.0); tone *= 1.0 - 0.12 * (1.0 - smoothstep(0.0, 0.035, lay.x)) * seen;' : ''}
  diffuseColor.rgb *= tone;
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * ${f(S.dark)}, joint);`)
      .replace('#include <opaque_fragment>', si !== 0 ? '#include <opaque_fragment>' : `
  #if NUM_DIR_LIGHTS > 0
  {
    // hatching in the shade of the sun: diagonal strokes 9 cm apart, broken where the stroke runs out, only near enough to
    // be drawn stroke by stroke (from further away the shade stays a flat tone, as Ink has it)
    float lit = luminance(reflectedLight.directDiffuse) / max(luminance(BRDF_Lambert(diffuseColor.rgb) * directionalLights[0].color), 1e-4);
    float shade = 1.0 - smoothstep(0.15, 0.65, lit), sp = 0.09, near = smoothstep(7.0, 14.0, sp / fw);
    float t = (vLaid.x + vLaid.y) / sp, d = abs(fract(t) - 0.5) * sp * 0.7071, w = sp * 0.05;
    float run = step(0.35, dNoise(vec2(floor(t) * 3.1, (vLaid.x - vLaid.y) * 2.2)));                  // strokes have ends
    float h = (1.0 - smoothstep(w - fw * 0.7, w + fw * 0.7, d)) * run;
    outgoingLight *= 1.0 - 0.2 * h * shade * near;
  }
  #endif
  #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => `laid-${key}-${si}`;
  return material;
}

/**
 * The drawn styles' rendering: the scene as it is, then lines where neighbouring pixels face very different ways (creases),
 * found from a picture of the surfaces' directions. Meshes marked userData.noOutline (water, grass) or userData.noCrease
 * (foliage) draw none.
 *
 *   const look = drawnRendering(renderer, scene, camera, { style: 'ink' });
 *   look.render();            // in the loop, instead of renderer.render(scene, camera)
 *   look.setSize();           // after the canvas changes size
 *
 * soften: { from, to, radius, taps } blurs the distance a little and fades the crease lines there, so that small far things
 * do not flicker (see soften.js). The scene is then drawn into a buffer of its own, with its own edge smoothing and depth,
 * and from there to the canvas; look.setSoften({ from, to, radius }) moves the blur.
 */
export function drawnRendering(renderer, scene, camera, { style = 'ink', creases = true, soften = null } = {}) {
  const st = STYLES[styleIndex(style)], c = st.crease || { color: '#1b1830', opacity: 0.8, angle: 32, width: 1 };
  const rt = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: true });
  // the surfaces' directions, drawn on the sides the mesh shows; none (alpha 0) for meshes that draw no creases
  const front = new THREE.MeshNormalMaterial(), both = new THREE.MeshNormalMaterial({ side: THREE.DoubleSide }), back = new THREE.MeshNormalMaterial({ side: THREE.BackSide });
  const noneMat = new THREE.MeshBasicMaterial({ color: 0x000000, opacity: 0, blending: THREE.NoBlending, side: THREE.DoubleSide });
  const dirOf = m => { m = [].concat(m)[0]; return m?.side === THREE.DoubleSide ? both : m?.side === THREE.BackSide ? back : front; };
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { tN: { value: rt.texture }, texel: { value: new THREE.Vector2() }, color: { value: new THREE.Color(c.color) }, opacity: { value: c.opacity }, cosA: { value: Math.cos(c.angle * Math.PI / 180) }, ...(soften ? softenUniforms(soften) : {}) },
    defines: soften ? { ...softenDefines(soften), SOFTEN: 1 } : {},
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D tN; uniform vec2 texel; uniform vec3 color; uniform float opacity, cosA; varying vec2 vUv;
      #ifdef SOFTEN
        ${SOFTEN_GLSL}
      #endif
      void main() {
        vec4 c = texture2D(tN, vUv); if (c.a < 0.5) discard;
        vec3 n = normalize(c.rgb * 2.0 - 1.0); float e = 0.0;
        for (int i = 0; i < 4; i++) {
          vec2 o = i == 0 ? vec2(1.0, 0.0) : i == 1 ? vec2(-1.0, 0.0) : i == 2 ? vec2(0.0, 1.0) : vec2(0.0, -1.0);
          vec4 m = texture2D(tN, vUv + o * texel); if (m.a < 0.5) continue;
          e = max(e, smoothstep(cosA + 0.06, cosA - 0.06, dot(n, normalize(m.rgb * 2.0 - 1.0))));
        }
        if (e <= 0.0) discard;
        #ifdef SOFTEN
          e *= 1.0 - 0.7 * softness(vUv);            // far away a line is thinner than a pixel and would flicker: it fades
        #endif
        gl_FragColor = vec4(color, e * opacity);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthTest: false, depthWrite: false,
  }));
  // with the distance blur: the scene's own buffer, and the quad that brings it to the canvas
  const main = soften ? new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(1, 1) }) : null;
  const show = soften ? new THREE.Mesh(quad.geometry, new THREE.ShaderMaterial({
    uniforms: { tC: { value: main.texture }, ...softenUniforms(soften) }, defines: softenDefines(soften),
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D tC; varying vec2 vUv;\n${SOFTEN_GLSL}
      void main() {
        gl_FragColor = softened(tC, vUv);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    depthTest: false, depthWrite: false,
  })) : null;
  if (show) show.frustumCulled = false;
  const showScene = new THREE.Scene(); if (show) showScene.add(show);
  quad.frustumCulled = false;
  const quadScene = new THREE.Scene(); quadScene.add(quad);
  const quadCam = new THREE.Camera();
  const setSize = () => {
    const v = renderer.getDrawingBufferSize(new THREE.Vector2()), w = c.width || 1;
    rt.setSize(v.x, v.y); quad.material.uniforms.texel.value.set(w / v.x, w / v.y);
    main?.setSize(v.x, v.y);
  };
  setSize();
  const swapped = [], hidden = [], clear = new THREE.Color();
  const render = () => {
    if (main) {
      renderer.setRenderTarget(main); renderer.render(scene, camera); renderer.setRenderTarget(null);
      softenFrom(show.material.uniforms, main, camera); softenFrom(quad.material.uniforms, main, camera);
      renderer.render(showScene, quadCam);
    } else renderer.render(scene, camera);
    if (!creases) return;
    // the surfaces' directions, each mesh in its place; outline hulls, lines and helpers left out
    scene.traverseVisible(o => {
      if (o.isMesh && !o.userData.hull && !o.material?.userData?.outline && !o.material?.userData?.seeThrough) { swapped.push([o, o.material]); o.material = o.userData.noOutline || o.userData.noCrease ? noneMat : dirOf(o.material); }
      else if (o.isMesh || o.isLine || o.isPoints || o.isSprite) hidden.push(o);
    });
    hidden.forEach(o => { o.visible = false; });
    const bg = scene.background, fog = scene.fog, alpha = renderer.getClearAlpha(); renderer.getClearColor(clear);
    scene.background = null; scene.fog = null;
    renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, camera);
    renderer.setRenderTarget(null); renderer.setClearColor(clear, alpha);
    scene.background = bg; scene.fog = fog;
    swapped.forEach(([o, m]) => { o.material = m; }); hidden.forEach(o => { o.visible = true; }); swapped.length = hidden.length = 0;
    const auto = renderer.autoClear; renderer.autoClear = false; renderer.render(quadScene, quadCam); renderer.autoClear = auto;
  };
  const dispose = () => { rt.dispose(); main?.dispose(); show?.material.dispose(); [front, both, back, noneMat].forEach(m => m.dispose()); quad.geometry.dispose(); quad.material.dispose(); };
  const setSoft = o => { if (show) { setSoften(show.material.uniforms, o); setSoften(quad.material.uniforms, o); } };
  return { render, setSize, dispose, setSoften: setSoft, target: main,      // target: the buffer the scene is drawn into (with soften), for renderer.compileAsync
    set creases(v) { creases = v; }, get creases() { return creases; } };
}
