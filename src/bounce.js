import * as T from "three";
import { Reflector } from "three/addons/objects/Reflector.js";

// Top-down light field in world metres. Rasterise only the nearby texels for
// each collider. The four channels store contact, indirect light, indoor mask
// and stain, and use a single filtered sampler on the walls and terrain.
export function groundLight(m, lite) {
  const w = lite ? 384 : 768,
    h = w,
    scaleX = w / (2 * m.X + 2),
    scaleZ = h / (2 * m.Z + 2);
  const data = new Uint8Array(w * h * 4);
  for (let i = 0; i < data.length; i += 4) data[i] = 255;
  function stamp(x, z, rx, rz, margin, fn) {
    const u0 = Math.max(0, Math.floor((x - rx - margin) * scaleX + w * 0.5)),
      u1 = Math.min(w, Math.ceil((x + rx + margin) * scaleX + w * 0.5)),
      v0 = Math.max(0, Math.floor((z - rz - margin) * scaleZ + h * 0.5)),
      v1 = Math.min(h, Math.ceil((z + rz + margin) * scaleZ + h * 0.5));
    for (let j = v0; j < v1; j++) {
      let dy = (j + 0.5 - h * 0.5) / scaleZ - z;
      for (let i = u0; i < u1; i++) {
        const dx = (i + 0.5 - w * 0.5) / scaleX - x;
        fn(4 * (i + w * j), dx, dy);
      }
    }
  }
  function lamp(x, z, r, gain) {
    stamp(x, z, 0, 0, r, (i, a, b) => {
      const value = Math.max(0, 1 - (a * a + b * b) / (r * r));
      data[i + 1] = Math.min(255, data[i + 1] + gain * value * value);
    });
  }
  for (const b of m.boxes) {
    const x = b.x,
      z = b.z,
      rx = b.w * 0.5,
      rz = b.d * 0.5;
    if (b.kind === "roof") {
      stamp(x, z, rx, rz, 0, (i, a, c) => {
        const edge = Math.min(rx - Math.abs(a), rz - Math.abs(c));
        data[i + 2] = 255 * Math.max(0, Math.min(1, edge - 0.17));
      });
      lamp(x, z + 1.81, 3.8, 222);
      lamp(x, z - 1.81, 3.8, 222);
      continue;
    }
    if (b.kind === "power") lamp(x - Math.sign(x) * 2.7, z, 4.4, 140);
    if (b.kind === "pump") lamp(x, z, 2.6, 163);
    if (b.base > 1.94 || b.kind === "edge") continue;
    const indoors = ["shelf", "counter", "desk"].includes(b.kind),
      margin = indoors ? 0.84 : 2.2,
      dirt = [
        "wreck",
        "truck",
        "pump",
        "barrierLine",
        "stone",
        "logpile",
      ].includes(b.kind);
    stamp(x, z, rx, rz, margin, (i, a, c) => {
      const dx = Math.max(0, Math.abs(a) - rx),
        dz = Math.max(0, Math.abs(c) - rz);
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d > margin) return;
      const wall = d * (indoors ? 1.55 : 1),
        occ = 1 / (1 + 6 * wall + 4 * wall * wall);
      data[i] = Math.min(data[i], 255 - 209 * occ);
      if (dirt) data[i + 3] = Math.max(data[i + 3], 220 * (1 - d / margin));
    });
  }
  const map = new T.DataTexture(data, w, h, T.RGBAFormat);
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

// Use Three's oblique clipping for reflections only when the high-quality
// framebuffer is active. Reproject between captures so turning stays smooth.
// The low-cost path samples the sky panorama and a hazy horizon instead.
export function wetSurface(mesh, sky, lake, lite, night, clock = { value: 0 }) {
  const mat = mesh.material,
    previous = mat.onBeforeCompile,
    key = mat.customProgramCacheKey(),
    enabled = { value: 0 },
    reflection = { value: sky },
    projection = { value: new T.Matrix4() };
  let mirror,
    last = -Infinity;
  mat.customProgramCacheKey = () => key + "/pools/" + lake + "/" + night;
  mat.onBeforeCompile = (shader, r) => {
    previous.call(mat, shader, r);
    Object.assign(shader.uniforms, {
      pool: reflection,
      reproject: projection,
      live: enabled,
      dusk: clock,
      panorama: { value: sky },
    });
    shader.fragmentShader =
      `
      uniform mat4 reproject;
      uniform float live,dusk;
      uniform sampler2D pool,panorama;
      vec3 surfaceImage(vec2 xz,vec2 ripple){
        vec3 eyeDirection=normalize(vec3(xz.x,0.,xz.y)-cameraPosition);
        vec2 panoramaUV=vec2(atan(eyeDirection.z,eyeDirection.x)*.15915+.54,.501-eyeDirection.y*.34);
        vec3 env=texture2D(panorama,panoramaUV+ripple*.58,1.3).rgb;
        env=mix(vec3(${night ? ".027,.034,.075" : ".146,.181,.17"}),env*${night ? ".087" : ".91"},smoothstep(.03,.35,-eyeDirection.y));
        if(live>.5){
          vec4 uv=reproject*vec4(xz.x,-xz.y,0.,1.);
          vec2 pUV=uv.xy/max(.0001,uv.w)+ripple;
          float edge=max(abs(pUV.x-.5),abs(pUV.y-.5));
          if(edge<.5&&uv.w>0.){
            vec3 planar=texture2D(pool,pUV).rgb;
            env=mix(env,planar,1.-smoothstep(.42,.5,edge));
          }
        }
        return min(env,vec3(2.75));
      }
    ` +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        (lake
          ? `
      vec3 wetSky=surfaceImage(lakePoint,wave*.009);
      float skim=1.-clamp(dot(normalize(vViewPosition),normal),0.,1.);
      outgoingLight=mix(outgoingLight,wetSky,(.24+.48*skim*skim)*(1.-.71*max(hull,planks))*(1.-.68*foam));
    `
          : `
      float wetness=smoothstep(.067,.146,v*.92+g.g*.18+gravel.g*.07+a.r*.014);
      float puddle=wetness*smoothstep(.05,.38,gravel.r+.13)*smoothstep(.18,.72,field.r);
      float wetEdge=1.-clamp(dot(normalize(vViewPosition),normal),0.,1.);
      float film=(.13+.82*puddle)*(${night ? ".86" : ".61"})*(.24+.75*wetEdge*wetEdge);
      vec2 wind=vec2(g.g-.103,gravel.g-.16)*.039;
      // Fine, short-lived rings in the damp patches, fading before the
      // cells get smaller than a pixel.
      vec2 tile=p*1.9;
      float beat=fract(dot(floor(tile),vec2(.1873,.431))+dusk*1.86);
      float ring=length(fract(tile)-.5)-beat*.45;
      float ripple=(1.-smoothstep(.01,.061,abs(ring)))*(1.-beat)*(1.-smoothstep(.035,.105,fwidth(tile.x)));
      vec3 sheen=surfaceImage(vec2(p.x,-p.y),wind+ripple*.018);
      sheen+=.063*ripple;
      outgoingLight=mix(outgoingLight*(1.-.33*wetness),sheen,film);
    `) + "\n#include <opaque_fragment>",
      );
  };
  if (!lite) {
    mesh.onBeforeRender = (r, scene, cam) => {
      const target = r.getRenderTarget();
      if (!target?.depthTexture || !r.extensions.has("EXT_color_buffer_float"))
        return;
      if (lake && Math.abs(cam.position.z) < 7) {
        enabled.value = 0;
        return;
      }
      const now = performance.now(),
        interval = lake ? 84 : 145;
      if (now - last < interval && enabled.value) return;
      if (!mirror) {
        mirror = new Reflector(undefined, {
          textureWidth: 384,
          textureHeight: 224,
          multisample: 0,
          clipBias: 0.001,
        });
        mirror.rotation.x = -Math.PI / 2;
        mirror.position.y = mesh.position.y;
        mirror.updateMatrixWorld(true);
        projection.value = mirror.material.uniforms.textureMatrix.value;
        reflection.value = mirror.getRenderTarget().texture;
      }
      const old = mesh.visible;
      mesh.visible = false;
      try {
        mirror.onBeforeRender(r, scene, cam);
        last = now;
        enabled.value = 1;
      } finally {
        mesh.visible = old;
      }
    };
    mat.addEventListener("dispose", () => {
      mirror?.dispose();
      mirror?.geometry.dispose();
      mirror = null;
    });
  }
}
