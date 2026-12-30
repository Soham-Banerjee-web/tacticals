// Two fixed split distances let us share the same shader across static batches,
// streamed GLBs and animated operators without replacing their compile hooks.
import { CSM } from "three/addons/csm/CSM.js";
import { CSMShader } from "three/addons/csm/CSMShader.js";
import * as T from "three";
const original = T.ShaderChunk.lights_fragment_begin;
const nearSplit = 0.216,
  far = 76;
class SunCascades extends CSM {
  _injectInclude() {
    // Only world passes with two shadow casting directional lights participate.
    // Keep the original path for the first person and Gunsmith cameras.
    T.ShaderChunk.lights_fragment_begin = `
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS == 2 && NUM_DIR_LIGHTS == 2
#define USE_CSM
#define CSM_CASCADES 2
#define CSM_FADE
const vec2 CSM_cascades[2] = vec2[2](vec2(0.,${nearSplit}),vec2(${nearSplit},1.));
const float cameraNear=.042;
const float shadowFar=${far}.;
${CSMShader.lights_fragment_begin}
#undef CSM_FADE
#undef CSM_CASCADES
#undef USE_CSM
#else
${original}
#endif`;
  }
}
export function daylight(view) {
  const { r, cam, world, config } = view;
  const { s, sun } = world;
  if (
    !sun ||
    config.quality < 3 ||
    r.capabilities.maxTextures < 16 ||
    r.capabilities.maxTextureSize < 2048
  )
    return;
  s.remove(sun);
  const res = config.quality === 4 ? 2048 : 1536;
  const csm = new SunCascades({
    camera: cam,
    parent: s,
    maxFar: far,
    cascades: 2,
    mode: "custom",
    customSplitsCallback: (_, n, f, splits) => splits.push(nearSplit, 1),
    lightDirection: sun.position.clone().normalize().negate(),
    lightIntensity: sun.intensity,
    shadowMapSize: res,
    shadowBias: -0.00011,
    lightNear: 0.1,
    lightFar: 320,
    lightMargin: 76,
  });
  csm.fade = true;
  let lens = "",
    size = res;
  return {
    draw() {
      const next = view.scale < 0.65 ? 768 : view.scale > 0.82 ? res : size;
      for (const light of csm.lights) {
        light.color.copy(sun.color);
        light.intensity = sun.intensity;
        light.shadow.normalBias = 0.022;
        if (next !== size) {
          light.shadow.map?.dispose();
          light.shadow.map = null;
          light.shadow.mapSize.setScalar(next);
        }
      }
      csm.shadowMapSize = size = next;
      const key = cam.aspect + "/" + cam.fov.toFixed(2);
      if (key !== lens) {
        csm.updateFrustums();
        lens = key;
      }
      cam.updateMatrixWorld();
      csm.update();
    },
    dispose() {
      csm.remove();
      for (const l of csm.lights) l.shadow.dispose();
      csm.dispose();
    },
  };
}
