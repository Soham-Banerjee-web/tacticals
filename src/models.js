import { celestial } from "./finish.js";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z),
  G = () => new T.Group(),
  PI = Math.PI;
export function mesh(parent, geo, mat, x = 0, y = 0, z = 0) {
  let b = new T.Mesh(geo, mat);
  b.position.set(x, y, z);
  parent.add(b);
  return b;
}
export const basic = (color) => new T.MeshBasicMaterial({ color });
export function tex(n, paint) {
  let c = document.createElement("canvas");
  c.width = c.height = n;
  paint(c.getContext("2d"), n);
  let t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
export function grit(ctx, n) {
  for (let i = 0; i < n * n * 0.24; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? "#ffffff16" : "#0000001a";
    ctx.fillRect(
      Math.random() * n,
      Math.random() * n,
      1 + Math.random() * 2,
      1,
    );
  }
}
export class Batch {
  constructor(mat) {
    this.mat = mat;
    this.a = [];
  }
  put(g, c, x, y, z, rx = 0, ry = 0, rz = 0, tile = 0) {
    if (g.index) g = g.toNonIndexed();
    g.rotateX(rx);
    g.rotateY(ry);
    g.rotateZ(rz);
    g.translate(x, y, z);
    const a = g.attributes,
      col = new T.Color(c),
      f = new Float32Array(a.position.count * 3);
    for (let i = 0; i < a.position.count; i++) {
      col.toArray(f, i * 3);
      if (tile) {
        let p = a.position,
          n = a.normal,
          u = Math.abs(n.getX(i)) > 0.6 ? p.getZ(i) : p.getX(i),
          v = Math.abs(n.getY(i)) > 0.6 ? p.getZ(i) : p.getY(i);
        a.uv.setXY(i, u / tile, v / tile);
      }
    }
    g.setAttribute("color", new T.BufferAttribute(f, 3));
    this.a.push(g);
  }
  box(c, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0, round = 0) {
    this.put(
      round
        ? new RoundedBoxGeometry(w, h, d, 1, round)
        : new T.BoxGeometry(w, h, d),
      c,
      x,
      y,
      z,
      rx,
      ry,
      rz,
      this.tile,
    );
  }
  cyl(c, x, y, z, r, h, rx = 0, rz = 0, r2 = r, n = 12) {
    this.put(new T.CylinderGeometry(r, r2, h, n), c, x, y, z, rx, 0, rz);
  }
  ball(c, x, y, z, w, h, d) {
    this.put(new T.SphereGeometry(1, 10, 7).scale(w, h, d), c, x, y, z);
  }
  finish(group, cast = true) {
    if (!this.a.length) return;
    let g = mergeGeometries(this.a);
    this.a = [];
    let b = mesh(group, g, this.mat);
    b.castShadow = cast;
    b.receiveShadow = true;
    return b;
  }
}
const steel = tex(256, (c, n) => {
  c.fillStyle = "#ededeb";
  c.fillRect(0, 0, n, n);
  for (let j = 0; j < 1024; j++) {
    c.fillStyle = j % 2 ? "#2324211c" : "#ffffff32";
    c.fillRect((j * 67) % 256, (j * 79.39) % 256, 17 + (j % 97), 0.58);
  }
  grit(c, n);
});
const metal = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.39,
  map: steel,
  roughnessMap: steel,
  metalness: 0.68,
});
const soft = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.83,
});
const paint = [];
export function coating(i) {
  if (paint[i]) return paint[i];
  let map = tex(256, (c, n) => {
    c.fillStyle = ["#41474a", "#a5acb0", "#bc6328", "#ffc14a", "#23134b"][i];
    c.fillRect(0, 0, n, n);
    if (i === 1)
      for (let j = 0; j < 200; j++) {
        c.fillStyle = ["#30393d", "#606668", "#d2d4c9"][j % 3];
        c.fillRect(
          (Math.random() * 32) << 3,
          (Math.random() * 32) << 3,
          32,
          16,
        );
      }
    if (i === 2)
      for (let j = 0; j < 18; j++) {
        c.fillStyle = j % 3 ? "#241e18" : "#f9b14a";
        c.beginPath();
        c.moveTo(j * 18 - 30, 0);
        c.lineTo(j * 18 + 28, 180);
        c.lineTo(j * 18 + 6, 85);
        c.lineTo(j * 18 + 33, 256);
        c.lineTo(j * 18 - 4, 130);
        c.fill();
      }
    if (i === 4) {
      for (let j = 0; j < 40; j++) {
        let x = Math.random() * 256,
          y = Math.random() * 256,
          l = c.createRadialGradient(x, y, 0, x, y, 41);
        l.addColorStop(0, j % 2 ? "#9821db" : "#235baa");
        l.addColorStop(1, "#15033300");
        c.fillStyle = l;
        c.fillRect(0, 0, n, n);
      }
      c.fillStyle = "white";
      for (let j = 0; j < 570; j++)
        c.fillRect(
          Math.random() * 256,
          Math.random() * 256,
          Math.random() * 2,
          1,
        );
    }
    grit(c, n);
  });
  const surface = new T.MeshStandardMaterial({
    map,
    vertexColors: true,
    roughness: i === 3 ? 0.22 : i === 0 ? 0.57 : 0.48,
    metalness: i === 3 ? 0.81 : 0.38,
    emissiveMap: i === 4 ? map : null,
    emissive: i === 4 ? 0x9944cc : 0,
  });
  return (paint[i] = i === 4 ? celestial(surface) : surface);
}
export function buildWeaponModel(k, hands = false) {
  let g = G(),
    p = new Batch(coating(k.skin)),
    a = new Batch(metal),
    black = 0x22272a,
    edge = 0x454b4d,
    dark = 0x101416,
    silver = 0x818384,
    orange = 0xff9e19;
  let i = k.w,
    L = [0.39, 0.25, 0.54, 0.53][i],
    H = i === 3 ? 0.118 : 0.088;
  const tube = (c, z, r, l, y = 0.014) =>
    a.cyl(c, 0, y, z, r, l, PI / 2, 0, r, 20);
  p.box(0xffffff, 0, 0, 0, 0.084, H, 0.312, 0, 0, 0, 0.012);
  p.box(0xffffff, 0, -0.049, -0.032, 0.077, 0.054, 0.184, 0, 0, 0, 0.007);
  a.box(black, 0, 0.053, 0, 0.061, 0.022, 0.31);
  for (let s of [-1, 1]) {
    a.box(dark, s * 0.043, 0.013, -0.025, 0.004, 0.028, 0.14);
    a.box(silver, s * 0.045, 0.012, -0.044, 0.004, 0.018, 0.089);
    a.cyl(edge, s * 0.048, -0.025, 0.044, 0.015, 0.011, 0, PI / 2);
    for (let j = 0; j < 4; j++)
      a.cyl(
        silver,
        s * 0.043,
        -0.018,
        j * 0.083 - 0.12,
        0.005,
        0.005,
        0,
        PI / 2,
      );
    a.box(orange, s * 0.045, -0.016, 0.094, 0.005, 0.006, 0.024);
  }
  if (i === 3) {
    // Wide solid stock, linked rounds and feed cover give the heavy class
    // its own silhouette. Local -Z is the muzzle end of the weapon.
    let outline = new T.Shape();
    outline.moveTo(0.15, 0.048);
    outline.bezierCurveTo(0.237, 0.037, 0.247, -0.028, 0.369, 0.019);
    outline.lineTo(0.448, 0.041);
    outline.lineTo(0.444, -0.12);
    outline.lineTo(0.34, -0.116);
    outline.bezierCurveTo(0.307, -0.046, 0.249, -0.038, 0.15, -0.047);
    outline.closePath();
    let extrude = new T.ExtrudeGeometry(outline, {
      depth: 0.071,
      bevelSize: 0.004,
      bevelThickness: 0.004,
      bevelSegments: 2,
    });
    a.put(extrude, 0x292c2d, -0.0355, 0, 0, 0, -PI / 2);
    a.box(black, 0, -0.039, 0.449, 0.087, 0.171, 0.019, -0.02, 0, 0, 0.003);
    p.box(0xeeeeee, 0, 0.044, -0.025, 0.108, 0.046, 0.35, 0, 0, 0, 0.009);
    a.box(black, 0, -0.03, -0.043, 0.113, 0.073, 0.225, 0, 0, 0, 0.01);
    for (let s of [-1, 1]) {
      a.box(
        black,
        s * 0.059,
        0.008,
        -0.09,
        0.024,
        0.126,
        0.108,
        0,
        0,
        0,
        0.004,
      );
      for (let r = 0; r < 8; r++) {
        let y = 0.068 - r * 0.015,
          x = s * (0.078 + 0.003 * Math.sin(r * 0.7));
        a.cyl(0xe1b453, x, y, -0.076, 0.0067, 0.061, PI / 2);
        a.cyl(0xbe6734, x, y, -0.121, 0.0067, 0.029, PI / 2, 0, 0.0013);
        a.cyl(0x454a4a, x, y, -0.083, 0.0075, 0.014, PI / 2);
        a.cyl(0xd7a844, x, y, -0.041, 0.0076, 0.005, PI / 2);
      }
      for (let j = 0; j < 3; j++)
        a.cyl(
          edge,
          s * 0.041,
          -0.007,
          0.25 + j * 0.078,
          0.005,
          0.009,
          0,
          PI / 2,
        );
      a.box(
        edge,
        s * 0.036,
        -0.049,
        -0.353,
        0.012,
        0.017,
        0.302,
        0,
        0,
        0,
        0.004,
      );
      a.box(black, s * 0.036, -0.024, -0.511, 0.015, 0.06, 0.029);
    }
    a.box(black, 0, 0.057, -0.5, 0.031, 0.088, 0.029);
    tube(edge, -0.51, 0.033, 0.05);
    a.box(edge, 0, 0.044, -0.26, 0.09, 0.029, 0.178, 0, 0, 0, 0.009);
    tube(black, -0.59, 0.014, 0.195);
  } else {
    tube(edge, 0.23, 0.029, 0.18);
    p.box(0xdddddd, 0, -0.01, 0.334, 0.078, 0.088, 0.181, 0, 0, 0, 0.016);
    p.box(0xffffff, 0, -0.059, 0.402, 0.078, 0.155, 0.053, -0.09, 0, 0, 0.01);
    a.box(black, 0, -0.059, 0.431, 0.08, 0.165, 0.018, -0.09);
    a.box(black, 0, -0.076, 0.327, 0.045, 0.032, 0.157, 0.36);
  }
  a.box(black, 0, -0.135, 0.095, 0.056, 0.168, 0.075, -0.28, 0, 0, 0.014);
  for (let j = 0; j < 6; j++)
    a.box(
      edge,
      0,
      -0.11 - j * 0.016,
      0.087 + j * 0.004,
      0.058,
      0.004,
      0.071,
      -0.28,
    );
  a.box(black, 0, -0.107, 0.007, 0.027, 0.009, 0.107);
  a.box(black, 0, -0.085, 0.024, 0.012, 0.042, 0.012, 0.27);
  let m = [0.157, 0.201, 0.1, 0.194][i] * (k.mods[2] ? 1.37 : 1),
    w = i === 3 ? 0.152 : 0.062,
    d = [0.089, 0.048, 0.109, 0.104][i];
  p.box(
    0xcccccc,
    0,
    -0.06 - m / 2,
    -0.086,
    w,
    m,
    d,
    i === 3 ? 0 : 0.15,
    0,
    0,
    0.009,
  );
  if (i === 3) {
    a.box(black, 0, -0.077, -0.086, 0.17, 0.035, 0.122, 0, 0, 0, 0.007);
    a.box(
      edge,
      0,
      -0.061 - m * 0.5,
      -0.086,
      0.155,
      m * 0.7,
      0.081,
      0,
      0,
      0,
      0.004,
    );
  } else
    for (let j = -1; j <= 1; j++)
      a.box(
        edge,
        0,
        -0.06 - m / 2,
        -0.086 + j * d * 0.26,
        w + 0.003,
        m * 0.84,
        0.009,
        i === 3 ? 0 : 0.15,
      );
  a.box(
    black,
    0,
    -0.054 - m,
    -0.086 - (i === 3 ? 0 : 0.072 * m),
    w + 0.008,
    0.017,
    d + 0.009,
  );
  p.box(
    0xffffff,
    0,
    0.009,
    -0.156 - L * 0.4,
    0.074,
    0.088,
    L * (i === 3 ? 0.61 : 0.8),
    0,
    0,
    0,
    0.016,
  );
  for (let j = 0; j < L * (i === 3 ? 19 : 24); j++) {
    let z = -0.176 - j * 0.032;
    a.box(dark, 0, 0.014, z, 0.076, 0.023, 0.019, 0, 0, 0, 0.004);
    a.box(black, 0, -0.023, z, 0.078, 0.012, 0.024);
  }
  for (let j = 0; j < (0.3 + L * 0.8) / 0.016; j++)
    a.box(edge, 0, 0.064, 0.142 - j * 0.016, 0.055, 0.009, 0.01);
  tube(black, -0.15 - L * 0.86, 0.019, L * 0.38);
  tube(edge, -0.16 - L, 0.027, 0.044);
  tube(black, -0.202 - L, k.mods[0] ? 0.033 : 0.023, k.mods[0] ? 0.09 : 0.06);
  if (k.mods[0])
    for (let j = 0; j < 4; j++)
      a.box(edge, 0, 0.014, -0.18 - L - j * 0.016, 0.068, 0.026, 0.007);
  if (k.mods[1]) {
    a.box(black, 0, -0.05, -0.26, 0.066, 0.032, 0.09);
    a.cyl(edge, 0, -0.119, -0.26, 0.027, 0.13, 0.11);
    for (let j = 0; j < 7; j++)
      a.cyl(black, 0, -0.082 - j * 0.014, -0.26, 0.029, 0.007, 0.11);
  }
  if (k.mods[3]) {
    a.box(orange, 0, 0.041, 0.15, 0.113, 0.012, 0.025);
    a.box(edge, 0.071, 0.028, 0.134, 0.049, 0.017, 0.02);
  }
  if (k.optic >= 2) {
    a.box(black, 0, 0.082, 0.014, 0.055, 0.031, 0.241);
    tube(black, 0.01, 0.044, 0.356, 0.141);
    for (let s of [-1, 1]) {
      tube(edge, s * 0.096, 0.051, 0.022, 0.141);
      tube(black, s * 0.166, 0.061, 0.089, 0.141);
      tube(edge, s * 0.203, 0.063, 0.009, 0.141);
    }
    a.cyl(edge, 0, 0.19, 0.004, 0.024, 0.043);
    a.cyl(black, 0.045, 0.143, 0, 0.023, 0.045, 0, PI / 2);
    tube(0x254656, 0.211, 0.052, 0.005, 0.141);
  } else if (k.optic === 1) {
    a.box(black, 0, 0.084, 0.005, 0.116, 0.033, 0.126, 0, 0, 0, 0.009);
    for (let s of [-1, 1]) {
      a.box(edge, s * 0.05, 0.139, -0.02, 0.012, 0.087, 0.053);
      a.cyl(black, s * 0.055, 0.093, 0.024, 0.012, 0.018, 0, PI / 2);
    }
    a.box(edge, 0, 0.184, -0.02, 0.112, 0.014, 0.053, 0, 0, 0, 0.006);
    a.box(orange, 0.028, 0.09, 0.07, 0.009, 0.004, 0.003);
  } else if (k.optic === 0) {
    for (let s of [-1, 1])
      a.box(black, s * 0.018, 0.089, 0.107, 0.009, 0.046, 0.024);
    a.box(black, 0, 0.089, -L * 0.8 - 0.145, 0.008, 0.044, 0.012);
    a.box(orange, 0, 0.111, -L * 0.8 - 0.146, 0.006, 0.005, 0.012);
  }
  // Side plates, rivets, hinged top cover and the charging handle.
  const heavy = i === 3;
  for (let s of [-1, 1]) {
    const x = s * (heavy ? 0.057 : 0.044);
    a.box(edge, x, 0.041, 0.063, 0.005, 0.014, 0.147);
    a.box(dark, x, -0.033, 0.053, 0.006, 0.005, 0.148);
    for (const z of [0.123, 0.019, -0.134]) {
      a.cyl(black, x + s * 0.001, 0.037, z, 0.009, 0.008, 0, PI / 2, 0.008, 8);
      a.cyl(silver, x + s * 0.005, 0.037, z, 0.003, 0.002, 0, PI / 2, 0.003, 6);
    }
    for (let z = 0.01; z > -0.14; z -= 0.017)
      a.box(black, x, 0.009, z, 0.005, 0.008, 0.004);
    a.box(black, x, -0.052, 0.133, 0.013, 0.045, 0.032, 0.2);
    a.cyl(edge, x, -0.046, 0.133, 0.009, 0.019, 0, PI / 2);
    for (let j = 0; j < 8; j++) {
      const z = 0.435 - j * 0.002;
      a.box(
        j % 2 ? edge : black,
        s * 0.022,
        -0.116 + j * 0.017,
        z,
        0.038,
        0.005,
        0.007,
      );
    }
  }
  a.box(black, -0.066, 0.036, 0.107, 0.055, 0.018, 0.023, 0, -0.21);
  a.cyl(edge, -0.092, 0.036, 0.115, 0.012, 0.048, PI / 2, 0, 0.011, 10);
  for (let j = 0; j < 5; j++)
    a.cyl(dark, -0.092, 0.036, 0.096 + 0.009 * j, 0.0125, 0.003, PI / 2);
  if (heavy) {
    const z = -0.084;
    for (const s of [-1, 1]) {
      a.box(
        black,
        s * 0.078,
        -0.06 - m / 2,
        z,
        0.011,
        m * 0.96,
        0.111,
        0,
        0,
        0,
        0.004,
      );
      for (const j of [-1, 1])
        a.box(
          edge,
          s * 0.084,
          -0.06 - m / 2,
          z + 0.046 * j,
          0.006,
          m * 0.84,
          0.006,
        );
      a.box(0x343839, s * 0.085, -0.067 - m * 0.39, z, 0.005, 0.035, 0.063);
      for (let j = -1; j <= 1; j++)
        a.box(
          0x636565,
          s * 0.088,
          -0.067 - m * 0.39 + j * 0.006,
          z,
          0.002,
          0.002,
          0.04,
        );
      a.cyl(dark, s * 0.032, -0.05, -0.359, 0.009, 0.288, PI / 2);
      a.box(
        edge,
        s * 0.032,
        -0.048,
        -0.219,
        0.03,
        0.026,
        0.042,
        0,
        0,
        0,
        0.006,
      );
      a.cyl(edge, s * 0.04, 0.006, -0.495, 0.02, 0.027, 0, PI / 2);
      for (let j = 0; j < 8; j++) {
        a.cyl(
          0x663423,
          s * 0.077,
          0.061 - j * 0.015,
          -0.044,
          0.004,
          0.016,
          PI / 2,
          0,
          0.005,
          8,
        );
        a.box(black, s * 0.072, 0.061 - j * 0.015, -0.085, 0.014, 0.005, 0.013);
      }
    }
    a.cyl(black, 0, 0.071, -0.171, 0.014, 0.118, 0, PI / 2);
    for (const z of [-0.176, -0.321])
      a.box(black, 0, 0.075, z, 0.024, 0.043, 0.022, 0, 0, 0, 0.005);
    a.cyl(carbon, 0, 0.09, -0.249, 0.013, 0.162, PI / 2);
    for (let i = 0; i < 12; i++)
      a.cyl(edge, 0, 0.09, -0.188 - 0.011 * i, 0.014, 0.004, PI / 2);
    for (let j = 0; j < 3; j++) tube(edge, -0.547 - j * 0.01, 0.022, 0.004);
  } else {
    // Split cheek rest with a rubber butt pad and vented lower strut.
    a.box(black, 0, 0.038, 0.314, 0.079, 0.021, 0.168, 0.056, 0, 0, 0.007);
    for (const s of [-1, 1]) {
      a.box(dark, 0.041 * s, -0.014, 0.331, 0.005, 0.034, 0.113);
      for (let j = 0; j < 4; j++)
        a.box(
          edge,
          0.044 * s,
          -0.014,
          0.292 + 0.022 * j,
          0.003,
          0.027,
          0.006,
          0.28,
        );
      a.cyl(black, 0.033 * s, -0.097, 0.394, 0.015, 0.026, 0, PI / 2);
    }
    if (i === 2) {
      for (const s of [-1, 1]) {
        a.cyl(
          edge,
          0.057 * s,
          -0.141,
          -0.486,
          0.011,
          0.246,
          0.12,
          s * 0.31,
          0.014,
          10,
        );
        a.cyl(
          black,
          0.104 * s,
          -0.309,
          -0.505,
          0.008,
          0.147,
          0.12,
          s * 0.31,
          0.009,
          10,
        );
        a.cyl(black, 0.13 * s, -0.381, -0.513, 0.018, 0.028, 0.12, s * 0.31);
      }
    }
  }
  // Longitudinal vent rails with deep inset slots and satin edges.
  const span = L * (heavy ? 0.61 : 0.8),
    center = -0.156 - L * 0.4;
  for (const sign of [-1, 1]) {
    for (const y of [-0.019, 0.041])
      a.box(edge, sign * 0.037, y, center, 0.007, 0.006, span * 0.985);
    for (let j = 0; j < Math.floor(span / 0.031); j++) {
      const z = center + span * 0.5 - 0.022 - 0.031 * j;
      a.box(black, sign * 0.039, 0.014, z, 0.006, 0.034, 0.024, 0, 0, 0, 0.003);
      a.box(0x090e11, sign * 0.043, 0.016, z, 0.002, 0.019, 0.017);
      a.box(0x797d7a, sign * 0.044, 0.004, z, 0.002, 0.002, 0.016);
    }
  }
  const muzzle = -0.202 - L;
  tube(dark, muzzle - (k.mods[0] ? 0.046 : 0.031), 0.018, 0.003);
  tube(0x070809, muzzle - (k.mods[0] ? 0.049 : 0.034), 0.012, 0.004);
  if (k.optic >= 2) {
    for (let s of [-1, 1])
      for (let j = 0; j < 6; j++)
        tube(
          j % 2 ? edge : black,
          s * (0.128 + j * 0.009),
          0.062,
          0.005,
          0.141,
        );
    for (let j = 0; j < 4; j++)
      a.cyl(j % 2 ? edge : black, 0, 0.2 + j * 0.004, 0.004, 0.025, 0.003);
  }
  if (k.optic === 1) {
    for (let s of [-1, 1]) {
      a.box(
        black,
        0.053 * s,
        0.177,
        -0.02,
        0.013,
        0.029,
        0.061,
        0,
        0,
        0.58 * s,
      );
      a.cyl(silver, 0.063 * s, 0.093, 0.024, 0.005, 0.004, 0, PI / 2);
    }
  }
  if (hands) {
    addArms(g, V(0, -0.144, 0.098), -0.247, k.operator);
  }
  p.finish(g);
  a.finish(g);
  return g;
}
// The upper three quarters of the fabric atlas carry camouflage. A neutral
// strip provides woven webbing and another provides untextured hard surfaces.
const textile = tex(512, (c, n) => {
  let seed = 829;
  const rnd = () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  c.fillStyle = "#545647";
  c.fillRect(0, 0, n, n);
  for (let j = 0; j < 820; j++) {
    const x = rnd() * n,
      y = rnd() * 390,
      r = 3 + rnd() * 23;
    c.fillStyle = ["#24282A", "#92856B", "#40433a", "#76776a", "#32352e"][
      j % 5
    ];
    c.globalAlpha = 0.3 + 0.55 * rnd();
    for (let k = 0; k < 7; k++) {
      c.beginPath();
      c.ellipse(
        x + (rnd() - 0.5) * r * 2,
        y + (rnd() - 0.5) * r,
        r * rnd(),
        r * 0.47,
        rnd() * 2,
        0,
        2 * PI,
      );
      c.fill();
    }
  }
  c.globalAlpha = 1;
  c.fillStyle = "#f5f3ee";
  c.fillRect(0, 384, n, 128);
  for (let k = 0; k < n; k += 3) {
    c.fillStyle = "#1217162b";
    c.fillRect(0, k, n, 1);
    c.fillStyle = "#fff7da22";
    c.fillRect(k, 0, 1, n);
  }
  grit(c, n);
  c.fillStyle = "white";
  c.fillRect(0, 484, n, 28);
});
textile.flipY = false;
const fabric = new T.MeshLambertMaterial({ map: textile, vertexColors: true });
const camo = 0xfefefe,
  blackout = 0x171b1d,
  carbon = 0x24282a,
  web = 0x545647,
  trim = 0x92856b,
  amber = 0xe99536;
export class KitBatch extends Batch {
  constructor() {
    super(fabric);
  }
  put(geo, color, ...pose) {
    super.put(geo, color, ...pose);
    const uv = this.a.at(-1).attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i),
        v = uv.getY(i);
      if (color === camo) uv.setXY(i, 0.03 + 0.94 * u, 0.04 + 0.65 * v);
      else if (color === web || color === trim || color === carbon)
        uv.setXY(i, u, 0.77 + 0.16 * v);
      else uv.setXY(i, 0.5, 0.976);
    }
  }
}
export function glovedHand(b, x, y, z, s) {
  b.ball(carbon, x, y, z, 0.055, 0.055, 0.078);
  for (let j = 0; j < 4; j++) {
    const dz = z - 0.045 + j * 0.029;
    b.cyl(
      blackout,
      x + s * 0.028,
      y + 0.007,
      dz,
      0.014,
      0.073,
      0,
      s * 1.38,
      0.012,
      7,
    );
    b.ball(0x43443e, x - s * 0.025, y + 0.015, dz, 0.018, 0.022, 0.015);
  }
  b.box(blackout, x - s * 0.042, y, z, 0.021, 0.063, 0.093, 0, 0.02, 0, 0.008);
  b.box(web, x - s * 0.052, y, z, 0.008, 0.046, 0.062);
  b.cyl(
    carbon,
    x,
    y + 0.038,
    z + 0.013,
    0.019,
    0.082,
    0.54,
    s * 0.85,
    0.015,
    8,
  );
}
const twill = tex(256, (ctx, n) => {
  ctx.fillStyle = "#8080ff";
  ctx.fillRect(0, 0, n, n);
  for (let i = 0; i < n; i += 4)
    for (let j = 0; j < n; j += 4) {
      const even = (i + j) % 8 === 0;
      ctx.fillStyle = even ? "#9766f8" : "#668ff8";
      ctx.fillRect(i, j, even ? 4 : 2, even ? 2 : 4);
    }
});
twill.colorSpace = T.NoColorSpace;
twill.repeat.set(5, 8);
const sleeveMaterials = [0xfff5de, 0xa0abb8, 0x788599].map(
  (color) =>
    new T.MeshStandardMaterial({
      color,
      map: textile,
      normalMap: twill,
      normalScale: new T.Vector2(0.34, 0.34),
      roughness: 0.9,
      vertexColors: true,
    }),
);
// A hand has a palm, four three-link fingers, two thumb links and a wrist.
// Positions here are in the local weapon frame, with muzzle down -Z.
function articulatedGlove(b, x, y, z, side, upright, trigger, rake) {
  const support = side < 0;
  const root = new T.Bone();
  root.name = "Palm";
  const bones = [root],
    locations = [V()],
    owners = [];
  function bone(name, p, parent = 0) {
    const joint = new T.Bone();
    joint.name = name;
    joint.position.subVectors(p, locations[parent]);
    bones[parent].add(joint);
    bones.push(joint);
    locations.push(p);
    return bones.length - 1;
  }
  function own(index) {
    while (owners.length < b.a.length) owners.push(index);
  }
  const dir = V(0, 1, 0);
  function link(a, c, r, col) {
    const q = new T.Quaternion().setFromUnitVectors(
      dir,
      c.clone().sub(a).normalize(),
    );
    const center = a.clone().lerp(c, 0.5);
    b.put(
      new T.CapsuleGeometry(r, a.distanceTo(c), 3, 9).applyQuaternion(q),
      col,
      center.x,
      center.y,
      center.z,
    );
  }
  const wrist = V(x, y - 0.018, z + 0.046);
  const rail = support && !upright;
  const rear = V(x, y - 0.01, z + 0.022),
    front = V(x, y - 0.008, z - 0.023);
  b.ball(carbon, x, y - 0.009, z, 0.025, 0.046, 0.067);
  link(rear, front, 0.032, carbon);
  b.box(
    blackout,
    x + 0.026 * side,
    y - 0.008,
    z,
    0.012,
    0.063,
    0.079,
    0,
    0,
    0,
    0.006,
  );
  for (let i = 0; i < 3; i++)
    b.box(
      i === 0 ? web : carbon,
      x + 0.033 * side,
      y - 0.008,
      z - 0.022 + i * 0.021,
      0.005,
      0.049,
      0.017,
      0,
      0,
      0,
      0.002,
    );
  own(0);

  const paths = [];
  for (let j = 0; j < 4; j++) {
    const small = j === 3 ? 0.84 : 1;
    const h = y + 0.025 - j * 0.02;
    const d = z - 0.032 + 0.021 * j;
    const points = rail
      ? [
          V(x + 0.002, y - 0.024, d),
          V(-0.03, y - 0.044, d),
          V(0.004, y - 0.044, d),
          V(0.024 * small, y - 0.025, d),
        ]
      : [
          V(x, h, z - 0.021),
          V(side * 0.031, h, z - 0.042),
          V(side * 0.007, h, z - 0.047),
          V(-side * 0.014 * small, h, z - 0.026),
        ];
    if (!support) {
      const along = (y - h) * rake;
      for (const v of points) v.z += along;
      if (j === 0) {
        const aim = trigger || V(0, h, z - 0.043);
        points[1].set(0.022, aim.y + 0.002, aim.z - 0.008);
        points[2].set(0.009, aim.y + 0.001, aim.z - 0.01);
        points[3].set(-0.005, aim.y, aim.z - 0.004);
      }
    }
    paths.push(points);
    bone("Finger" + (j + 1), points[0]);
  }
  const thumbRoot = V(x, y + 0.012, z + 0.024);
  const thumbMid = rail
    ? V(x + 0.008, y + 0.028, z - 0.019)
    : V(0.005 * side, y + 0.012, z + 0.036);
  const thumbEnd = rail
    ? V(x + 0.018, y + 0.027, z - 0.049)
    : V(-0.019 * side, y + 0.012, z + 0.008);
  const thumb = bone("Thumb", thumbRoot);
  const sleeve = bone("Wrist", wrist);
  for (let j = 0; j < 4; j++) {
    const a = paths[j];
    let parent = j + 1;
    for (let i = 0; i < 3; i++) {
      if (i > 0)
        parent = bone(
          "Finger" + (j + 1) + (i === 1 ? "Middle" : "Tip"),
          a[i],
          parent,
        );
      const r = (j === 3 ? 0.009 : 0.0105) - 0.0007 * i;
      link(a[i], a[i + 1], r, i === 1 ? carbon : blackout);
      if (!i)
        b.ball(
          0x494c49,
          a[0].x + side * 0.006,
          a[0].y,
          a[0].z,
          r * 1.19,
          r * 1.04,
          r * 1.2,
        );
      own(parent);
    }
  }
  link(thumbRoot, thumbMid, 0.014, carbon);
  own(thumb);
  link(thumbMid, thumbEnd, 0.012, blackout);
  own(bone("ThumbTip", thumbMid, thumb));
  b.hand = { bones, owners, sleeve, rail };
}
const forearm = 0.314,
  upperArm = 0.333;
export function addArms(g, grip, reach, operator = 0) {
  for (const side of [-1, 1]) {
    const b = new KitBatch();
    const support = side < 0,
      afg = g.grips?.afg || false;
    const x = support ? (afg ? -0.038 : -0.044) : 0.034;
    const y = support
      ? (g.grips?.nodes.LeftHandGrip.position.y ?? -0.052)
      : grip.y;
    const z = support ? reach : grip.z;
    articulatedGlove(
      b,
      x,
      y,
      z,
      side,
      afg,
      g.grips?.nodes.TriggerPoint.position,
      g.grips?.rake || 0.18,
    );
    const { bones, owners, sleeve, rail } = b.hand;
    const joint = bones[sleeve];
    const elbow = new T.Bone();
    elbow.name = "Elbow";
    elbow.position.copy(joint.position);
    elbow.position.z += forearm;
    const elbowIndex = bones.push(elbow) - 1;
    const seam = new T.Bone();
    seam.name = "ShoulderSeam";
    seam.position.set(0, 0, upperArm);
    elbow.add(seam);
    bones.push(seam);
    const clothIndex = owners.length;
    fieldSleeve(b, joint.position, side);
    const counts = b.a.map((part) => part.attributes.position.count);
    const merged = b.finish(g, false);
    merged.removeFromParent();
    const geo = merged.geometry;
    const hand = new T.SkinnedMesh(
      geo,
      sleeveMaterials[operator] || sleeveMaterials[0],
    );
    const p = geo.attributes.position;
    const indices = new Uint16Array(p.count * 4),
      weights = new Float32Array(p.count * 4);
    let start = 0;
    counts.forEach((n, i) => {
      for (let j = start; j < start + n; j++) {
        const k = j * 4;
        indices[k] = owners[i] ?? sleeve;
        weights[k] = 1;
        if (i === clothIndex) {
          const d = p.getZ(j) - elbow.position.z;
          const blend = T.MathUtils.smoothstep(d, -0.045, 0.052);
          weights[k] = 1 - blend;
          weights[k + 1] = blend;
          indices[k + 1] = elbowIndex;
        }
      }
      start += n;
    });
    geo.setAttribute("skinIndex", new T.Uint16BufferAttribute(indices, 4));
    geo.setAttribute("skinWeight", new T.Float32BufferAttribute(weights, 4));
    hand.sleeve = {
      joint,
      side,
      rail,
      elbow,
      seam,
      forearm,
      upperArm,
      axis: V(0, 0, 1),
    };
    hand.add(bones[0], joint, elbow);
    hand.bind(new T.Skeleton(bones));
    hand.frustumCulled = false;
    hand.name = support ? "SupportArm" : "TriggerArm";
    g.add(hand);
  }
}

// A single, continuous tube crosses the bend of the elbow. The upper
// opening sits behind the view camera at the virtual shoulder.
function fieldSleeve(b, start, side) {
  const sections = [
    [0.033, 0.046],
    [0.061, 0.048],
    [0.077, 0.053],
    [0.082, 0.06],
    [0.094, 0.057],
    [0.112, 0.062],
    [0.13, 0.063],
    [0.142, 0.065],
    [0.157, 0.06],
    [0.162, 0.065],
    [0.175, 0.063],
    [0.187, 0.068],
    [0.205, 0.07],
    [0.229, 0.067],
    [0.248, 0.074],
    [0.257, 0.072],
    [0.275, 0.074],
    [0.282, 0.068],
    [0.294, 0.076],
    [0.31, 0.078],
    [0.327, 0.078],
    [0.34, 0.075],
    [0.354, 0.072],
    [0.36, 0.074],
    [0.382, 0.075],
    [0.413, 0.08],
    [0.459, 0.087],
    [0.497, 0.086],
    [0.515, 0.092],
    [0.54, 0.087],
    [0.61, 0.089],
    [forearm + upperArm, 0.093],
  ];
  const N = 20,
    vertices = [],
    uv = [],
    indices = [];
  for (let j = 0; j < sections.length; j++) {
    const [z, r] = sections[j];
    for (let i = 0; i <= N; i++) {
      const a = (i * 2 * Math.PI) / N;
      const ridge =
        Math.sin(3 * a + z * 32) * 0.0026 + 0.0018 * Math.cos(a * 5 - z * 14);
      const curl = Math.sin(2 * a + z * 11) * 0.0055;
      vertices.push(
        (r + ridge) * Math.cos(a),
        (0.94 * r + ridge) * Math.sin(a),
        z + curl,
      );
      uv.push(i / N, z / (upperArm + forearm));
      if (i < N && j) {
        const k = j * (N + 1) + i;
        indices.push(k - N - 1, k - N, k, k - N, k + 1, k);
      }
    }
  }
  const cloth = new T.BufferGeometry();
  cloth.setIndex(indices);
  cloth.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  cloth.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  cloth.computeVertexNormals();
  b.put(cloth, camo, start.x, start.y, start.z);
  function band(z, r, h, c, r2 = r) {
    b.cyl(c, start.x, start.y, start.z + z, r, h, PI / 2, 0, r2, 20);
  }
  function patch(c, x, y, z, w, h, d, round = 0.001) {
    b.box(c, start.x + x, start.y + y, start.z + z, w, h, d, 0, 0, 0, round);
  }
  // Rounded palm heel and overlapping gauntlet avoid a hole as the hand opens.
  b.ball(carbon, start.x, start.y, start.z, 0.04, 0.04, 0.041);
  band(0.023, 0.046, 0.061, blackout, 0.039);
  band(0.018, 0.046, 0.003, carbon);
  band(0.054, 0.052, 0.034, web, 0.05);
  band(0.038, 0.051, 0.003, carbon);
  band(0.07, 0.053, 0.004, carbon);
  band(0.078, 0.056, 0.005, trim);
  band(0.139, 0.067, 0.023, carbon);
  band(0.146, 0.068, 0.003, web);
  band(0.22, 0.071, 0.026, carbon);
  patch(carbon, 0, 0.058, 0.181, 0.08, 0.019, 0.115, 0.008);
  patch(blackout, 0, 0.067, 0.181, 0.062, 0.007, 0.094, 0.003);
  for (let i = 0; i < 6; i++)
    patch(web, 0, 0.071, 0.149 + i * 0.012, 0.048, 0.002, 0.004);
  if (side < 0) {
    patch(blackout, 0, 0.047, 0.057, 0.057, 0.022, 0.046, 0.005);
    patch(0x536069, 0, 0.059, 0.057, 0.044, 0.004, 0.036);
    patch(0x132129, 0, 0.062, 0.057, 0.039, 0.003, 0.031);
    patch(amber, -0.011, 0.064, 0.047, 0.011, 0.001, 0.003, 0);
    for (let i = 0; i < 4; i++)
      patch(
        0xa6d0c2,
        -0.013 + i * 0.008,
        0.064,
        0.058,
        0.005,
        0.001,
        0.008 + i * 0.002,
        0,
      );
  }
}
let template;
export function buildOperatorModel() {
  if (!template) {
    const groups = [];
    for (let j = 0; j < 10; j++) {
      const b = new KitBatch(),
        s = j % 2 ? 1 : -1,
        part = G();
      if (!j) {
        // Balaclava, wraparound goggles and helmet with a folded optical bridge.
        b.ball(blackout, 0, -0.018, 0, 0.137, 0.164, 0.149);
        b.ball(carbon, 0, -0.067, -0.088, 0.106, 0.094, 0.085);
        for (let i = 0; i < 4; i++)
          b.box(
            0x101519,
            0,
            -0.053 - i * 0.017,
            -0.17 + i * 0.003,
            0.1 - i * 0.012,
            0.007,
            0.008,
          );
        b.ball(web, 0, 0.105, 0.012, 0.171, 0.131, 0.181);
        b.ball(camo, 0, 0.128, 0.018, 0.167, 0.116, 0.174);
        b.box(
          blackout,
          0,
          0.099,
          -0.114,
          0.29,
          0.032,
          0.154,
          0.025,
          0,
          0,
          0.012,
        );
        b.box(carbon, 0, 0.174, -0.152, 0.091, 0.115, 0.065, -0.34);
        b.box(0x555858, 0, 0.212, -0.193, 0.163, 0.03, 0.041);
        for (const a of [-1, 1]) {
          b.box(
            blackout,
            0.069 * a,
            0.033,
            -0.147,
            0.15,
            0.102,
            0.078,
            0,
            -a * 0.24,
            0,
            0.026,
          );
          b.box(
            0xb85d1a,
            0.066 * a,
            0.033,
            -0.171,
            0.126,
            0.076,
            0.045,
            0,
            -a * 0.24,
            0,
            0.018,
          );
          b.box(
            amber,
            0.066 * a,
            0.046,
            -0.19,
            0.119,
            0.034,
            0.017,
            0,
            -a * 0.24,
            0,
            0.007,
          );
          b.box(
            0xffdc95,
            0.058 * a,
            0.057,
            -0.201,
            0.065,
            0.006,
            0.007,
            0,
            -a * 0.24,
          );
          b.cyl(
            carbon,
            0.061 * a,
            0.224,
            -0.162,
            0.036,
            0.134,
            1.91,
            0,
            0.03,
            10,
          );
          b.cyl(blackout, 0.061 * a, 0.244, -0.227, 0.034, 0.024, 1.91);
          b.cyl(0x657d82, 0.061 * a, 0.248, -0.239, 0.023, 0.005, 1.91);
          b.box(blackout, 0.166 * a, 0.108, 0, 0.023, 0.064, 0.21);
          for (let k = -1; k <= 1; k++)
            b.box(trim, 0.18 * a, 0.117, 0.051 * k, 0.008, 0.015, 0.023);
          b.box(
            web,
            0.162 * a,
            0.009,
            0.021,
            0.062,
            0.143,
            0.114,
            0,
            0,
            0,
            0.022,
          );
          b.cyl(carbon, 0.192 * a, 0.01, 0.021, 0.052, 0.019, 0, PI / 2);
          b.cyl(blackout, 0.199 * a, 0.01, 0.021, 0.033, 0.022, 0, PI / 2);
          b.box(
            carbon,
            a * 0.123,
            -0.062,
            -0.067,
            0.018,
            0.125,
            0.024,
            0.6,
            0,
            -a * 0.34,
          );
        }
        b.cyl(blackout, -0.151, -0.041, -0.093, 0.007, 0.205, 1.34);
        b.box(carbon, -0.104, -0.067, -0.191, 0.101, 0.026, 0.022);
        b.ball(blackout, -0.052, -0.067, -0.191, 0.03, 0.022, 0.019);
      } else if (j === 1) {
        b.cyl(camo, 0, 0.038, 0, 0.252, 0.56, 0, 0, 0.19, 9);
        b.cyl(carbon, 0, 0.302, 0, 0.147, 0.141, 0, 0, 0.202, 9);
        b.box(carbon, 0, -0.229, 0, 0.419, 0.181, 0.314, 0, 0, 0, 0.045);
        b.box(web, 0, 0.058, 0, 0.462, 0.493, 0.388, 0, 0, 0, 0.075);
        b.box(carbon, 0, 0.094, -0.161, 0.387, 0.373, 0.138, 0, 0, 0, 0.055);
        b.box(blackout, 0, -0.207, 0, 0.481, 0.078, 0.365);
        b.box(trim, 0, -0.206, -0.19, 0.086, 0.057, 0.022);
        b.box(carbon, 0, 0.085, 0.222, 0.374, 0.468, 0.147, 0, 0, 0, 0.036);
        b.box(web, 0, 0.033, 0.288, 0.323, 0.234, 0.082, 0, 0, 0, 0.024);
        for (let r = 0; r < 5; r++) {
          b.box(web, 0, 0.205 - r * 0.046, -0.232, 0.36, 0.017, 0.013);
          b.box(blackout, 0, 0.111 - r * 0.043, 0.332, 0.31, 0.014, 0.009);
        }
        for (let a of [-1, 1]) {
          b.box(
            blackout,
            a * 0.17,
            0.247,
            -0.135,
            0.073,
            0.231,
            0.06,
            0.65,
            0,
            a * 0.22,
          );
          b.box(
            trim,
            a * 0.17,
            0.202,
            -0.204,
            0.068,
            0.036,
            0.028,
            0,
            0,
            a * 0.21,
          );
          b.box(carbon, a * 0.228, -0.143, -0.085, 0.112, 0.175, 0.139);
          b.box(web, a * 0.228, -0.099, -0.09, 0.116, 0.05, 0.151);
          b.box(blackout, a * 0.11, 0.097, 0.327, 0.027, 0.378, 0.018);
        }
        for (let i = -1; i <= 1; i++) {
          b.box(
            web,
            i * 0.122,
            -0.049,
            -0.246,
            0.114,
            0.219,
            0.094,
            0,
            0,
            0,
            0.016,
          );
          b.box(trim, i * 0.122, 0.016, -0.292, 0.108, 0.052, 0.019);
          b.box(carbon, i * 0.122, -0.046, -0.297, 0.033, 0.149, 0.016);
          b.box(blackout, i * 0.122, -0.078, -0.311, 0.055, 0.041, 0.023);
        }
        b.box(blackout, -0.185, 0.134, 0.228, 0.08, 0.251, 0.124);
        b.cyl(blackout, -0.18, 0.358, 0.226, 0.007, 0.24, 0.08);
      } else if (j < 4) {
        b.cyl(camo, 0, -0.119, 0, 0.097, 0.299, 0, 0, 0.076, 10);
        b.ball(camo, 0, 0.006, 0, 0.106, 0.121, 0.132);
        b.box(
          web,
          s * 0.045,
          0.006,
          0,
          0.135,
          0.181,
          0.222,
          0,
          0,
          -s * 0.17,
          0.048,
        );
        b.box(
          carbon,
          s * 0.111,
          0.006,
          -0.006,
          0.02,
          0.111,
          0.148,
          0,
          0,
          -s * 0.17,
        );
        b.box(trim, s * 0.12, 0.021, 0, 0.014, 0.022, 0.091);
        b.cyl(carbon, 0, -0.148, 0, 0.093, 0.044);
        b.ball(blackout, 0, -0.25, 0, 0.085, 0.078, 0.093);
      } else if (j < 6) {
        b.cyl(camo, 0, -0.178, 0, 0.12, 0.414, 0, 0, 0.093, 10);
        b.box(
          web,
          s * 0.085,
          -0.165,
          0.006,
          0.088,
          0.18,
          0.173,
          0,
          0,
          0,
          0.017,
        );
        b.box(trim, s * 0.127, -0.124, 0, 0.016, 0.032, 0.18);
        b.cyl(blackout, 0, -0.308, 0, 0.104, 0.032);
      } else if (j < 8) {
        const reach = s < 0 ? 0.58 : 0.318,
          inward = s < 0 ? 0.367 : -0.158;
        const hand = V(inward, 0.116, -reach),
          length = hand.length();
        const q = new T.Quaternion().setFromUnitVectors(
          V(0, 1, 0),
          hand.clone().normalize(),
        );
        for (const [f, r, l, c] of [
          [0.43, 0.069, 0.86, camo],
          [0.73, 0.074, 0.061, carbon],
          [0.81, 0.071, 0.06, web],
        ]) {
          const v = hand.clone().multiplyScalar(f);
          b.put(
            new T.CylinderGeometry(r * 0.93, r, l * length, 9).applyQuaternion(
              q,
            ),
            c,
            v.x,
            v.y,
            v.z,
          );
        }
        b.ball(blackout, hand.x, hand.y, hand.z, 0.065, 0.067, 0.079);
      } else {
        b.cyl(camo, 0, -0.164, 0, 0.096, 0.31, 0, 0, 0.074, 10);
        b.ball(blackout, 0, -0.016, -0.039, 0.101, 0.119, 0.094);
        b.box(web, 0, -0.025, -0.108, 0.153, 0.162, 0.072, 0, 0, 0, 0.031);
        for (let k = 0; k < 3; k++)
          b.box(carbon, 0, 0.013 - k * 0.036, -0.146, 0.094, 0.012, 0.011);
        b.cyl(blackout, 0, -0.235, 0, 0.095, 0.152, 0, 0, 0.085, 9);
        b.box(carbon, 0, -0.325, -0.045, 0.177, 0.136, 0.29, 0, 0, 0, 0.031);
        b.box(blackout, 0, -0.396, -0.044, 0.179, 0.044, 0.298);
        for (let k = 0; k < 4; k++)
          b.box(
            web,
            0,
            -0.21 - k * 0.024,
            -0.09 - k * 0.012,
            0.098,
            0.009,
            0.034,
          );
      }
      const geo = b.finish(part, false).geometry;
      geo.userData.shared = true;
      groups.push(geo);
    }
    template = groups;
  }
  const g = G(),
    parts = [],
    joints = [];
  for (let j = 0; j < template.length; j++) {
    const s = j % 2 ? 1 : -1,
      part = G();
    mesh(part, template[j], fabric).receiveShadow = true;
    if (j < 6) {
      part.position.set(
        ...(j === 0
          ? [0, 1.565, 0]
          : j === 1
            ? [0, 1.105, 0]
            : j < 4
              ? [s * 0.277, 1.307, 0]
              : [s * 0.128, 0.812, 0]),
      );
      parts.push(part);
      g.add(part);
    } else {
      part.position.set(0, j < 8 ? -0.25 : -0.395, 0);
      parts[j - 4].add(part);
    }
    joints.push(part);
  }
  return { g, parts, joints };
}
export { buildOperatorModel as soldier, buildWeaponModel as weapon };
// Swept-wing strike pair, scaled for the game arenas.
export function strikeJet(drone) {
  const g = G(),
    b = new Batch(soft);
  const body = drone ? 0x303c43 : 0x505967;
  const span = drone ? 3.4 : 3.1;
  b.cyl(body, 0, 0, 0.14, 0.41, 4.05, PI / 2, 0, 0.31, 16);
  b.cyl(0x383c47, 0, 0.01, -2.73, 0.319, 1.74, PI / 2, 0, 0.01);
  b.ball(0x132932, 0, 0.26, -1.08, 0.295, 0.302, 0.84);
  for (const sign of [-1, 1]) {
    const wing = new T.Shape();
    wing.moveTo(0, 1.4);
    wing.lineTo(sign * span, drone ? 0.5 : -1.17);
    wing.lineTo(sign * span, -1.58);
    wing.lineTo(0, -1.35);
    wing.closePath();
    b.put(
      new T.ExtrudeGeometry(wing, { depth: 0.067, bevelEnabled: false }),
      body,
      0,
      0,
      0,
      -PI / 2,
    );
    b.box(body, sign * 0.88, 0.04, 1.99, 1.42, 0.086, 0.58, 0, -sign * 0.32);
    b.box(
      body,
      sign * 0.54,
      0.52,
      1.78,
      0.087,
      1.18,
      0.77,
      0.43,
      0,
      -sign * 0.32,
    );
    b.box(
      0xc05b25,
      sign * 0.68,
      1.015,
      1.98,
      0.103,
      0.104,
      0.72,
      0.42,
      0,
      -sign * 0.32,
    );
    b.cyl(0x22262c, sign * 0.31, -0.079, 0.96, 0.232, 2.885, PI / 2);
    b.cyl(0xff9c40, sign * 0.31, -0.079, 2.56, 0.19, 0.34, PI / 2, 0, 0.031);
    b.cyl(0x737576, sign * 1.49, -0.118, -0.4, 0.08, 1.98, PI / 2);
  }
  b.finish(g, false);
  return g;
}
