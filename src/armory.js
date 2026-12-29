import * as T from "three";
import { G, Batch } from "./models.js";
const black = 0x151920,
  rubber = 0x24272c,
  steel = 0x4e5355,
  edge = 0x828888,
  grey = 0x373c43,
  white = 0xffffff,
  pi = Math.PI;
function profile(b, c, w, outline) {
  const s = new T.Shape(outline.map((p) => new T.Vector2(...p)));
  const geo = new T.ExtrudeGeometry(s, {
    depth: w,
    bevelSegments: 2,
    bevelSize: 0.002,
    bevelThickness: 0.002,
  });
  geo.rotateY(-pi / 2);
  b.put(geo, c, w / 2, 0, 0, 0, 0, 0, 0.22);
}
export function modularGun(w) {
  const smg = w === 1,
    sniper = w === 2,
    lmg = w === 3,
    g = G(),
    tip = smg ? -0.41 : -0.56,
    butt = smg ? 0.23 : 0.29,
    front = [-0.35, -0.263, -0.295, -0.363][w];
  g.userData.forwardAxis = "-Z";
  const painted = new T.MeshStandardMaterial({
    color: 0x43484d,
    metalness: 0.63,
    roughness: 0.41,
    vertexColors: true,
  });
  const bare = new T.MeshStandardMaterial({
    metalness: 0.67,
    roughness: 0.38,
    vertexColors: true,
  });
  const b = new Batch(painted);
  b.tile = 0.215;
  function end(name, x = 0, y = 0, z = 0) {
    const m = b.finish(g);
    m.name = name;
    m.position.set(x, y, z);
    b.mat = bare;
  }
  function socket(name, y, z) {
    const node = G();
    node.name = name;
    node.position.set(0, y, z);
    g.add(node);
  }
  profile(b, white, lmg ? 0.074 : 0.057, [
    [-0.169, 0.032],
    [-0.161, 0.101],
    [-0.106, 0.115],
    [0.073, 0.11],
    [0.094, 0.081],
    [0.077, 0.038],
    [0.018, 0.032],
    [-0.02, 0.011],
    [-0.035, 0.04],
    [-0.058, 0.039],
    [-0.066, 0.008],
    [-0.133, 0.008],
    [-0.142, 0.03],
  ]);
  b.box(
    white,
    0,
    0.073,
    (front - 0.133) / 2,
    0.065,
    0.064,
    -front - 0.133,
    0,
    0,
    0,
    0.012,
  );
  if (smg) {
    b.box(white, 0, 0.082, 0.137, 0.042, 0.026, 0.14);
    b.box(white, 0, 0.031, 0.135, 0.027, 0.014, 0.148);
  } else if (lmg || sniper) {
    profile(b, 0xb7bbc1, 0.054, [
      [0.07, 0.09],
      [0.098, 0.092],
      [0.138, 0.074],
      [0.178, 0.065],
      [0.222, 0.068],
      [0.265, 0.09],
      [0.28, 0.089],
      [0.277, -0.021],
      [0.217, -0.02],
      [0.197, 0.016],
      [0.153, 0.029],
      [0.073, 0.027],
    ]);
    if (sniper)
      b.box(white, 0, 0.104, 0.194, 0.056, 0.037, 0.137, 0, 0, 0, 0.01);
  } else {
    b.cyl(0xbcbec3, 0, 0.076, 0.165, 0.023, 0.175, pi / 2);
    profile(b, white, 0.052, [
      [0.143, 0.098],
      [0.265, 0.098],
      [0.277, 0.083],
      [0.274, -0.02],
      [0.252, -0.02],
      [0.15, 0.046],
    ]);
  }
  end("Finish");
  b.box(rubber, 0, 0.037, butt - 0.009, 0.063, 0.129, 0.018, 0, 0, 0, 0.005);
  for (let j = 0; j < 10; j++)
    b.box(steel, 0, -0.016 + j * 0.012, butt - 0.005, 0.061, 0.004, 0.01);
  profile(b, rubber, 0.039, [
    [-0.026, 0.039],
    [0.019, 0.035],
    [0.054, -0.071],
    [0.01, -0.08],
  ]);
  for (let i = 0; i < 7; i++)
    b.box(black, 0, -0.011 - i * 0.009, 0.014 + i * 0.003, 0.045, 0.004, 0.041);
  b.box(black, 0, -0.009, -0.04, 0.013, 0.005, 0.084);
  b.box(black, 0, 0.011, -0.08, 0.013, 0.041, 0.006);
  b.box(steel, 0, 0.019, -0.033, 0.009, 0.034, 0.006, 0.21);
  b.cyl(
    steel,
    0,
    0.074,
    (front + tip) / 2,
    lmg ? 0.011 : 0.014,
    front - tip,
    pi / 2,
  );
  b.cyl(black, 0, 0.074, tip + 0.015, 0.017, 0.03, pi / 2);
  b.cyl(0x040506, 0, 0.074, tip - 0.0001, 0.011, 0.001, pi / 2);
  if (sniper || smg) {
    b.cyl(grey, 0, 0.074, tip + 0.068, 0.023, 0.133, pi / 2);
    for (let j = 0; j < 9; j++)
      b.cyl(black, 0, 0.074, tip + 0.101 + j * 0.004, 0.024, 0.002, pi / 2);
  }
  b.cyl(edge, 0, 0.074, front, 0.026, 0.024, pi / 2);
  b.box(grey, 0, 0.096, front, 0.021, 0.073, 0.021);
  b.box(black, 0, 0.13, front, 0.008, 0.021, 0.009);
  for (let s of [-1, 1]) {
    b.box(steel, 0.033 * s, 0.066, 0.006, 0.009, 0.022, 0.121);
    b.box(black, 0.038 * s, 0.07, 0.006, 0.004, 0.004, 0.109);
    for (let j = 0; j < 5; j++) {
      b.cyl(edge, s * 0.041, 0.046, 0.068 - j * 0.046, 0.005, 0.006, 0, pi / 2);
      b.cyl(
        black,
        s * 0.045,
        0.046,
        0.068 - j * 0.046,
        0.002,
        0.003,
        0,
        pi / 2,
      );
    }
    for (let j = 0; front + 0.02 + j * 0.016 < -0.14; j++) {
      b.box(
        black,
        0.033 * s,
        0.086,
        front + 0.02 + j * 0.016,
        0.005,
        0.012,
        0.01,
        0.14,
      );
      b.box(
        grey,
        0.035 * s,
        0.061,
        front + 0.02 + j * 0.016,
        0.009,
        0.019,
        0.009,
      );
    }
    if (lmg || sniper) {
      b.cyl(grey, s * 0.032, 0.023, front + 0.084, 0.008, 0.177, pi / 2);
      b.cyl(black, s * 0.032, 0.023, front + 0.166, 0.012, 0.026, pi / 2);
    }
  }
  for (let j = 0; front + 0.01 + j * 0.011 < -0.159; j++)
    b.box(black, 0, 0.11, front + 0.01 + j * 0.011, 0.038, 0.012, 0.007);
  b.box(grey, 0, 0.114, -0.017, 0.041, 0.009, 0.166);
  for (let j = 0; j < 14; j++)
    b.box(
      j % 2 ? rubber : grey,
      0,
      0.121,
      0.061 - j * 0.011,
      0.042,
      0.006,
      0.007,
    );
  end("Hardware");
  const depth = smg ? 0.044 : sniper ? 0.089 : 0.069,
    height = lmg ? 0.155 : sniper ? 0.077 : 0.136,
    width = lmg ? 0.101 : 0.05;
  profile(b, lmg ? rubber : grey, width, [
    [depth / 2, 0.001],
    [-depth / 2, 0.001],
    [-depth / 2, -height * 0.43],
    [-depth / 2 - (lmg ? 0 : 0.025), -height],
    [depth / 2 - (lmg ? 0 : 0.023), -height],
  ]);
  b.box(
    black,
    0,
    -height,
    lmg ? 0 : -0.023,
    width + 0.009,
    0.011,
    depth + 0.006,
  );
  for (let s of [-1, 1])
    for (let j = -1; j <= 1; j++)
      b.box(
        steel,
        s * (width / 2 + 0.002),
        -0.49 * height,
        j * depth * 0.22 - (lmg ? 0 : 0.009),
        0.003,
        height * 0.77,
        0.004,
        lmg ? 0 : 0.16,
      );
  end("Magazine", 0, 0.023, -0.104);
  b.cyl(steel, -0.043, 0, 0, 0.007, 0.052, 0, pi / 2);
  b.box(black, -0.062, 0, 0, 0.021, 0.019, 0.035, 0, 0, 0, 0.004);
  end("Bolt", 0, 0.09, -0.022);
  if (lmg) {
    b.box(rubber, 0, 0, 0.046, 0.097, 0.014, 0.1, 0, 0, 0, 0.004);
    b.cyl(steel, 0, 0, 0, 0.009, 0.102, 0, pi / 2);
    end("Cover", 0, 0.116, -0.193);
    // A single linked strip, with the magazine and belt pivots coincident.
    b.box(black, -0.046, 0.038, 0, 0.004, 0.084, 0.012);
    for (let i = 0; i < 9; i++) {
      const x = -0.052 + 0.012 * Math.max(0, i - 7),
        y = 0.001 + 0.011 * i;
      b.cyl(0xc39345, x, y, 0, 0.005, 0.047, pi / 2);
      b.cyl(0xe6bf77, x, y, 0.022, 0.0057, 0.003, pi / 2);
      b.cyl(0xbb6234, x, y, -0.031, 0.005, 0.016, pi / 2, 0, 0.001);
      b.cyl(grey, x, y, 0.003, 0.0055, 0.016, pi / 2);
    }
    end("Belt", 0, 0.023, -0.104);
  }
  socket("Grip", 0, 0);
  socket("Muzzle", 0.074, tip);
  socket("Rail", 0.125, 0);
  return g;
}
