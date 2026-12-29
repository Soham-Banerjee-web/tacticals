import * as T from "three";
import { Batch, V, G, mesh, PI, tex, grit, basic } from "./models.js";
import { layout } from "./sim.js";
let seed = 1;
const rand = () =>
  (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
const cloud = `
varying vec3 wp;
uniform vec3 sky,horizon;
uniform vec3 sun;
float hash(vec2 p){return fract(sin(dot(mod(p,1024.),vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
void main(){
vec3 d=normalize(wp-cameraPosition);
float v=max(0.,d.y);vec2 uv=d.xz/(.12+v)*2.;
float f=noise(uv)*.55+noise(uv*2.4)*.29+noise(uv*5.7)*.12+noise(uv*14.)*.06;
float a=max(0.,dot(d,sun));
vec3 c=mix(horizon,sky,pow(v,.5));
c=mix(c,vec3(1.,.94,.84),smoothstep(.42,.77,f)*smoothstep(0.,.28,v));
c+=vec3(1.,.65,.31)*(.54*pow(a,9.)+1.1*pow(a,105.)+6.*pow(a,1400.));
gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}`;
const vert =
  "varying vec3 wp; void main(){vec4 p=modelMatrix*vec4(position,1.);wp=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}";
export function scenery(id, renderer, lite = false) {
  seed = 130 + id;
  const m = layout(id),
    { X, Z } = m,
    s = new T.Scene(),
    haze = [0xffdeb1, 0xd9cee1, 0xffd494][id],
    dir = V(33, 32, -26),
    sun = new T.DirectionalLight(0xffe1b1, 2.32);
  s.fog = new T.FogExp2(haze, [0.021, 0.015, 0.014][id]);
  s.add(new T.HemisphereLight(0xc5e7ff, 0xdbc199, 1.62), sun);
  sun.position.copy(dir);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(lite ? 768 : 1536);
  let a = Z + 9;
  Object.assign(sun.shadow.camera, {
    left: -a,
    right: a,
    top: a,
    bottom: -a,
    near: 0.1,
    far: 126,
  });
  sun.shadow.normalBias = 0.024;
  sun.shadow.bias = -0.00022;
  sun.shadow.autoUpdate = false;
  sun.shadow.needsUpdate = true;
  const dome = mesh(
    s,
    new T.SphereGeometry(180, 32, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader: vert,
      fragmentShader: cloud,
      uniforms: {
        sun: { value: dir.clone().normalize() },
        sky: { value: new T.Color([0x30789e, 0x414b86, 0x3889aa][id]) },
        horizon: { value: new T.Color(haze) },
      },
    }),
  );
  dome.renderOrder = 7;
  let map = tex(512, (c, n) => {
    c.fillStyle = "#dad7ce";
    c.fillRect(0, 0, n, n);
    for (let i = 0; i < 4800; i++) {
      c.fillStyle = rand() < 0.5 ? "#00000009" : "#ffffff18";
      c.fillRect(rand() * n, rand() * n, rand() * 9, rand() * 55);
    }
    grit(c, n);
    c.fillStyle = "#241e1360";
    c.fillRect(0, 0, n, 2);
    c.fillRect(0, 0, 2, n);
    for (let x of [10, 502])
      for (let y of [10, 502]) {
        c.fillStyle = "#14131590";
        c.beginPath();
        c.arc(x, y, 2, 0, 7);
        c.fill();
      }
  });
  if (lite) map.anisotropy = 1;
  let b = new Batch(new T.MeshLambertMaterial({ map, vertexColors: true }));
  b.tile = 2.2;
  let d = new Batch(
      new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
    ),
    bg = new Batch(d.mat);
  const iron = 0x454c4c,
    ivory = 0xe3dcc5,
    yellow = 0xffb52c,
    teal = 0x1c6261;
  function label(txt, x, y, z, r, w, color = "#f6f4da", back = "#183640") {
    let t = tex(256, (c, n) => {
      c.fillStyle = back;
      c.fillRect(0, 0, n, n);
      c.fillStyle = color;
      c.font = "bold 168px sans-serif";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(txt, 128, 140, 226);
    });
    mesh(
      s,
      new T.PlaneGeometry(w, w * 0.71),
      new T.MeshLambertMaterial({ map: t }),
      x,
      y,
      z,
    ).rotation.y = r;
  }
  function palm(x, z, h) {
    bg.cyl(0x695b44, x, h * 0.5, z, 0.105, h, 0, 0, 0.22, 8);
    for (let i = 0; i < 16; i++) {
      let r = i * 2.4,
        l = 2.2 + rand() * 2,
        k = 0.9 + rand() * 1.5;
      let g = new T.PlaneGeometry(1, 1, 2, 10),
        p = g.attributes.position;
      for (let j = 0; j < p.count; j++) {
        let t = p.getY(j) + 0.5,
          u = p.getX(j);
        p.setXYZ(
          j,
          u * Math.sin(t * PI) * 0.96,
          Math.sin(t * 2.96) * k - t * 1.65 + Math.abs(u) * -0.31,
          l * t,
        );
      }
      g.computeVertexNormals();
      bg.put(g, [0x455d30, 0x6c7938, 0x294a34][i % 3], x, h, z, 0, r, 0);
    }
  }
  function tower(x, z, h) {
    for (let i of [-1, 1])
      for (let j of [-1, 1]) {
        d.box(iron, x + i * 1.35, h / 2, z + j * 1.35, 0.135, h, 0.135);
        for (let k = 1; k < h; k += 2.5)
          d.box(iron, x, k, z + j * 1.35, 0.082, 3.72, 0.082, 0, 0, i * 0.825);
      }
    d.box(iron, x, h, z, 4.5, 0.25, 4.5);
    d.box(0xbb7146, x, h + 1.25, z, 3.8, 2.5, 3.8);
    d.box(0x273c43, x, h + 1.8, z, 3.87, 0.86, 3.87);
    d.box(iron, x, h + 2.68, z, 4.7, 0.23, 4.7);
    d.cyl(iron, x, h + 4.4, z, 0.052, 4);
  }
  if (id !== 2) b.box(id ? 0xbcb9ac : 0xc5ae88, 0, -0.35, 0, 2 * X, 0.7, 2 * Z);
  else {
    for (let i of [-1, 1]) {
      b.box(0xe6c596, i * (X / 2 + 2), -0.5, 0, X - 4, 1, Z * 2);
      b.box(0xb49e80, i * 4.16, -0.56, 0, 0.32, 1.12, Z * 2);
    }
    b.box(0x48665d, 0, -0.81, 0, 8, 1, Z * 2);
    for (let z of [-29, 0, 29]) {
      b.box(0xaa9480, 0, -0.11, z, 8, 0.22, 5.2);
      for (let j of [-1, 1])
        d.box(yellow, 0, 0.01, z + j * 2.48, 8, 0.02, 0.09);
    }
  }
  for (let o of m.boxes) {
    let { x, z, w, d: l, h, base: y, kind: k } = o,
      front = w >= l,
      c =
        k === "cargo"
          ? x > 0
            ? 0x297575
            : 0xb34e2b
          : k === "wall"
            ? 0xd5af75
            : k === "crate"
              ? 0x887858
              : k === "sand"
                ? 0xe3b480
                : k === "vent"
                  ? 0x6b797e
                  : k === "edge" && !id
                    ? 0x97a197
                    : 0xbbbcb6;
    b.box(c, x, y + h / 2, z, w, h, l);
    if (k === "edge" || k === "wall" || k === "sand" || k === "roof") {
      d.box(
        id === 1 ? yellow : id === 2 ? 0xac5231 : teal,
        x,
        y + h * 0.44,
        z,
        w + 0.035,
        0.225,
        l + 0.035,
      );
      d.box(iron, x, y + h, z, w + 0.1, 0.086, l + 0.1);
      for (
        let j = -(front ? w : l) / 2 + 0.06;
        j <= (front ? w : l) / 2;
        j += 2.25
      )
        d.box(
          id ? 0x898479 : 0x826f55,
          x + (front ? j : 0),
          y + h / 2,
          z + (front ? 0 : j),
          front ? 0.108 : w + 0.09,
          h,
          front ? l + 0.09 : 0.108,
        );
      if (k === "sand") {
        d.box(0xc38c5c, x, y + h + 0.23, z, w, 0.4, l);
        for (let a of [-1, 1])
          for (let t of [-1, 1])
            d.box(
              0x493d32,
              x + t * 1.19,
              y + h * 0.68,
              z + a * (l * 0.5 + 0.012),
              1.04,
              0.73,
              0.04,
            );
      }
      if (k === "wall" && w > 3)
        for (let a of [-1, 1])
          label(
            x > 0 ? "02" : "07",
            x,
            y + h * 0.74,
            z + a * (l * 0.5 + 0.07),
            a < 0 ? PI : 0,
            1.6,
          );
    } else if (k === "crate" || k === "cargo") {
      let cargo = k === "cargo",
        c2 = cargo ? 0x373d3b : 0x544c39;
      for (let j of [-1, 1]) {
        d.box(
          c2,
          x,
          y + h / 2 + j * (h / 2 - 0.066),
          z,
          w + 0.1,
          0.105,
          l + 0.1,
        );
        for (let i of [-1, 1])
          d.box(
            c2,
            x + i * (w / 2 - 0.082),
            y + h / 2,
            z + j * (l / 2 - 0.04),
            0.134,
            h,
            0.16,
          );
        if (!cargo) {
          d.box(
            c2,
            x,
            y + h / 2,
            z + j * (l / 2 + 0.01),
            w * 1.1,
            0.107,
            0.06,
            0,
            0,
            Math.atan(h / w),
          );
          d.box(
            0xd9bf85,
            x + w * 0.25,
            y + h * 0.74,
            z + j * (l / 2 + 0.04),
            w * 0.22,
            0.22,
            0.04,
          );
        }
      }
      if (cargo) {
        for (let t = -l / 2 + 0.22; t < l / 2; t += 0.305)
          d.box(c, x, y + h / 2, z + t, w + 0.11, h - 0.18, 0.105);
        for (let t = -w / 2 + 0.22; t < w / 2; t += 0.305)
          d.box(c, x + t, y + h / 2, z, 0.11, h - 0.18, l + 0.11);
        for (let j of [-1, 1])
          label(
            "FT • 8",
            x,
            y + h * 0.67,
            z + j * (l * 0.5 + 0.08),
            j === 1 ? 0 : PI,
            1.49,
          );
      }
    } else if (k === "vent") {
      for (let j = 0; j < 10; j++)
        d.box(iron, x, y + 0.31 + j * 0.132, z, w + 0.08, 0.046, l + 0.08);
      d.cyl(iron, x, y + h + 0.03, z, 1, 0.1);
      for (let i = 0; i < 7; i++)
        d.box(0xa3adad, x, y + h + 0.1, z, 1.9, 0.04, 0.04, 0, i * 0.45);
    } else if (k === "step") d.box(yellow, x, h + 0.005, z, w, 0.013, 0.052);
  }
  for (let i = 0; i < (lite ? 40 : 70); i++) {
    let r = i * 2.4,
      R = Z + 23 + rand() * 62,
      x = Math.cos(r) * R,
      z = Math.sin(r) * R;
    if (id === 1) {
      let h = rand() * 42 + 5,
        w = 4 + rand() * 10;
      bg.box(0x465562, x, h / 2 - 25, z, w, h + 25, w);
      for (let j = 0; j < h; j += 1.6)
        bg.box(
          rand() < 0.15 ? 0xf7cb82 : 0x8090a0,
          x,
          j,
          z,
          w + 0.1,
          0.7,
          w + 0.1,
        );
    } else {
      let h = 7 + rand() * 22;
      bg.cyl(
        id ? 0xb4794e : 0x5d7362,
        x,
        h / 2 - 4,
        z,
        rand() * 8,
        h,
        0,
        0,
        14 + rand() * 12,
        7,
      );
      if (i < 30)
        palm(
          Math.cos(r) * (X * 1.48 + rand() * 5),
          Math.sin(r) * (Z * 1.48 + rand() * 5),
          6 + rand() * 6,
        );
    }
  }
  if (id !== 1) {
    tower(X - 3, -Z - 5, 7);
    tower(-X - 3, Z - 5, 6);
    for (let i = 0; i < 4; i++) {
      let x = i % 2 ? X + 1 : -X - 1,
        z = i < 2 ? -Z * 0.65 : Z * 0.65;
      d.cyl(iron, x, 6, z, 0.105, 12);
      d.box(iron, x, 11.9, z, 2.65, 1.44, 0.27);
      for (let j of [-1, 1])
        for (let k of [-1, 0, 1])
          d.box(0xfff8cf, x + k * 0.8, 11.9 + j * 0.34, z, 0.72, 0.54, 0.31);
    }
    for (let j of [-1, 1])
      for (let i = 0; i < 3; i++) {
        let curve = new T.CatmullRomCurve3([
          V(X * j, 9 + i, -Z),
          V(X * j, 7 + i, 0),
          V(X * j, 9 + i, Z),
        ]);
        d.put(new T.TubeGeometry(curve, 16, 0.023, 4), iron, 0, 0, 0);
      }
  } else {
    for (let i of [-1, 1]) {
      let x = i * 25,
        z = -14 * i;
      d.box(yellow, x, 7, z, 1.2, 25, 1.2);
      d.box(yellow, x - i * 6, 19, z, 29, 0.82, 1);
      d.box(iron, x - i * 18, 15, z, 0.05, 8, 0.05);
      d.box(iron, x + i * 6, 18, z, 4, 2, 2);
    }
  }
  if (!id)
    for (let i = 0; i < 26; i++)
      for (let j of [-1, 1])
        d.box(0xe4c368, j * 9, 0.007, i * 1.48 - 18, 0.1, 0.015, 0.81);
  b.finish(s);
  d.finish(s);
  let backdrop = bg.finish(s, false);
  backdrop.renderOrder = 5;
  backdrop.receiveShadow = false;
  const dust = new T.BufferGeometry(),
    arr = [];
  for (let i = 0; i < 950; i++)
    arr.push((rand() - 0.5) * X * 2, rand() * 15, (rand() - 0.5) * Z * 2);
  dust.setAttribute("position", new T.Float32BufferAttribute(arr, 3));
  const cloudlets = new T.Points(
    dust,
    new T.PointsMaterial({
      color: 0xffe594,
      size: 0.039,
      transparent: true,
      opacity: 0.57,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  s.add(cloudlets);
  let water,
    mirror,
    rt,
    M,
    frame = 0;
  if (id === 2) {
    rt = new T.WebGLRenderTarget(384, 216);
    mirror = new T.PerspectiveCamera();
    M = new T.Matrix4();
    water = mesh(
      s,
      new T.PlaneGeometry(8, 82),
      new T.ShaderMaterial({
        uniforms: {
          img: { value: rt.texture },
          u: { value: 0 },
          proj: { value: M },
        },
        vertexShader: vert,
        fragmentShader: `varying vec3 wp; uniform sampler2D img;uniform float u;uniform mat4 proj;
 void main(){vec4 p=proj*vec4(wp,1.);vec2 uv=.5+.5*p.xy/p.w;
 float w=sin(wp.z*23.+u*3.+sin(wp.x*6.-u))*sin(wp.x*4.+wp.z*3.-u);
 uv.y+=.008*w+.004*sin(wp.z*71.+u);float f=pow(1.-abs(normalize(cameraPosition-wp).y),3.);
 vec3 col=mix(vec3(.018,.19,.21),texture2D(img,uv).rgb,.38+f*.58)+vec3(.03*w+.32*pow(abs(w),20.));
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`,
      }),
      0,
      -0.075,
      0,
    );
    water.rotation.x = -PI / 2;
  }
  const clip = new T.Plane(V(0, 1, 0), 0.075);
  return {
    s,
    m,
    water,
    rt,
    update(cam, t, force = false) {
      cloudlets.position.set(Math.sin(t * 0.5), Math.sin(t * 0.3), (t % 6) - 3);
      if (!water) return;
      water.material.uniforms.u.value = t;
      if (!force && frame++ % 3) return;
      mirror.copy(cam);
      mirror.position.y = -0.15 - cam.position.y;
      let v = cam.getWorldDirection(V());
      v.y *= -1;
      mirror.up.set(0, 1, 0);
      mirror.lookAt(v.add(mirror.position));
      mirror.updateMatrixWorld();
      M.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse);
      water.visible = false;
      renderer.setRenderTarget(rt);
      renderer.clear();
      renderer.clippingPlanes = [clip];
      renderer.render(s, mirror);
      renderer.clippingPlanes = [];
      renderer.setRenderTarget(null);
      water.visible = true;
    },
    dispose() {
      s.traverse((o) => {
        o.geometry?.dispose();
        o.material?.map?.dispose();
        o.material?.dispose();
      });
      sun.shadow.dispose();
      rt?.dispose();
    },
  };
}
