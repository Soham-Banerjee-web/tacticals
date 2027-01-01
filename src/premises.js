// Split each store into surfaces around the actual openings used by collision.
// All trim, fittings and interior stock use shared batches, including lamps.
import * as T from "three";
import { Batch, PI, tex } from "./models.js";

export function premises(
  scene,
  m,
  hard,
  brick,
  concrete,
  signboard,
  random,
  lite,
  floor,
  glass,
) {
  const id = m.id,
    forest = id === 3,
    ice = id === 5,
    night = id === 7,
    lake = id === 6,
    dark = 0x252932,
    trim = 0xe2dacc,
    tin = 0x647181,
    rubber = 0x21242c,
    tone = [0x416754, 0x137f78, 0xe46235, 0x36636a, 0x715991, 0x9b6544][id - 3],
    glow = new Batch(new T.MeshBasicMaterial({ vertexColors: true })),
    lamp = night ? 0x84fbff : 0xffe6ac;
  const stockLabels = [];
  function shop({ x, z, w, d, base: y, sign: k }) {
    const front = z + (k * (d - 0.36)) / 2,
      side = x + (k * (w - 0.36)) / 2;
    const joints = forest ? 0xb59c75 : trim;
    for (const i of [-1, 1]) {
      const f = z + (i * (d - 0.36)) / 2;
      for (const off of [-1, 1]) {
        const a = x + (off * (w - 0.36 + 2.45)) / 4,
          W = (w - 0.36 - 2.45) / 2;
        hard.box(tone, a, y - 0.66, f, W, 0.37, 0.1);
        hard.box(joints, a, y - 0.93, f, W, 0.07, 0.12);
        hard.box(joints, x + 1.29 * off, y - 1.98, f, 0.13, 2.54, 0.13);
        hard.box(dark, x + off * 1.3, y - 0.37, f, 0.23, 0.54, 0.16);
        glow.box(lamp, x + off * 1.3, y - 0.37, f, 0.11, 0.41, 0.182);
        if (!forest) {
          const ww = W - 0.81;
          hard.box(dark, a, y - 1.65, f, ww, 1.37, 0.15);
          glass.box(0x365562, a, y - 1.65, f, ww - 0.14, 1.23, 0.177);
          for (const split of [-1, 1])
            hard.box(
              joints,
              a + (ww * split) / 6,
              y - 1.65,
              f,
              0.061,
              1.27,
              0.21,
            );
          hard.box(joints, a, y - 2.36, f, ww + 0.13, 0.1, 0.34);
        }
      }
      hard.box(joints, x, y - 0.66, f, 2.46, 0.12, 0.13);
      hard.box(joints, side, y - 1.98, z + 1.29 * i, 0.13, 2.54, 0.13);
      hard.box(
        tone,
        x - (i * (w - 0.36)) / 2,
        y - 0.61,
        z,
        0.085,
        0.48,
        d - 0.32,
      );
      hard.box(
        joints,
        x - (i * (w - 0.36)) / 2,
        y - 0.86,
        z,
        0.112,
        0.066,
        d - 0.3,
      );
      for (const a of [-1, 1])
        hard.box(
          joints,
          x + (i * (w - 0.36)) / 2,
          y * 0.5 + floor(m, x, z) * 0.5,
          z + (a * (d - 0.36)) / 2,
          0.19,
          3.28,
          0.19,
        );
      for (const offset of [-1, 1])
        hard.box(
          dark,
          x - (k * (w - 0.36)) / 2,
          y - 1.63,
          z + offset * 1.6,
          0.095,
          1.7,
          0.12,
        );
      if (forest) {
        for (let r = 0; r < 11; r++) {
          const fx = (w - 0.36 - 2.45) / 2;
          for (const a of [-1, 1])
            hard.box(
              r % 2 ? 0x785d44 : 0x68503d,
              x + (a * (2.45 + fx)) / 2,
              y - 0.29 * r - 0.16,
              f,
              fx,
              0.236,
              0.057,
            );
        }
      }
    }
    hard.box(dark, x - (k * (w - 0.36)) / 2, y - 2.27, z, 0.42, 0.11, 3.34);
    hard.box(tone, x, y + 0.24, z, w + 0.14, 0.18, d + 0.14);
    hard.box(trim, x, y + 0.37, z, w + 0.25, 0.08, d + 0.25);
    if (!forest) {
      const az = front + k * 3.165;
      hard.box(0xb63e31, x, y - 0.06, az, w, 0.46, 0.16);
      hard.box(trim, x, y + 0.21, az, w, 0.088, 0.172);
      for (const i of [-1, 1]) {
        hard.box(tone, x + k * i * 4.52, y - 0.04, az, 2.7, 0.362, 0.166);
        glow.box(
          lamp,
          x + i * 3.2,
          y - 0.31,
          front + 1.6 * k,
          1.22,
          0.045,
          0.23,
        );
      }
      signboard(
        k > 0 ? "MILL CREEK   /   FUEL" : "NORTHBANK   /   AUTO",
        x,
        y + 0.03,
        az + k * 0.11,
        5.8,
        0.89,
        k,
        "#a43624",
      );
      signboard(
        "OPEN    24 H",
        x,
        y - 0.51,
        front - k * (d - 0.22),
        2.3,
        0.4,
        -k,
      );
    } else {
      signboard(
        "RANGER   /   04",
        x,
        y - 0.28,
        front + k * 0.12,
        3.48,
        0.48,
        k,
        "#264c42",
      );
      for (const offset of [-1, 1])
        hard.box(
          0x3b4742,
          x,
          y + 0.88,
          z + offset * d * 0.26,
          w + 0.5,
          0.124,
          d * 0.57,
          0.31 * offset,
        );
      hard.cyl(dark, x + 1.9, y + 1.35, z, 0.143, 2.12);
      hard.cyl(tin, x + 1.9, y + 2.41, z, 0.208, 0.18);
    }
  }

  for (const b of m.boxes) {
    const { x, z, base: y, w, d, h, kind, sign: k } = b;
    if (kind === "alcove") {
      const mat = forest ? concrete : brick;
      mat.box(forest ? 0xa78f65 : 0xe5dbcc, x, y + h / 2, z, w, h, d);
      if (h > 2.4) hard.box(dark, x, y + 0.08, z, w + 0.025, 0.16, d + 0.025);
    }
    if (kind === "awning")
      hard.box(h > 1 ? dark : 0x89908e, x, y + h / 2, z, w, h, d);
    if (kind === "shelf") {
      const stock = [tone, 0xac4834, 0xc4aa6f, 0x738693, 0x8a9d62];
      const face = -Math.sign(
        x -
          m.boxes.find(
            (r) =>
              r.kind === "roof" &&
              Math.abs(x - r.x) < r.w / 2 &&
              Math.abs(z - r.z) < r.d / 2,
          ).x,
      );
      hard.box(dark, x - face * (w / 2 - 0.04), y + h / 2, z, 0.08, h, d);
      for (const j of [-1, 1])
        hard.box(tin, x, y + h / 2, z + (j * (d - 0.05)) / 2, w, h, 0.05);
      for (let j = 0; j < 5; j++) {
        const a = y + 0.08 + j * 0.503;
        hard.box(tin, x, a, z, w, 0.07, d);
        if (j === 4) break;
        const count = lite ? 3 : 5;
        for (let i = 0; i < count; i++) {
          if (random() < 0.16) continue;
          const sz = d / (count + 0.2),
            height = 0.16 + 0.25 * random(),
            cz = z + (i + 0.5 - count / 2) * sz;
          hard.box(
            stock[(i + j) % stock.length],
            x,
            a + 0.035 + height / 2,
            cz,
            w * 0.85,
            height,
            sz - 0.02,
          );
          if (!lite)
            stockLabels.push([
              10 + ((i + j * 3) % 6),
              x + face * w * 0.431,
              a + 0.036 + height * 0.5,
              cz,
              (sz - 0.022) * 0.87,
              height * 0.92,
              face * Math.PI * 0.5,
            ]);
        }
      }
    }
    if (kind === "counter" || kind === "desk") {
      const terminal = kind === "desk";
      hard.box(dark, x, y + h / 2, z, w - 0.06, h - 0.05, d - 0.09);
      hard.box(
        terminal ? tin : tone,
        x,
        y + h * 0.49,
        z,
        w - 0.025,
        h * 0.7,
        d - 0.084,
      );
      hard.box(terminal ? 0x979da5 : 0xb89467, x, y + h - 0.04, z, w, 0.082, d);
      for (const v of [-1, 1]) {
        hard.box(
          trim,
          x,
          y + h * 0.73,
          z + v * d * 0.247,
          w - 0.016,
          0.039,
          d * 0.17,
        );
        hard.box(
          dark,
          x,
          y + h * 0.5,
          z + v * d * 0.25,
          w - 0.02,
          0.009,
          d * 0.39,
        );
      }
      if (terminal) {
        hard.box(dark, x, y + h + 0.035, z, 0.54, 0.07, 0.35);
        hard.box(dark, x, y + h + 0.177, z, 0.11, 0.32, 0.08);
        hard.box(0x212735, x, y + h + 0.39, z, 0.72, 0.46, 0.08);
        glow.box(
          night ? 0xe554db : 0x23969a,
          x,
          y + h + 0.39,
          z,
          0.65,
          0.38,
          0.09,
        );
        for (let i = 0; i < 4; i++)
          glow.box(
            0xafffff,
            x - 0.13,
            y + h + 0.29 + 0.06 * i,
            z,
            0.25,
            0.014,
            0.095,
          );
        hard.box(0x22242a, x, y + h + 0.02, z + k * 0.34, 0.49, 0.04, 0.16);
      }
    }
    if (kind === "roof") {
      if (b.arcade) {
        concrete.box(0xc2b69f, x, y + h / 2, z, w, h, d);
        shop(b);
      }
      const ground = floor(m, x, z),
        halfW = w / 2 - 0.55,
        halfD = d / 2 - 0.56;
      concrete.box(
        ice ? 0xb7c9d8 : night ? 0x737298 : 0xbeb8a7,
        x,
        ground - 0.018,
        z,
        2 * halfW,
        0.07,
        2 * halfD,
      );
      // Low-profile floor trim and service strips inside the actual room
      // footprint. Existing collision surfaces remain authoritative.
      const edgeColor=ice?0x677986:night?0x38475a:forest||lake?0x6f5840:0x77716a;
      for(const side of [-1,1]) {
        hard.box(edgeColor,x+side*(halfW-.09),ground+.025,z,.11,.018,2*halfD-.12);
        hard.box(edgeColor,x,ground+.025,z+side*(halfD-.09),2*halfW-.12,.018,.11);
        // Flat ventilation grilles alongside the wall, not new obstacles.
        const gx=x+side*(halfW-.29),gz=z+side*.54;
        hard.box(0x30383c,gx,ground+.022,gz,.28,.012,.7);
        for(let j=0;j<9;j++) hard.box(tin,gx,ground+.032,gz-.28+j*.07,.23,.009,.024);
      }
      // Entrance mat / wet boot track, contrasting material and ridges.
      for(const side of [-1,1]){
        const mz=z+side*(halfD-.59);
        hard.box(ice?0x525c63:night?0x35394d:0x46423a,x,ground+.027,mz,1.28,.016,.66);
        for(let j=0;j<7;j++) hard.box(0x5c5a51,x,ground+.036,mz-.26+j*.086,1.18,.004,.016);
      }
      for (let i = -Math.floor(halfD); i <= halfD; i++)
        hard.box(0x55504c, x, ground + 0.018, z + i, 2 * halfW, 0.005, 0.015);
      for (let i = -Math.floor(halfW); i <= halfW; i++)
        hard.box(0x55504c, x + i, ground + 0.018, z, 0.015, 0.005, 2 * halfD);
      for (const i of [-1, 1]) {
        hard.box(tin, x + 0.85 * i, y - 0.045, z, 0.081, 0.093, d - 0.42);
        hard.box(dark, x, y - 0.118, z + i * 1.81, 2.33, 0.12, 0.3);
        glow.box(lamp, x, y - 0.181, z + i * 1.81, 2.25, 0.044, 0.26);
        hard.box(tone, x + i * 1.1, ground + 0.021, z, 0.055, 0.007, 2 * halfD);
        if (!b.arcade) {
          hard.box(dark, x + i * 3.74, y * 0.47, z, 0.13, y - 0.12, 0.21);
          hard.box(dark, x + i * 4.18, y + 0.26, z, 0.15, 0.19, d + 0.08);
          glow.box(
            night ? (i < 0 ? 0xff2189 : 0x38d6ff) : lamp,
            x,
            y - 0.56,
            z + i * 4.61,
            2.35,
            0.09,
            0.056,
          );
          for (const zDir of [-1, 1]) {
            hard.box(
              tin,
              x + i * 1.33,
              1.59,
              z + zDir * 4.45,
              0.16,
              3.18,
              0.31,
            );
            for (let n = 0; n < 5; n++)
              hard.box(
                0xe5ab22,
                x + i * 1.33,
                0.2 + n * 0.22,
                z + zDir * 4.45,
                0.17,
                0.1,
                0.32,
              );
          }
        }
      }
      if (!b.arcade) {
        const side = Math.sign(x);
        hard.box(0x5c636b, x - 2 * side, y + 0.86, z, 2.17, 0.88, 1.57);
        for (let i = 0; i < 6; i++)
          hard.box(
            dark,
            x - 2 * side,
            y + 0.55 + i * 0.118,
            z,
            2.03,
            0.062,
            1.59,
          );
        hard.cyl(tin, x + 2 * side, y + 2.16, z, 0.052, 3.7);
        for (let i = -1; i <= 1; i++)
          hard.box(
            dark,
            x + 2 * side,
            y + 3.2 + i * 0.3,
            z,
            0.87 - i * 0.23,
            0.045,
            0.057,
          );
        glow.ball(0xff2911, x + 2 * side, y + 4.08, z, 0.085, 0.085, 0.085);
      }
    }
  }
  glow.finish(scene, false);
  return stockLabels;
}

// Tileable concrete, generated once per scene. Broad water stains and narrow
// marks use opposite canvas edges so adjacent pieces have continuous UVs.
export function finishTexture(rand, n) {
  const field = new Float32Array(n * n).fill(203);
  for (let cells = 4; cells <= n; cells *= 2) {
    const level = Float32Array.from(
      { length: cells * cells },
      () => rand() - 0.5,
    );
    const amp = cells === n ? 45 : cells < 12 ? 29 : 17;
    for (let y = 0; y < n; y++) {
      const v = (y * cells) / n,
        b = Math.floor(v),
        top = cells * b,
        low = cells * ((b + 1) % cells),
        ty = v - b;
      for (let x = 0; x < n; x++) {
        const u = (x * cells) / n,
          l = Math.floor(u),
          r = (l + 1) % cells,
          t = u - l;
        field[y * n + x] +=
          amp *
          ((1 - ty) * (level[top + l] * (1 - t) + level[top + r] * t) +
            ty * (level[low + l] * (1 - t) + level[low + r] * t));
      }
    }
  }
  const c = document.createElement("canvas");
  c.width = c.height = n;
  const ctx = c.getContext("2d"),
    im = ctx.createImageData(n, n);
  for (let i = 0; i < n * n; i++) {
    const v = field[i] - (rand() < 0.017 ? rand() * 80 : 0);
    im.data[4 * i] = v + 3;
    im.data[4 * i + 1] = v;
    im.data[4 * i + 2] = v - 4;
    im.data[4 * i + 3] = 255;
  }
  ctx.putImageData(im, 0, 0);
  for (let i = 0; i < 75; i++) {
    const x = rand() * n,
      y = rand() * n,
      len = n * (rand() * 0.28 + 0.01);
    ctx.fillStyle = "rgba(55,41,29,.057)";
    for (const offset of [0, -n])
      ctx.fillRect(x, y + offset, n * (0.001 + rand() * 0.004), len);
  }
  const texture = new T.CanvasTexture(c);
  texture.colorSpace = T.SRGBColorSpace;
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

// Exterior detail is baked into a few batches. Tall structures are beyond
// the perimeter. Walkable streets get flush paint, drainage and shallow debris.
export function avenues(scene, m, hard, concrete, brick, signboard, rng, lite) {
  const { id, X, Z } = m,
    bright = new Batch(new T.MeshBasicMaterial({ vertexColors: true })),
    dark = 0x262d32,
    steel = 0x69737c,
    night = id === 7,
    ice = id === 5,
    lamp = night ? 0x95ecff : 0xffda90;
  const city = night || id === 4 || id === 8;
  if (city) {
    for (const k of [-1, 1]) {
      for (let x = -4; x <= 4; x++)
        hard.box(0xbab6a3, x, 0.013, k * 3.3, 0.64, 0.008, 1.98);
      for (let p = 0; p < 3; p++) {
        const z = k * (7 + 8 * p),
          x = 4.55 * k;
        hard.box(dark, x, 0.009, z, 0.38, 0.014, 0.78);
        for (let j = -4; j <= 4; j++)
          hard.box(steel, x, 0.016, z + j * 0.083, 0.36, 0.008, 0.024);
      }
      for (let z = -Z + 1; z < Z; z += 1.5)
        hard.box(0x7f827f, k * 4.967, 0.04, z, 0.09, 0.14, 1.47);
      for (let i = 0; i < 5; i++) {
        const x = k * (8 + i * 3.18),
          z = k * (Z - 6);
        hard.box(0xb8b19c, x, 0.012, z, 0.077, 0.012, 4.44);
        hard.box(
          0xb8b19c,
          x + 1.56 * k,
          0.012,
          z + k * 2.22,
          3.1,
          0.012,
          0.085,
        );
      }
      {
        const x = k * 2,
          z = -k * (Z - 3.2);
        for (const offset of [-1, 1])
          hard.box(
            0xbfc1b5,
            x + offset * 0.28,
            0.012,
            z,
            0.14,
            0.007,
            0.79,
            0,
            k * offset * 0.74,
          );
        hard.box(0xbfc1b5, x, 0.012, z + 0.85 * k, 0.145, 0.007, 1.67);
      }
      if (id === 4) {
        const x = k * 14,
          z = k * 21;
        hard.box(0x437074, x, 3.25, z + k * 0.44, 11.2, 0.28, 1.21);
        for (const a of [-1, 1])
          hard.cyl(dark, x + a * 5.28, 3.74, z + k * 0.92, 0.045, 1);
        for (let i = -12; i <= 12; i++)
          hard.cyl(steel, x + i * 0.42, 3.74, z + k * 0.92, 0.027, 0.9);
        hard.box(steel, x, 4.2, z + k * 0.92, 10.7, 0.07, 0.07);
        for (const j of [-1, 1]) {
          hard.box(
            0x1c3435,
            x + j * 4.93,
            1.67,
            z + k * 0.18,
            0.37,
            0.62,
            0.15,
          );
          bright.box(
            lamp,
            x + j * 4.93,
            1.67,
            z + k * 0.264,
            0.23,
            0.45,
            0.062,
          );
        }
      }
    }
  }
  for (const b of m.boxes) {
    const { kind, x, z, w, d, h, sign: k } = b;
    if (kind === "power" && city) {
      const side = -Math.sign(x);
      hard.box(dark, x + side * 1.32, 5.5, z, 2.76, 0.077, 0.083);
      hard.box(steel, x + side * 2.7, 5.48, z, 1.04, 0.15, 0.58);
      bright.box(lamp, x + side * 2.7, 5.39, z, 0.92, 0.048, 0.51);
    }
    if (kind === "pump") {
      for (const a of [-1, 1]) {
        const X = x + a * 0.51;
        const cable = new T.CatmullRomCurve3([
          new T.Vector3(X, 0.82, z),
          new T.Vector3(X + 0.22 * a, 0.23, z),
          new T.Vector3(X + 0.43 * a, 0.37, z),
          new T.Vector3(X + 0.31 * a, 1.42, z),
          new T.Vector3(X, 1.47, z),
        ]);
        hard.put(new T.TubeGeometry(cable, 14, 0.028, 5), dark, 0, 0, 0);
        for (let i = -1; i <= 1; i++)
          bright.box(
            i === 0 ? 0xffce6b : 0x5bec98,
            x + i * 0.105,
            1.167,
            z + a * 0.46,
            0.062,
            0.056,
            0.015,
          );
      }
      hard.box(steel, x, 0.048, z, 1.15, 0.1, 1.46);
    }
    if (kind === "truck") {
      for (const side of [-1, 1]) {
        const sx = x + side * (w * 0.5 - 0.018);
        hard.box(steel, sx, 2.15, z - 2.47 * k, 0.122, 0.88, 0.08);
        hard.box(steel, sx, 2.15, z - 3.43 * k, 0.122, 0.84, 0.12);
        hard.box(
          steel,
          sx + side * 0.13,
          2.04,
          z - 3.01 * k,
          0.18,
          0.34,
          0.135,
        );
        for (const i of [-2.32, 1.36, 2.51]) {
          hard.cyl(
            steel,
            sx + 0.075 * side,
            0.48,
            z + i * k,
            0.256,
            0.037,
            0,
            PI / 2,
          );
          hard.cyl(
            dark,
            sx + 0.102 * side,
            0.48,
            z + i * k,
            0.117,
            0.045,
            0,
            PI / 2,
          );
        }
        bright.box(
          0xff2d19,
          x + 0.94 * side,
          0.81,
          z + 3.496 * k,
          0.323,
          0.16,
          0.098,
        );
      }
      for (let j = 0; j < 6; j++)
        hard.box(dark, x, 0.86 + j * 0.113, z - 3.49 * k, 1.1, 0.058, 0.067);
      signboard(
        "M C   •   CARGO",
        x,
        2.1,
        z + 3.507 * k,
        2.14,
        0.42,
        k,
        "#1e514b",
      );
    }
    if (kind === "roof" && ice) {
      const mirror = Math.sign(x);
      hard.cyl(dark, x, 4.77, z, 0.13, 2.34);
      hard.cyl(steel, x, 5.86, z, 1.45, 0.56, 0.88 * mirror, 0, 0.39, 22);
      hard.cyl(
        0xdce4eb,
        x,
        6.051,
        z + 0.242 * mirror,
        1.46,
        0.044,
        0.88 * mirror,
        0,
        1.46,
        22,
      );
      hard.cyl(
        0x3a4759,
        x,
        6.36,
        z + 0.67 * mirror,
        0.054,
        1.44,
        0.88 * mirror,
      );
      bright.ball(0xff532b, x, 6.81, z + 1.109 * mirror, 0.12, 0.12, 0.12);
      for (let a = -1; a <= 1; a += 2) {
        for (let j = 0; j < 15; j++) {
          const cx = x + (rng() - 0.5) * w,
            length = rng() * 0.33 + 0.065;
          hard.cyl(
            0xb9e0ed,
            cx,
            3.66 - length * 0.5,
            z + a * d * 0.5,
            0.065,
            length,
            0,
            0,
            0.004,
            5,
          );
        }
      }
    }
    if (kind === "ruin") {
      const side = w > 1;
      for (let i = 0; i < 10; i++) {
        const t = (rng() - 0.5) * 0.93,
          height = rng() * 1.37 + 1;
        hard.cyl(
          0x573931,
          x + (side ? t * w : 0),
          h + height * 0.33,
          z + (side ? 0 : t * d),
          0.034,
          height,
          rng() * 0.3,
          0,
          0.041,
          5,
        );
      }
      for (let i = 0; i < 42; i++) {
        const a = (rng() - 0.5) * (w + 2.4),
          c = (rng() - 0.5) * (d + 2.4);
        brick.box(
          i % 2 ? 0x987d68 : 0x6d6256,
          x + a,
          0.035,
          z + c,
          0.18 + 0.38 * rng(),
          0.08 + 0.105 * rng(),
          0.127 + 0.184 * rng(),
          rng() * 0.31,
          rng() * 3,
          rng() * 0.3,
        );
      }
    }
    if (kind === "boat") {
      const pier = z + k * 1.92;
      hard.box(0x64442a, x, -0.056, pier, 7.5, 0.125, 1.84);
      for (let i = -15; i <= 15; i++) {
        hard.box(
          i % 2 ? 0x906448 : 0x74503a,
          x + i * 0.241,
          0.023,
          pier,
          0.228,
          0.037,
          1.88,
        );
        if (!lite && i % 3 === 0)
          for (const a of [-1, 1])
            hard.cyl(
              steel,
              x + i * 0.241,
              0.043,
              pier + a * 0.72,
              0.018,
              0.008,
              0,
              0,
              0.018,
              5,
            );
      }
    }
    if (kind === "tower") {
      for (const j of [-1, 1]) {
        const side = x + j * w * 0.5;
        for (let level = 1; level < h; level += 2) {
          bright.box(
            (level + 3) % 6 === 0 ? 0xff147a : 0x29aaff,
            side,
            level,
            z,
            0.119,
            0.071,
            d + 0.094,
          );
          for (let l = 0; l < 4; l++) {
            if (rng() > 0.49)
              bright.box(
                rng() < 0.3 ? 0xff9753 : 0x677fcb,
                side,
                level + 0.62,
                z + (l - 1.5) * d * 0.212,
                0.114,
                0.58,
                d * 0.119,
              );
          }
        }
      }
    }
  }
  // Skyline behind the traversable city blocks. The light strips use one
  // emissive batch for every facade.
  if (night || id === 8) {
    for (let i = 0; i < (lite ? 16 : 26); i++) {
      const angle = (2 * PI * i) / (lite ? 16 : 26),
        x = Math.cos(angle) * (X + 23),
        z = Math.sin(angle) * (Z + 25),
        h = (night ? 16 : 7) + rng() * (night ? 38 : 17),
        tint = night ? 0x22263d : 0x898176,
        width = 7 + 6 * rng();
      concrete.box(tint, x, h * 0.5, z, width, h, 9);
      const cyan = rng() > 0.42;
      for (let y = 3; y < h - 1; y += 2.8) {
        const lit = night && rng() > 0.3;
        (lit ? bright : hard).box(
          lit ? (cyan ? 0x2586d4 : 0xcd387a) : dark,
          x,
          y,
          z,
          width + 0.16,
          night ? 0.26 : 1.16,
          9.06,
        );
      }
      for (const j of [-1, 0, 1])
        hard.box(tint, x + j * width * 0.34, h * 0.5, z, 0.69, h + 0.2, 9.18);
      if (night)
        bright.box(
          cyan ? 0x0095ff : 0xfb007e,
          x + width * 0.5,
          h * 0.5,
          z,
          0.19,
          h + 0.46,
          0.29,
        );
    }
  }
  bright.finish(scene, false);
}

// District wayfinding, service panels and weathered placards all share one
// mipmapped atlas. Air-gapped borders prevent neighbours bleeding together.
export function districtMarks(scene, m, hard, rng, lite) {
  const { id } = m;
  const [region, type, colour, accent] = [
    ["SUMMIT", "AIRFIELD", "#273f43", "#eeb348"],
    ["MOTOR", "LODGE", "#12494a", "#f07345"],
    ["KODIAK", "POLAR BASE", "#ba3a12", "#ffdd9c"],
    ["PIER", "LAUNCH", "#143e61", "#ffa556"],
    ["ION", "EXCHANGE", "#27224a", "#fe479b"],
    ["MARCHE", "OLD TOWN", "#6e3023", "#d7a547"],
  ][id - 3];
  const map = tex(lite ? 512 : 1024, (c, n) => {
    c.scale(n / 1024, n / 1024);
    function tile(i, a, b, sub, style) {
      c.save();
      c.translate((i % 4) * 256, Math.floor(i / 4) * 256);
      c.fillStyle = a;
      c.fillRect(0, 0, 256, 256);
      c.strokeStyle = b;
      c.lineWidth = 4;
      c.strokeRect(15, 15, 226, 226);
      c.fillStyle = b;
      c.textAlign = "center";
      if (style === "hazard") {
        c.beginPath();
        c.moveTo(128, 26);
        c.lineTo(225, 176);
        c.lineTo(31, 176);
        c.closePath();
        c.fill();
        c.fillStyle = a;
        c.font = "900 134px sans-serif";
        c.fillText("!", 128, 163);
        c.fillStyle = b;
      } else if (style === "wind") {
        for (let j = 0; j < 3; j++) {
          c.beginPath();
          c.moveTo(25 + j * 62, 41);
          c.lineTo(90 + j * 62, 104);
          c.lineTo(25 + j * 62, 167);
          c.lineTo(62 + j * 62, 167);
          c.lineTo(127 + j * 62, 104);
          c.lineTo(62 + j * 62, 41);
          c.fill();
        }
      } else if (style === "slats") {
        for (let j = 0; j < 10; j++) {
          c.fillStyle = "#2b302e";
          c.fillRect(27, 26 + j * 15, 202, 12);
          c.fillStyle = "#aca99c";
          c.fillRect(28, 26 + j * 15, 201, 3);
        }
      } else {
        c.fillStyle = b;
        c.font = "900 144px sans-serif";
        c.fillText(style, 128, 153, 189);
      }
      c.fillStyle = b;
      c.font = "bold 36px sans-serif";
      c.fillText(sub, 128, 218, 196);
      c.restore();
    }
    tile(0, colour, "#fff1d0", type, region);
    tile(1, "#eab246", "#242624", "CAUTION", "hazard");
    tile(2, "#e1ded3", colour, "ACCESS", "01");
    tile(3, "#e1ded3", colour, "ACCESS", "02");
    tile(4, colour, accent, "ONE WAY", "wind");
    tile(5, "#767b75", "#e8e4d4", "VENT 513", "slats");
    tile(6, "#973f23", "#ffe8bc", "FIRE", "F");
    tile(7, "#2f342f", "#b4b594", "PUMP 02", "1.89");
    // Unit and shipping labels. The fine lines disappear into the mip chain.
    for (let j = 8; j < 16; j++) {
      const choice = ["#dfc57a", "#dfd9bd", "#b6c8c8", "#baa998"][j % 4];
      tile(j, choice, "#3b3530", "LOT " + (1213 + j * 75), "");
      const x = (j % 4) * 256,
        z = Math.floor(j / 4) * 256;
      c.fillStyle = "#282720";
      for (let i = 25; i < 231; i += 6)
        c.fillRect(x + i, z + 32, 1 + rng() * 5, 65);
      for (let i = 0; i < 6; i++)
        c.fillRect(x + 31, z + 107 + i * 11, 81 + 111 * rng(), 7);
    }
    for (let i = 0; i < 6000; i++) {
      c.fillStyle = i % 2 ? "#fff5de25" : "#4b321522";
      c.fillRect(1024 * rng(), 1024 * rng(), 1 + 3 * rng(), 1 + 9 * rng());
    }
  });
  const decals = new Batch(
    new T.MeshLambertMaterial({
      map,
      vertexColors: true,
      emissiveMap: map,
      emissive: id === 7 ? 0xcecece : 0x525352,
    }),
  );
  function mark(tile, x, y, z, w, h, angle) {
    const plane = new T.PlaneGeometry(w, h);
    const uv = plane.attributes.uv;
    for (let i = 0; i < uv.count; i++)
      uv.setXY(
        i,
        ((tile % 4) + 0.015 + 0.97 * uv.getX(i)) * 0.25,
        1 - (Math.floor(tile / 4) + 0.985 - 0.97 * uv.getY(i)) * 0.25,
      );
    decals.put(plane, 0xffffff, x, y, z, 0, angle, 0);
  }
  for (const b of m.boxes) {
    const { kind, x, z, sign: k, w, h, d, base: y } = b;
    if (kind === "barrierLine") {
      for (let s of [-1, 1])
        mark(
          4,
          x,
          0.345 + y,
          z + s * (d * 0.5 + 0.018),
          1.61,
          0.39,
          s > 0 ? 0 : PI,
        );
    }
    if (kind === "shop") {
      const side = -Math.sign(x),
        edge = x + (side * w) / 2;
      // Bracket and reversible blade sign face approaching traffic.
      const bladeZ = z + Math.sign(z) * (d * 0.5 - 0.34),
        bladeX = edge + side * 0.95;
      for (const h of [3.5, 5.89])
        hard.box(0x434542, edge + side * 0.92, h, bladeZ, 2.15, 0.098, 0.12);
      hard.box(0x373a36, bladeX, 4.7, bladeZ, 1.72, 2.43, 0.192);
      for (let s of [-1, 1])
        mark(0, bladeX, 4.7, bladeZ + 0.101 * s, 1.63, 2.32, s > 0 ? 0 : PI);
      for (let sub of [-1, 1]) {
        const zVent = z + sub * (d * 0.5 - 0.53);
        mark(5, edge + 0.012 * side, 1.01, zVent, 0.72, 0.68, side * PI * 0.5);
      }
    }
    if (kind === "pump") {
      for (let s of [-1, 1])
        mark(7, x, 1.34, z + 0.461 * s, 0.44, 0.198, s > 0 ? 0 : PI);
    }
    if (kind === "counter" || kind === "desk") {
      for (let s of [-1, 1])
        mark(
          8 + Math.floor(8 * rng()),
          x + 0.5 * s * w,
          y + 0.34,
          z + 0.32,
          0.29,
          0.18,
          s * PI * 0.5,
        );
    }
    if (kind === "roof") {
      if (b.arcade) {
        const side = x + k * (w / 2 - 0.174);
        mark(
          id === 4 ? 7 : 0,
          side + k * 0.053,
          y - 1.54,
          z + k * (d * 0.289),
          id === 3 ? 1.25 : 2.08,
          1.29,
          k * PI * 0.5,
        );
        mark(
          1,
          side + k * 0.053,
          y - 1.66,
          z - k * (d * 0.294),
          0.83,
          0.95,
          k * PI * 0.5,
        );
      } else {
        for (let s of [-1, 1]) {
          const face = s < 0 ? PI : 0,
            outside = z + 4.587 * s;
          mark(2 + Number(x > 0), x - 2.6, y - 1.62, outside, 1.84, 1.77, face);
          mark(1, x + 2.6, y - 1.67, outside, 0.85, 0.91, face);
          mark(6, x + 3.39, y - 1.65, z + 4.22 * s, 0.46, 0.53, face + PI);
          mark(0, x - 2.53, y - 1.56, z + 4.22 * s, 1.57, 1.33, face + PI);
          mark(5, x + 2.61, 0.91, z + 4.22 * s, 1.66, 0.73, face + PI);
        }
      }
    }
    if (kind === "truck") {
      const side = -Math.sign(x);
      mark(
        0,
        x + side * (w * 0.5 + 0.048),
        2.09,
        z + k * 1.12,
        3.21,
        1.44,
        side * PI * 0.5,
      );
    }
  }
  decals.finish(scene, false);
}
