import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

/**
 * Distance softening: what lies far from the eye is blurred a little, so that leaves, blades and thin lines smaller than a
 * pixel melt into a soft tone and do not flicker from frame to frame. Near things stay sharp, and do not smear into what
 * lies behind them.
 *
 *   soften: { from: 28, to: 90, radius: 1.6, taps: 8 }
 *
 * from / to: the distances in metres between which the blur grows from none to full. radius: the blur's reach at full
 * strength, in pixels of the picture. taps: 8, or 4 for weak graphics chips.
 *
 * Both renderers take it as their `soften` option (realisticRendering, drawnRendering) and return setSoften({ from, to, radius })
 * to move it, for instance with the distance to what is looked at.
 */
export const SOFTEN_GLSL = /* glsl */`
  uniform sampler2D tSoftDepth; uniform vec2 uSoftTexel; uniform vec3 uSoft; uniform vec2 uSoftClip;
  float softness(vec2 uv) {
    float z = texture2D(tSoftDepth, uv).x * 2.0 - 1.0, n = uSoftClip.x, f = uSoftClip.y;
    return smoothstep(uSoft.x, uSoft.y, 2.0 * n * f / (f + n - z * (f - n)));
  }
  vec4 softened(sampler2D tC, vec2 uv) {
    vec4 c = texture2D(tC, uv); float s = softness(uv); if (s < 0.02) return c;
    float w = 1.0; vec2 r = uSoftTexel * uSoft.z * s;
    for (int i = 0; i < SOFT_TAPS; i++) {
      float a = (float(i) + 0.5) * 6.2832 / float(SOFT_TAPS);
      #if SOFT_TAPS > 4
        float reach = mod(float(i), 2.0) < 0.5 ? 1.0 : 0.55;
      #else
        float reach = 0.8;
      #endif
      vec2 u = uv + vec2(cos(a), sin(a)) * r * reach;
      float k = softness(u);                       // a near thing beside a far one takes no part: it would smear into the distance
      c += texture2D(tC, u) * k; w += k;
    }
    return c / w;
  }`;

export const softenUniforms = ({ from = 28, to = 90, radius = 1.6 } = {}) => ({
  tSoftDepth: { value: null }, uSoftTexel: { value: new THREE.Vector2(1, 1) }, uSoft: { value: new THREE.Vector3(from, to, radius) }, uSoftClip: { value: new THREE.Vector2(0.1, 1000) },
});
export const softenDefines = ({ taps = 8 } = {}) => ({ SOFT_TAPS: taps > 4 ? 8 : 4 });

/** Sets the uniforms for a picture `target` (a render target with a depth texture) seen by `camera`. */
export function softenFrom(uniforms, target, camera) {
  uniforms.tSoftDepth.value = target.depthTexture; uniforms.uSoftTexel.value.set(1 / target.width, 1 / target.height);
  uniforms.uSoftClip.value.set(camera.near, camera.far);
}
export function setSoften(uniforms, { from, to, radius } = {}) {
  const u = uniforms.uSoft.value;
  if (from != null) u.x = from; if (to != null) u.y = Math.max(to, u.x + 0.01); if (radius != null) u.z = radius;
}

/** A pass for an EffectComposer, to follow the RenderPass directly: it reads the depth the scene was drawn with. */
export class SoftenPass extends Pass {
  constructor(camera, opt = {}) {
    super();
    this.camera = camera;
    this.material = new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: null }, ...softenUniforms(opt) }, defines: softenDefines(opt),
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `varying vec2 vUv; uniform sampler2D tDiffuse;\n${SOFTEN_GLSL}\nvoid main() { gl_FragColor = softened(tDiffuse, vUv); }`,
      depthTest: false, depthWrite: false, toneMapped: false,
    });
    this.quad = new FullScreenQuad(this.material);
  }
  render(renderer, writeBuffer, readBuffer) {
    const u = this.material.uniforms;
    u.tDiffuse.value = readBuffer.texture; softenFrom(u, readBuffer, this.camera);
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
  }
  set(opt) { setSoften(this.material.uniforms, opt); }
  dispose() { this.material.dispose(); this.quad.dispose(); }
}
