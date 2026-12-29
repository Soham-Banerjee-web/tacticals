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
const metal = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.44,
  metalness: 0.56,
});
const soft = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.83,
});
const paint = [];
function coating(i) {
  if (paint[i]) return paint[i];
  let map = tex(256, (c, n) => {
    c.fillStyle = ["#525958", "#a5acb0", "#bc6328", "#ffc14a", "#23134b"][i];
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
  return (paint[i] = new T.MeshStandardMaterial({
    map,
    vertexColors: true,
    roughness: i === 3 ? 0.22 : 0.49,
    metalness: i === 3 ? 0.81 : 0.38,
    emissiveMap: i === 4 ? map : null,
    emissive: i === 4 ? 0x9944cc : 0,
  }));
}
export function weapon(k, hands = false) {
  let g = G(),
    p = new Batch(coating(k.skin)),
    a = new Batch(metal),
    b = new Batch(soft),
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
        let y = 0.058 - r * 0.015,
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
  if (k.optic === 2) {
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
  } else {
    for (let s of [-1, 1])
      a.box(black, s * 0.018, 0.089, 0.107, 0.009, 0.046, 0.024);
    a.box(black, 0, 0.089, -L * 0.8 - 0.145, 0.008, 0.044, 0.012);
    a.box(orange, 0, 0.111, -L * 0.8 - 0.146, 0.006, 0.005, 0.012);
  }
  if (hands) {
    b.ball(0x302f27, -0.033, -0.07, -0.257, 0.059, 0.059, 0.086);
    for (let j = 0; j < 4; j++)
      b.cyl(0x514c3c, 0.016, -0.06, -0.3 + j * 0.028, 0.015, 0.074, 0, 1.3);
    b.cyl(0x404238, -0.113, -0.153, -0.064, 0.072, 0.491, -1.17, -0.67, 0.091);
    b.cyl(0x252824, -0.07, -0.103, -0.18, 0.081, 0.053, -1.17, -0.67, 0.081);
    b.box(0x77734d, -0.131, -0.064, -0.18, 0.045, 0.021, 0.072, 0.12);
    b.ball(0x282a25, 0.016, -0.121, 0.093, 0.063, 0.073, 0.074);
    b.cyl(0x3a392d, 0.124, -0.202, 0.267, 0.078, 0.41, 1.1, 0.51, 0.088);
  }
  p.finish(g);
  a.finish(g);
  b.finish(g);
  return g;
}
export function soldier() {
  let g = G(),
    parts = [];
  const cloth = 0x45463c,
    rig = 0x292e2b,
    armor = 0x626552,
    red = 0xf1411f;
  for (let j = 0; j < 6; j++) {
    let b = new Batch(soft),
      s = j % 2 ? 1 : -1,
      part = G();
    if (j === 0) {
      b.ball(rig, 0, 0.02, 0, 0.163, 0.182, 0.16);
      b.ball(armor, 0, 0.106, 0.013, 0.19, 0.128, 0.19);
      b.box(0x13191d, 0, 0.035, -0.139, 0.316, 0.114, 0.097, 0, 0, 0, 0.04);
      b.box(0xff7527, 0, 0.04, -0.183, 0.268, 0.072, 0.037, 0, 0, 0, 0.017);
      for (let i of [-1, 1])
        b.box(cloth, i * 0.164, 0.01, 0, 0.062, 0.147, 0.129);
      b.box(rig, 0, 0.144, -0.152, 0.11, 0.087, 0.086);
    } else if (j === 1) {
      b.box(cloth, 0, 0, 0, 0.462, 0.67, 0.327, 0, 0, 0, 0.075);
      b.box(rig, 0, 0.012, 0, 0.51, 0.48, 0.403, 0, 0, 0, 0.058);
      b.box(armor, 0, 0.022, 0.22, 0.387, 0.52, 0.183, 0, 0, 0, 0.062);
      for (let i = -1; i < 2; i++)
        b.box(
          armor,
          i * 0.137,
          -0.074,
          -0.213,
          0.122,
          0.212,
          0.082,
          0,
          0,
          0,
          0.022,
        );
      for (let i of [-1, 1])
        b.box(red, 0, 0.133, i * 0.216, 0.26, 0.038, 0.019);
      b.box(0x14191b, 0.094, 0.085, -0.377, 0.106, 0.128, 0.707);
      b.cyl(rig, 0.094, 0.099, -0.717, 0.028, 0.255, PI / 2);
    } else if (j < 4) {
      b.cyl(cloth, 0, -0.114, 0, 0.105, 0.32, 0, 0, 0.082);
      b.ball(armor, 0, 0, 0, 0.116, 0.119, 0.124);
      b.cyl(red, 0, -0.09, 0, 0.108, 0.047);
      b.cyl(rig, -s * 0.096, -0.236, -0.149, 0.078, 0.398, PI / 2, s * 0.52);
      b.ball(cloth, -s * 0.18, -0.224, -0.344, 0.087, 0.084, 0.095);
    } else {
      b.cyl(cloth, 0, -0.202, 0, 0.125, 0.436, 0, 0, 0.099);
      b.cyl(rig, 0, -0.57, 0, 0.09, 0.39);
      b.ball(armor, 0, -0.426, -0.058, 0.104, 0.122, 0.088);
      b.box(rig, 0, -0.737, -0.046, 0.18, 0.153, 0.317, 0, 0, 0, 0.036);
    }
    b.finish(part, false);
    part.position.set(
      ...(j === 0
        ? [0, 1.565, 0]
        : j === 1
          ? [0, 1.105, 0]
          : j < 4
            ? [s * 0.287, 1.302, 0]
            : [s * 0.14, 0.812, 0]),
    );
    parts.push(part);
    g.add(part);
  }
  return { g, parts };
}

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
