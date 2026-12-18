import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { STYLES, styleIndex } from './palette.js';
import { skyEnvironment } from './realistic.js';
import { SoftenPass } from './soften.js';

/**
 * Sets a renderer and a scene up for the Realistic style and renders them:
 *  - filmic tone mapping at the style's exposure
 *  - the style's sky as the scene's environment (it lights every material and shows in the glossy ones) and, blurred, as its background
 *  - ambient occlusion over the picture: the soft shade where things touch and inside folds, which shadow maps miss
 *
 *   const look = realisticRendering(renderer, scene, camera);
 *   look.render();            // in the loop, instead of renderer.render(scene, camera)
 *   look.setSize();           // after renderer.setSize / setPixelRatio
 *   look.setScale(1.5);       // the size in metres of what is looked at: small things get a shorter occlusion reach
 *   look.setSoften({ from, to, radius });   // with the `soften` option: moves the distance blur (see soften.js)
 *   look.dispose();           // puts the renderer and the scene back as they were
 *
 * Add your own sun: a DirectionalLight from STYLES' `sun`, `sunC` and `sunI` with shadows.
 *
 * Options: occlusion false leaves the ambient occlusion out (it draws the scene a second time and is the costly part: leave it
 * out on phones). soften: { from, to, radius, taps } blurs the distance a little, so that small far things do not flicker.
 */
export function realisticRendering(renderer, scene, camera, { style = 'real', background = true, blur = 0.3, occlusion = true, soften = null } = {}) {
  const st = STYLES[styleIndex(style)];
  const was = { tm: renderer.toneMapping, ex: renderer.toneMappingExposure, env: scene.environment, envI: scene.environmentIntensity, bg: scene.background, blur: scene.backgroundBlurriness };
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = st.exposure ?? 1;
  const environment = skyEnvironment(renderer, st.id);
  scene.environment = environment; scene.environmentIntensity = st.envI ?? 1;
  if (background) { scene.background = environment; scene.backgroundBlurriness = blur; }

  // the picture is drawn into a float buffer with multisampling, shaded by the occlusion pass, then tone mapped to the screen
  const size = renderer.getSize(new THREE.Vector2());
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(Math.max(1, size.x), Math.max(1, size.y), { type: THREE.HalfFloatType, samples: 4, ...(soften ? { depthTexture: new THREE.DepthTexture(1, 1) } : {}) }));
  composer.addPass(new RenderPass(scene, camera));
  // the distance blur comes straight after the scene, while the buffer it reads still holds the scene's depth
  const soft = soften ? new SoftenPass(camera, soften) : null;
  if (soft) composer.addPass(soft);
  let ao = null;
  if (occlusion) {
    ao = new GTAOPass(scene, camera, size.x, size.y);
    ao.normalMaterial.side = THREE.DoubleSide;                                           // leaves and other sheets are seen from both sides
    // the pass draws the scene once more for depth and normals, with one material for everything: the sky must stay out of that
    const draw = ao.render.bind(ao);
    ao.render = (...a) => { const bg = scene.background; scene.background = null; try { draw(...a); } finally { scene.background = bg; } };
    // ...and so must glass: drawn there it is a solid wall, which darkens the stone round every pane, and two panes back to back flicker
    const hide = ao.overrideVisibility.bind(ao), seeThrough = m => m.transparent || m.transmission > 0;
    // grass and reeds stay out of it too (userData.noAO): among blades that close it finds every one shaded by the next, and blackens them
    ao.overrideVisibility = () => { hide(); scene.traverse(o => { if (o.isMesh && (o.userData.noAO || [].concat(o.material).every(seeThrough))) o.visible = false; }); };
    ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 12, radiusExponent: 2, rings: 4, samples: 16 });       // smoothed well: its raw result is dotted
    composer.addPass(ao);
  }
  composer.addPass(new OutputPass());
  const setSize = () => { const s = renderer.getSize(new THREE.Vector2()); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(Math.max(1, s.x), Math.max(1, s.y)); };
  // the reach is that of real contact shade, a hand's width up to a third of a metre, however large the scene: a reach that
  // grows with a building darkens whole corners of its rooms and hangs a dotted halo round thin things like stalks
  const setScale = r => ao?.updateGtaoMaterial({ radius: Math.min(0.35, Math.max(0.06, r * 0.25)), distanceExponent: 1, thickness: 1, scale: 1.3, samples: 16, distanceFallOff: 1, screenSpaceRadius: false });
  setSize(); setScale(1);
  return {
    environment, composer, occlusion: ao, setSize, setScale, setSoften: o => soft?.set(o),
    render: dt => composer.render(dt),
    dispose() {
      renderer.toneMapping = was.tm; renderer.toneMappingExposure = was.ex;
      scene.environment = was.env; scene.environmentIntensity = was.envI;
      if (background) { scene.background = was.bg; scene.backgroundBlurriness = was.blur; }
      environment.dispose(); ao?.dispose(); soft?.dispose(); composer.dispose();
    },
  };
}
