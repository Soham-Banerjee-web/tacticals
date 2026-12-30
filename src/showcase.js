import * as T from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

// Per-map dolly paths, framing landmarks either side of the operator.
// [x, camera height, z relative to map edge, look x, look height, vertical FOV]
const shots = {
  3: [-0.7, 2.34, 0.84, 1.3, 2.25, 60],
  4: [0.68, 2.18, 0.83, -2.2, 2.42, 61],
  5: [1.56, 2.05, 0.8, -0.55, 2.72, 64],
  6: [-1.25, 2.52, 0.84, 1.32, 2.1, 59],
  7: [0.5, 1.65, 0.82, -1.35, 3.05, 68],
  8: [-0.6, 2.02, 0.81, 1.23, 2.44, 63],
};

function makePass(hdr) {
  // The depth attachment also enables the game's planar reflection pass.
  const target = new T.WebGLRenderTarget(1, 1, {
    type: hdr ? T.HalfFloatType : T.UnsignedByteType,
    depthTexture: new T.DepthTexture(1, 1),
  });
  const quad = new FullScreenQuad(
    new T.ShaderMaterial({
      depthWrite: false,
      depthTest: false,
      uniforms: {
        image: { value: target.texture },
        depth: { value: target.depthTexture },
        clip: { value: new T.Vector2() },
        pixel: { value: new T.Vector2() },
        bench: { value: 0 },
        night: { value: 0 },
      },
      vertexShader:
        "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}",
      fragmentShader: `varying vec2 v;
        uniform sampler2D image,depth;
        uniform vec2 pixel,clip;
        uniform float bench,night;
        void main(){
          vec2 q=v-vec2(.46,.54);
          float z=texture2D(depth,v).r;
          float meters=clip.x*clip.y / mix(clip.y,clip.x,z);
          // Keep the foreground and nearby shopfronts crisp. Soften distant
          // mountains and signs. Gunsmith gets a much shallower focal plane.
          float farBlur=smoothstep(14.,58.,meters);
          vec2 radius=pixel*(.48+.93*farBlur+3.8*bench);
          vec3 scene=texture2D(image,v).rgb*4.;
          for(int i=0;i<6;i++){
            float a=float(i)*2.4;
            scene+=texture2D(image,v+vec2(sin(a),cos(a))*radius*sqrt(float(i)+1.)*.58).rgb;
          }
          scene*=.1;
          float lum=dot(scene,vec3(.2126,.7152,.0722));
          scene=mix(vec3(lum),scene,1.1);
          // Cool reflected sky in the shade and warm highlights at the horizon.
          scene*=mix(vec3(.91,1.,1.13),vec3(1.12,1.035,.97),smoothstep(.09,.58,lum));
          float glow=exp(-dot(q,q)*9.);
          vec3 haze=mix(vec3(1.,.86,.68),vec3(.16,.4,1.),night);
          vec3 color=scene+glow*haze*(.05+.05*farBlur);
          color=mix(color,color*.22+vec3(.018,.034,.052)+glow*vec3(.082,.12,.16),bench);
          gl_FragColor=vec4(max(vec3(0.),color),1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  return { target, quad, last: -999 };
}

export function backdrop(view, t, bench = false) {
  if (view.film?.background(view.r)) return;
  const { world, cam, r } = view;
  const { Z, id } = world.m;
  const fx = (view.backdrop ??= makePass(
    view.config.quality >= 2 && r.extensions.has("EXT_color_buffer_float"),
  ));
  // Cap the long edge even on high-DPI portrait displays. The operator and
  // UI remain at their own resolution, independent of the scenery cadence.
  const limit = [896, 1120, 1366, 1600, 1920][view.config.quality] || 1120;
  const scale = Math.min(
    1,
    limit / Math.max(r.domElement.width, r.domElement.height),
  );
  const w = Math.max(2, Math.round(r.domElement.width * scale));
  const h = Math.max(2, Math.round(r.domElement.height * scale));
  if (
    fx.lastMap !== world ||
    fx.target.width !== w ||
    fx.target.height !== h ||
    Math.abs(t - fx.last) > (view.lite ? 0.19 : 0.085)
  ) {
    fx.last = t;
    fx.lastMap = world;
    fx.target.setSize(w, h);
    const [x, y, z, atX, atY, fov] = shots[id] || shots[4];
    const motion = matchMedia("(prefers-reduced-motion: reduce)").matches
      ? 0
      : t;
    const pan = Math.sin(motion * 0.142);
    cam.fov = fov;
    cam.position.set(
      x + 0.96 * pan,
      y + Math.sin(motion * 0.27) * 0.14,
      z * Z - 0.8 * Math.sin(motion * 0.12),
    );
    cam.lookAt(atX - 1.15 * pan, atY, -0.26 * Z);
    cam.updateProjectionMatrix();
    world.update(cam, t, false);
    const dst = r.getRenderTarget();
    view.daylight?.draw();
    r.setRenderTarget(fx.target);
    r.clear();
    r.render(world.s, cam);
    r.setRenderTarget(dst);
  }
  const u = fx.quad.material.uniforms;
  u.pixel.value.set(1 / w, 1 / h);
  u.clip.value.set(cam.near, cam.far);
  u.bench.value = +bench;
  u.night.value = +(id === 7);
  r.clear();
  fx.quad.render(r);
}
