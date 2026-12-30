import * as T from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

// Keep the map behind the operator in a small, independent focus pass. The
// weapon and avatar are drawn at the user's selected resolution afterwards.
export function backdrop(view, t, bench = false) {
  const { world, cam, r } = view;
  const { X, Z, id } = world.m;
  let fx = view.backdrop;
  if (!fx) {
    const target = new T.WebGLRenderTarget(1, 1, {
      colorSpace: T.SRGBColorSpace,
    });
    const quad = new FullScreenQuad(
      new T.ShaderMaterial({
        toneMapped: false,
        depthWrite: false,
        depthTest: false,
        uniforms: {
          image: { value: target.texture },
          pixel: { value: new T.Vector2() },
          bench: { value: 0 },
          night: { value: 0 },
        },
        vertexShader:
          "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}",
        fragmentShader: `varying vec2 v;
   uniform sampler2D image;
   uniform vec2 pixel;
   uniform float bench,night;
   void main(){
    vec2 q=v-vec2(.46,.54);
    vec2 radius=pixel*(1.05+1.1*length(q)+bench*2.3);
    vec3 sky=texture2D(image,v).rgb*2.;
    for(int i=0;i<8;i++){
     float a=float(i)*2.4;
     sky+=texture2D(image,v+vec2(sin(a),cos(a))*radius*sqrt(float(i)+1.)*.62).rgb;
    }
    sky=sky*.1;
    float glow=exp(-dot(q,q)*7.);
    vec3 haze=mix(vec3(1.,.87,.65),vec3(.26,.56,1.),night);
    vec3 color=sky*vec3(.92,1.,1.08)+glow*haze*(.22-.08*night);
    color=mix(color,color*.29+vec3(.026,.047,.063)+glow*vec3(.11,.15,.18),bench);
    gl_FragColor=vec4(color,1.);
    #include <colorspace_fragment>
   }`,
      }),
    );
    fx = view.backdrop = { target, quad, last: -999 };
  }
  const w = Math.min(854, Math.ceil(innerWidth * 0.58)),
    h = Math.round(w / cam.aspect);
  if (
    fx.lastMap !== world ||
    fx.target.width !== w ||
    fx.target.height !== h ||
    Math.abs(t - fx.last) > (view.lite ? 0.19 : 0.075)
  ) {
    fx.last = t;
    fx.lastMap = world;
    fx.target.setSize(w, h);
    cam.fov = 57;
    cam.position.set(
      1.8 * Math.sin(t * 0.125),
      2.45 + Math.sin(t * 0.26) * 0.17,
      Z * 0.86 - 1.7 * Math.cos(t * 0.121),
    );
    cam.lookAt(-0.7, 2.6, -0.26 * Z);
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
  u.bench.value = +bench;
  u.night.value = +(id === 7);
  r.clear();
  fx.quad.render(r);
}
