import { highlands } from "./highlands.js";
import * as T from "three";
import { Batch, V, G, mesh, PI, tex, grit, basic } from "./models.js";
import { scatter } from "./debris.js";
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
  if (id >= 3) return highlands(layout(id), lite, populateCover);
  seed = 130 + id;
  const m = layout(id),
    { X, Z } = m,
    s = new T.Scene(),
    haze = [0xd4dece, 0xffc99b, 0xffd5a7][id],
    dir = V(37, id === 1 ? 13 : 27, -24),
    sun = new T.DirectionalLight(id === 1 ? 0xffb16e : 0xffdfa9, 2.68);
  s.fog = new T.FogExp2(haze, [0.021, 0.015, 0.014][id]);
  s.add(new T.HemisphereLight(0xc1d9f8, 0xd5ac88, 1.52), sun);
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
        sky: { value: new T.Color([0x4d86a7, 0x434573, 0x3889aa][id]) },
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
    for (let k = 0; k < 230; k++) {
      const x = rand() * n,
        y = rand() * n;
      c.fillStyle = k % 2 ? "#43372221" : "#eee2cb44";
      c.fillRect(x, y, 1 + rand() * 1.7, 6 + rand() * 119);
      if (k % 7 === 0) c.fillRect(x, y, 19 + rand() * 40, 1.4);
    }
    for (let k = 0; k < 28; k++) {
      const x = rand() * n,
        y = rand() * n;
      const stain = c.createRadialGradient(x, y, 0, x, y, 23 + rand() * 52);
      stain.addColorStop(0, "#51362226");
      stain.addColorStop(1, "#95583900");
      c.fillStyle = stain;
      c.fillRect(x - 75, y - 75, 150, 150);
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
    teal = 0x364e73;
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
  // All opaque prop parts join the existing static batches. The canvas bed
  // and cab fill a pre-existing cover footprint, preserving sight lines.
  function hauler(x, z) {
    const cab = x + 2.78,
      rubber = 0x202427,
      body = 0x576054,
      canvas = 0x7c7861;
    d.box(rubber, x, 0.65, z, 7.96, 0.63, 2.75);
    b.box(body, x, 0.97, z, 8, 0.67, 2.95);
    b.box(canvas, x - 1.25, 2.1, z, 5.5, 1.8, 2.94);
    b.box(body, cab, 1.78, z, 2.39, 1.62, 2.93);
    d.box(0x24373b, cab, 2.38, z, 2.44, 0.83, 2.97);
    d.box(body, cab, 2.89, z, 2.52, 0.21, 3);
    d.box(iron, x + 4, 1.03, z, 0.145, 0.94, 2.92);
    d.box(0x111819, x + 4.08, 1.16, z, 0.04, 0.7, 1.48);
    for (let i = 0; i < 9; i++)
      d.box(0x646761, x + 4.11, 1.16, z - 0.66 + i * 0.165, 0.032, 0.66, 0.042);
    d.box(body, x + 4.02, 2.38, z, 0.08, 0.85, 0.073);
    for (let s of [-1, 1]) {
      for (let axle of [-2.99, -1.56, 2.71]) {
        d.cyl(
          rubber,
          x + axle,
          0.62,
          z + 1.335 * s,
          0.617,
          0.44,
          PI / 2,
          0,
          0.617,
          16,
        );
        d.cyl(iron, x + axle, 0.62, z + 1.565 * s, 0.342, 0.071, PI / 2);
        d.cyl(body, x + axle, 0.62, z + 1.61 * s, 0.178, 0.076, PI / 2);
        for (let j = 0; j < 6; j++)
          d.cyl(
            0x909080,
            x + axle + Math.cos((j * PI) / 3) * 0.233,
            0.62 + Math.sin((j * PI) / 3) * 0.233,
            z + 1.607 * s,
            0.035,
            0.03,
            PI / 2,
            0,
            0.035,
            6,
          );
      }
      for (let j = 0; j < 6; j++) {
        d.box(
          0x44483f,
          x - 3.89 + j * 1.04,
          2.08,
          z + 1.488 * s,
          0.081,
          1.86,
          0.043,
        );
        d.box(
          trimMetal,
          x - 3.89 + j * 1.04,
          1.46,
          z + 1.518 * s,
          0.102,
          0.126,
          0.039,
        );
      }
      d.box(body, cab - 0.75, 2.35, z + s * 1.482, 0.099, 0.88, 0.084);
      d.box(body, cab + 0.93, 2.35, z + s * 1.482, 0.121, 0.88, 0.084);
      d.box(blackSteel, cab - 0.29, 1.81, z + s * 1.476, 0.3, 0.07, 0.061);
      d.box(0xedd393, x + 4.085, 1.24, z + 1.14 * s, 0.063, 0.266, 0.353);
      d.box(blackSteel, x - 4.034, 1.53, z + 0.94 * s, 0.046, 2.9, 0.081);
      d.box(0xc94e2e, x - 4.043, 1.07, z + 1.3 * s, 0.07, 0.185, 0.233);
    }
  }
  const trimMetal = 0x87867a,
    blackSteel = 0x2e3739;
  function revetment(x, z, w, l, h) {
    const rows = Math.round(h / 0.26),
      cols = Math.round(w / 0.82),
      height = h / rows;
    b.box(0x5a5e49, x, h * 0.48, z, w - 0.16, h * 0.95, l - 0.17);
    for (let j = 0; j < rows; j++) {
      for (let k = 0; k < cols; k++)
        for (let s of [-1, 1]) {
          const a = x - w / 2 + ((k + 0.5) * w) / cols + (j % 2 ? 0.04 : -0.04);
          d.put(
            new T.SphereGeometry(1, 7, 5).scale(
              (w / cols) * 0.58,
              height * 0.63,
              0.35,
            ),
            [0x626955, 0x62604a, 0x777758][(j + k) % 3],
            a,
            height * (j + 0.51),
            z + s * (l * 0.5 - 0.29),
            0,
            rand() * 0.12,
            rand() * 0.09,
          );
        }
    }
  }
  function facade(o) {
    const { x, z, w, d: l, h, base } = o;
    const wide = w >= l,
      span = wide ? w : l,
      depth = wide ? l : w;
    for (let sign of [-1, 1]) {
      function panel(c, u, v, length, height, thick, off = 0) {
        const k = sign * (depth / 2 + thick * 0.5 + off);
        d.box(
          c,
          x + (wide ? u : k),
          base + v,
          z + (wide ? k : u),
          wide ? length : thick,
          height,
          wide ? thick : length,
        );
      }
      panel(id === 2 ? 0x946643 : 0x716d60, 0, 0.166, span, 0.332, 0.035);
      if (o.kind === "wall" && id === 0) {
        for (let v = 0; v < Math.ceil(span * 5); v++) {
          const u = (rand() - 0.5) * span * 0.96;
          panel(
            0xc4a575,
            u,
            h * 0.44 + (rand() - 0.5) * 0.15,
            0.05 + rand() * 0.15,
            0.012 + rand() * 0.042,
            0.012,
            0.025,
          );
        }
        for (let n = -span / 2 + 0.22; n < span / 2; n += 1.12) {
          panel(0x7d694b, n, h * 0.72, 0.018, h * 0.51, 0.015);
          for (const level of [0.17, 0.58, 0.91])
            panel(0x4f4d42, n, h * level, 0.044, 0.044, 0.018, 0.008);
        }
      }
      if (o.kind === "roof") {
        for (let n = -span / 2 + 1; n < span / 2 - 0.9; n += 2.5) {
          panel(0x3c484e, n, 1.84, 2.17, 1.59, 0.041);
          panel(0x62808b, n, 1.9, 2.04, 1.29, 0.025, 0.042);
          panel(0x9cabb2, n, 1.9, 0.063, 1.45, 0.024, 0.071);
          panel(blackSteel, n, 2.58, 2.23, 0.11, 0.12, 0.044);
        }
      }
      if (o.kind === "sand" && h > 2.7) {
        panel(0x7b5132, 0, h * 0.85, span, 0.091, 0.088);
        panel(0x493f33, 0, 1.05, 1.02, 2.1, 0.101);
        for (let j = 0; j < 5; j++)
          panel(0x706046, 0, 0.32 + j * 0.379, 0.916, 0.341, 0.035, 0.104);
        for (let j of [-1, 1]) {
          panel(blackSteel, j * 1.19, h * 0.68, 1.21, 0.831, 0.081);
          panel(0x637070, j * 1.19, h * 0.68, 1.063, 0.699, 0.027, 0.085);
          panel(blackSteel, j * 1.19, h * 0.68, 0.065, 0.766, 0.023, 0.112);
          panel(0xb28b63, j * 1.19, h * 0.68 + 0.44, 1.357, 0.093, 0.265);
        }
      }
    }
  }
  if (!id) {
    for (const sgn of [-1, 1]) {
      const x = sgn * 6,
        z = -sgn * (Z + 4);
      b.box(0xb79568, x, 3.2, z, 13, 6.4, 5);
      d.box(0x484742, x, 6.45, z, 13.6, 0.21, 5.8);
      d.box(0x344f71, x, 3.6, z, 13.17, 0.38, 5.12);
      for (let j = -5; j < 6; j += 2) {
        d.box(blackSteel, x + j, 4.92, z, 1.42, 1.42, 5.084);
        d.box(0x777a6f, x + j, 4.92, z, 0.071, 1.47, 5.136);
        d.box(0x675842, x + j + 0.88, 3.2, z, 0.095, 6.4, 5.16);
      }
      for (let j = 0; j < 4; j++)
        d.box(iron, x - 4 + j * 2.68, 7, z + 0.2, 0.081, 1.17, 0.091);
      d.box(yellow, x, 7.59, z + 0.2, 8.34, 0.067, 0.068);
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
    if (k === "prop") continue;
    if (id === 2 && k === "cargo") {
      hauler(x, z);
      continue;
    }
    if (id !== 1 && k === "crate" && h <= 1.45) {
      revetment(x, z, w, l, h);
      continue;
    }
    if (k === "wall" || k === "roof" || k === "sand") facade(o);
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
      if (!cargo) {
        for (let j of [-1, 1]) {
          d.box(
            0x5c5345,
            x + w * j * 0.33,
            y + h / 2,
            z,
            0.1,
            h + 0.04,
            l + 0.055,
          );
          for (let m of [-1, 1])
            d.box(
              0x95856c,
              x + w * j * 0.33,
              y + h * 0.34,
              z + m * (l * 0.5 + 0.041),
              0.154,
              0.169,
              0.053,
            );
        }
      }
      if (cargo) {
        for (let j of [-1, 1]) {
          for (let q of [-1, 1]) {
            d.cyl(
              0xa29072,
              x + w * j * 0.33,
              y + h / 2,
              z + q * (l * 0.5 + 0.092),
              0.034,
              h * 0.94,
              0,
              0,
              0.034,
              7,
            );
            d.box(
              iron,
              x + w * j * 0.32,
              y + 0.81,
              z + q * (l * 0.5 + 0.123),
              0.323,
              0.064,
              0.065,
            );
          }
          for (let a = 0; a < 3; a++)
            d.box(
              0xb8a277,
              x + w * 0.5 * j,
              y + 0.48 + a * 0.81,
              z + l * 0.48,
              0.194,
              0.15,
              0.25,
            );
        }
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
  // Layers of uneven ridges and undergrowth live beyond the playable perimeter.
  if (id !== 1) {
    for (let layer = 0; layer < 3; layer++) {
      const ridge = new T.PlaneGeometry(1, 1, 132, 5),
        p = ridge.attributes.position;
      for (let j = 0; j < p.count; j++) {
        const a = (p.getX(j) + 0.5) * PI * 2,
          v = 0.5 + p.getY(j),
          rad = Z + 11 + layer * 15 + v * 15 + 3 * Math.cos(a * 12 + layer);
        const top =
          8 +
          layer * 7 +
          4 * Math.cos(a * 6 + layer) +
          2 * Math.sin(a * 17) +
          3 * rand();
        p.setXYZ(j, rad * Math.cos(a), v * top - 4, rad * Math.sin(a));
      }
      ridge.computeVertexNormals();
      bg.put(
        ridge,
        (id ? [0x936345, 0x886657, 0xcd8958] : [0x3b5545, 0x495853, 0x506163])[
          layer
        ],
        0,
        0,
        0,
      );
    }
    function spray(x, y, z, scale, count) {
      for (let j = 0; j < count; j++) {
        const leaf = new T.PlaneGeometry(1, 1, 2, 5),
          p = leaf.attributes.position,
          L = scale * (0.56 + rand() * 0.75),
          elevation = rand() + 0.2;
        for (let k = 0; k < p.count; k++) {
          let t = p.getY(k) + 0.5,
            u = p.getX(k);
          p.setXYZ(
            k,
            L * u * Math.pow(Math.sin(t * PI), 0.67) * 0.41,
            L * (t * elevation + 0.26 * Math.sin(t * PI) - 0.092 * Math.abs(u)),
            L * t,
          );
        }
        leaf.computeVertexNormals();
        bg.put(
          leaf,
          [0x315030, 0x688234, 0x5b742c, 0x384931, 0x91a64c][j % 5],
          x,
          y,
          z,
          0,
          j * 2.4 + rand(),
          0,
        );
      }
    }
    for (let s of [-1, 1])
      for (let i = 0; i < (id ? 12 : 32); i++) {
        const z = Z * (rand() * 2 - 1),
          x = s * (X + 0.44 + rand() * 0.51);
        spray(x, 0, z, 1 + rand() * 2, 8);
        if (id === 0 && i % 2 === 0) {
          const h = 5 + rand() * 7;
          bg.cyl(0x413e2e, x, h / 2, z, 0.145, h, 0, 0, 0.36, 8);
          for (let j = 0; j < 4; j++) {
            const a = rand() * 2 * PI,
              dx = 1.96 * Math.cos(a),
              dz = 1.96 * Math.sin(a),
              dy = h - 0.8 + rand() * 1.4;
            const p = V(dx, dy - h + 2.7, dz),
              q = new T.Quaternion().setFromUnitVectors(
                V(0, 1, 0),
                p.clone().normalize(),
              );
            bg.put(
              new T.CylinderGeometry(
                0.054,
                0.126,
                p.length(),
                6,
              ).applyQuaternion(q),
              0x514b38,
              x + dx / 2,
              (dy + h - 2.7) / 2,
              z + dz / 2,
            );
            spray(x + dx, dy, z + dz, 2.5, lite ? 6 : 12);
          }
        }
      }
  }
  let helicopter, rotor;
  if (id === 1) {
    const craft = new Batch(d.mat),
      blades = new Batch(d.mat),
      dark = 0x222930;
    helicopter = G();
    s.add(helicopter);
    craft.ball(dark, 0, 0, 0, 2.76, 1.17, 1.03);
    craft.ball(0x415563, 1.32, 0.265, 0, 1.59, 0.906, 0.939);
    craft.cyl(dark, -4, 0.56, 0, 0.16, 4.88, 0, 1.37, 0.66);
    craft.box(dark, -6.14, 1.6, 0, 0.58, 2.3, 0.2, 0, 0, 0.33);
    craft.box(dark, -5.26, 1.14, 0, 1, 0.13, 3.68);
    craft.cyl(dark, 0, 1.26, 0, 0.17, 0.91);
    for (const s of [-1, 1]) {
      craft.cyl(dark, -0.66, 0.95, 0.48 * s, 0.384, 2.52, 0, PI / 2);
      craft.box(dark, 0, -1.1, 0.713 * s, 0.13, 0.891, 0.11);
      craft.cyl(dark, 0, -1.45, s * 0.717, 0.32, 0.18, PI / 2);
      craft.box(0x47525c, -0.55, 0.114, s * 1.013, 1.39, 1.4, 0.063);
      blades.box(dark, 0, 0, 0, 13, 0.063, 0.269, 0, (s * PI) / 4);
    }
    craft.finish(helicopter, false);
    rotor = blades.finish(helicopter, false);
    rotor.position.y = 1.76;
  }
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
  scatter(s, m, rand);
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
    install: populateCover(m, s, sun),
    rt,
    update(cam, t, force = false) {
      if (helicopter) {
        const a = t * 0.143;
        helicopter.position.set(
          Math.sin(a) * 39,
          16 + Math.sin(t * 0.61) * 1.47,
          -Math.cos(a) * 39,
        );
        helicopter.rotation.set(0.126, -a, -0.093, "YXZ");
        rotor.rotation.y = t * 32;
      }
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
        if (o.geometry?.userData.shared) return;
        o.geometry?.dispose();
        o.material?.map?.dispose();
        o.material?.dispose();
      });
      sun.shadow.dispose();
      rt?.dispose();
    },
  };
}
// Batch the static pieces of each model across all approved cover footprints.
function coverGroup(key, slots) {
  const root = G(),
    batch = new Batch(new T.MeshLambertMaterial({ vertexColors: true }));
  for (let { x, z, base: y, w, d, h, side } of slots) {
    if (key === "barrel") {
      batch.cyl(0x925434, x, y + h / 2, z, 0.385, h);
      for (const k of [0.04, 0.31, 0.68, 0.96])
        batch.cyl(0x3f403d, x, y + k * h, z, 0.396, 0.039);
    } else if (key === "vehicle") {
      const part = (c, u, v, a, b, l) =>
        batch.box(
          c,
          x + (side ? 0 : u),
          y + v,
          z + (side ? u : 0),
          side ? l : a,
          b,
          side ? a : l,
        );
      part(0x51584a, 0, 0.62, 4.25, 0.76, 2);
      part(0x354044, -0.43, 1.27, 3.1, 0.57, 1.91);
      part(0x5b5b4c, -0.43, 1.564, 3.13, 0.072, 1.94);
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          batch.cyl(
            0x232525,
            x + a * (side ? 0.92 : 1.39),
            y + 0.4,
            z + b * (side ? 1.39 : 0.92),
            0.4,
            0.29,
            side ? 0 : PI / 2,
            side ? PI / 2 : 0,
          );
    } else {
      batch.box(
        key === "barrier" ? 0x9b9788 : 0x665841,
        x,
        y + h / 2,
        z,
        w,
        h,
        d,
      );
      for (const k of [0.12, 0.87])
        batch.box(
          key === "barrier" ? 0xfca42a : 0x39382e,
          x,
          y + h * k,
          z,
          w + 0.01,
          0.08,
          d + 0.01,
        );
    }
  }
  batch.finish(root);
  return root;
}
function populateCover(m, s, sun) {
  const groups = {};
  for (const b of m.boxes) if (b.key) (groups[b.key] ??= []).push(b);
  const defaults = {};
  for (const [key, slots] of Object.entries(groups)) {
    defaults[key] = coverGroup(key, slots);
    s.add(defaults[key]);
  }
  function install(key, asset) {
    const slots = groups[key];
    if (!slots || !asset || !defaults[key].visible) return;
    const { root, size } = asset;
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (!o.isMesh || !o.visible) return;
      const instances = new T.InstancedMesh(
        o.geometry,
        o.material,
        slots.length,
      );
      instances.castShadow = instances.receiveShadow = true;
      slots.forEach(({ x, z, base, w, d, h, sign }, i) => {
        const turn = size.x > size.z !== w > d;
        const matrix = new T.Matrix4().makeRotationY(
          (turn ? PI / 2 : 0) + (sign < 0 ? PI : 0),
        );
        matrix.scale(
          V((turn ? d : w) / size.x, h / size.y, (turn ? w : d) / size.z),
        );
        matrix.setPosition(x, base, z);
        instances.setMatrixAt(i, matrix.multiply(o.matrixWorld));
      });
      s.add(instances);
    });
    defaults[key].visible = false;
    sun.shadow.needsUpdate = true;
  }
  return install;
}
