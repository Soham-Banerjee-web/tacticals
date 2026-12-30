import * as T from "three";
import { Batch, tex } from "./models.js";

// Small fittings are part of the static batches. All structural additions
// stand beyond the perimeter or use the existing utility pole / wall footprint.
export function streets(scene, m, hard, concrete, brick, lite, random, stockLabels) {
  const { id, X, Z } = m,
    city = id === 4,
    night = id === 7,
    snow = id === 5;
  const tin = 0x59605e,
    black = 0x22272b,
    ivory = 0xe1d4b7;
  const emissive = new Batch(new T.MeshBasicMaterial({ vertexColors: true }));
  const posterAtlas = tex(lite ? 512 : 1024, (c, n) => {
    c.scale(n / 1024, n / 1024);
    function text(str, x, y, w, h, color = "#f8ebc9") {
      c.textAlign = "center";
      c.font = "900 " + h + "px sans-serif";
      c.fillStyle = color;
      c.fillText(str, x, y, w);
    }
    function tile(i, bg) {
      c.setTransform(
        n / 1024,
        0,
        0,
        n / 1024,
        (i % 4) * n * 0.25,
        Math.floor(i / 4) * n * 0.25,
      );
      c.fillStyle = bg;
      c.fillRect(0, 0, 256, 256);
      c.strokeStyle = "#f1e6bd";
      c.lineWidth = 3;
      c.strokeRect(9, 9, 238, 238);
    }
    function cross(x, y, size) {
      c.fillRect(x - size, y - size * 0.22, size * 2, size * 0.44);
      c.fillRect(x - size * 0.22, y - size, size * 0.44, size * 2);
    }
    const [name, brand, accent, offer] = [
      ["PINE RIDGE", "FOREST SERVICE", "#264740", "FLIGHT OPS"],
      ["CREEK", "RIVER FUEL", "#ae3722", "REGULAR"],
      ["KODIAK", "POLAR SCIENCE", "#b54427", "EQUIPMENT"],
      ["LAKEWATCH", "MARINE SERVICE", "#17404d", "RENTALS"],
      ["NEXUS", "EXPRESS LINE", "#662e73", "METRO PASS"],
      ["MARCHE", "OLD QUARTER", "#6f3421", "TRANSIT"],
    ][id - 3];
    tile(0, accent);
    c.fillStyle = "#efca6d";
    c.beginPath();
    c.arc(128, 83, 53, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#254442";
    c.beginPath();
    c.moveTo(30, 116);
    c.lineTo(89, 53);
    c.lineTo(124, 84);
    c.lineTo(157, 35);
    c.lineTo(225, 116);
    c.fill();
    text(name, 128, 181, 204, 65);
    text(brand, 128, 222, 194, 29);
    tile(1, "#163d37");
    text(offer, 128, 56, 201, 43);
    c.fillStyle = "#dab574";
    c.fillRect(26, 74, 204, 3);
    text(
      city ? "1.89⁹" : id === 5 ? "−35°C" : id === 7 ? "24 / 7" : "04",
      128,
      158,
      198,
      84,
    );
    text(city ? "UNLEADED" : brand, 128, 215, 202, 38);
    tile(2, "#3f2422");
    text("ROAST", 128, 61, 206, 54);
    text("FRESH COFFEE", 128, 219, 208, 38);
    c.strokeStyle = "#ebcf91";
    c.lineWidth = 12;
    c.beginPath();
    c.arc(185, 126, 27, 0, 2 * Math.PI);
    c.stroke();
    c.fillStyle = "#dba55c";
    c.beginPath();
    c.ellipse(122, 109, 66, 65, 0, 0, Math.PI);
    c.fill();
    c.fillRect(56, 103, 132, 9);
    c.fillRect(44, 173, 157, 5);
    for (let i = 0; i < 3; i++) c.fillRect(91 + i * 21, 74, 5, 20);
    tile(3, "#235844");
    text("EXIT", 116, 182, 152, 148);
    c.fillStyle = "#fff6d6";
    c.beginPath();
    c.moveTo(201, 81);
    c.lineTo(236, 123);
    c.lineTo(201, 164);
    c.fill();
    tile(4, "#394549");
    text("SERVICE", 128, 52, 202, 40);
    for (let i = 0; i < 6; i++) {
      c.fillStyle = "#e7debf";
      c.fillRect(28, 74 + i * 26, 73 + ((i * 13) % 61), 7);
      c.fillStyle = "#ed9a52";
      c.fillRect(183, 74 + i * 26, 39, 7);
    }
    tile(5, "#223b3f");
    c.strokeStyle = "#89bcb5";
    c.lineWidth = 1;
    for (let i = 0; i < 12; i++) {
      c.strokeRect(23 + i * 17, 19, 16, 177);
      c.strokeRect(22, 18 + i * 15, 201, 14);
    }
    for (let j = 0; j < 3; j++) {
      c.beginPath();
      c.lineWidth = 6;
      c.strokeStyle = ["#f69e4e", "#e3f4d7", "#8ac5a3"][j];
      for (let i = 0; i < 12; i++)
        c.lineTo(25 + 18 * i, 73 + 30 * j + 43 * Math.sin(i * 0.79 + j * 0.47));
      c.stroke();
    }
    text("DISTRICT MAP", 128, 231, 189, 27);
    tile(6, "#d0c6a5");
    c.fillStyle = "#a3211e";
    cross(128, 95, 63);
    text("MEDICAL", 128, 219, 206, 46, "#922d2a");
    tile(7, "#112e34");
    c.fillStyle = "#58e6c6";
    c.fillRect(24, 30, 207, 8);
    for (let i = 0; i < 10; i++) {
      c.fillStyle = i % 2 ? "#67abbd" : "#82d4bc";
      c.fillRect(27, 57 + 13 * i, 73 + ((i * 9) % 39), 6);
      c.fillRect(159, 57 + i * 13, 62, 5);
    }
    text("SYS   •   04", 128, 228, 193, 33, "#3feea1");
    tile(8, "#1f5149");
    text(city ? "MILL CREEK" : brand, 128, 117, 215, 86);
    text(city ? "MAIN  ST" : "NORTH", 128, 204, 188, 72);
    tile(9, "#982316");
    text("24", 128, 167, 208, 171);
    text("HOURS", 128, 224, 194, 48);
    for (let j = 10; j < 16; j++) {
      tile(
        j,
        ["#265350", "#a84a2a", "#675443", "#416489", "#b99746", "#4c6937"][
          j - 10
        ],
      );
      text(
        ["SODA", "OIL", "NUTS", "ICE", "MALT", "TEA"][j - 10],
        128,
        111,
        203,
        85,
      );
      c.fillStyle = "#dfcfab";
      c.fillRect(30, 133, 195, 6);
      c.fillRect(35, 161, 163, 8);
      c.fillRect(35, 181, 171, 7);
      c.fillRect(35, 201, 111, 9);
    }
    c.setTransform(n / 1024, 0, 0, n / 1024, 0, 0);
    for (let i = 0; i < 5200; i++) {
      c.fillStyle = i % 2 ? "#e8c8972d" : "#2e222733";
      c.fillRect(
        random() * 1024,
        random() * 1024,
        1 + 2 * random(),
        random() * 13,
      );
    }
  });
  const boards = new Batch(
    new T.MeshLambertMaterial({
      map: posterAtlas,
      emissiveMap: posterAtlas,
      emissive: night ? 0xc1cee1 : 0x68696b,
    }),
  );
  function board(i, x, y, z, w, h, rot = 0) {
    const g = new T.PlaneGeometry(w, h),
      uv = g.attributes.uv;
    for (let j = 0; j < 4; j++)
      uv.setXY(
        j,
        ((i % 4) + 0.012 + 0.976 * uv.getX(j)) * 0.25,
        1 - (Math.floor(i / 4) + 0.988 - 0.976 * uv.getY(j)) * 0.25,
      );
    boards.put(g, 0xffffff, x, y, z, 0, rot);
  }
  // Painted municipal tank, ladder and triangular trusswork behind the shops.
  if (city)
    for (let dir of [-1, 1]) {
      const x = -12 * dir,
        z = -dir * (Z + 13);
      const steel = 0x665b50;
      for (let side of [-1, 1]) {
        for (let end of [-1, 1])
          hard.cyl(
            steel,
            x + side * 2.5,
            6.5,
            z + end * 2.5,
            0.18,
            15,
            0,
            0,
            0.31,
            7,
          );
        for (let j = 0; j < 3; j++) {
          for (const i of [-1, 1]) {
            hard.box(
              steel,
              x + side * 2.5,
              2 + j * 4,
              z,
              0.122,
              6.32,
              0.125,
              i * 0.898,
            );
            hard.box(
              steel,
              x,
              2 + j * 4,
              z + side * 2.5,
              0.125,
              6.32,
              0.122,
              0,
              0,
              i * 0.898,
            );
          }
          hard.box(steel, x, 4 + j * 4, z + side * 2.5, 5.2, 0.2, 0.17);
          hard.box(steel, x + side * 2.5, 4 + j * 4, z, 0.17, 0.2, 5.2);
        }
      }
      hard.cyl(0x62534b, x, 12.3, z, 4.11, 2.7, 0, 0, 1.3, 24);
      hard.cyl(0xd9c4a3, x, 16.42, z, 4.11, 5.6, 0, 0, 4.11, 24);
      hard.cyl(0x9d4630, x, 19.94, z, 0.26, 1.58, 0, 0, 4.46, 24);
      for (let j of [13.65, 14.42, 18.47, 19.09])
        hard.cyl(0x993f2e, x, j, z, 4.19, 0.24, 0, 0, 4.19, 24);
      hard.cyl(steel, x, 20.71, z, 0.17, 1.29);
      emissive.ball(0xff3322, x, 21.41, z, 0.21, 0.22, 0.21);
      const theta = Math.atan2(-x, -z);
      board(
        0,
        x + Math.sin(theta) * 4.13,
        16.42,
        z + Math.cos(theta) * 4.13,
        3.64,
        3.62,
        theta,
      );
      for (const side of [-1, 1])
        hard.cyl(steel, x - 4.18, 10, z + side * 0.36, 0.05, 19.9);
      for (let q = 0; q < 27; q++)
        hard.box(steel, x - 4.18, 1 + q * 0.71, z, 0.06, 0.07, 0.75);
    }
  for (const b of m.boxes) {
    const { x, z, kind, w, d, h, base: y } = b;
    const k = Math.sign(z),
      face = k === 1 ? 0 : Math.PI;
    if (city && kind === "power" && Math.abs(z) < 10) {
      // The approach lights hang from existing poles. Every fitting clears the street.
      const side = -Math.sign(x);
      hard.box(0x41453e, x + side * 2.84, 6.09, z, 5.86, 0.16, 0.17);
      hard.box(
        0x434b46,
        x + side * 1.64,
        6.65,
        z,
        3.56,
        0.08,
        0.08,
        0,
        0,
        -side * 0.32,
      );
      for (const offset of [3.84, 5.34]) {
        const u = x + side * offset;
        hard.box(0x313635, u, 5.34, z, 0.51, 1.65, 0.42);
        hard.box(0xb58a39, u, 5.33, z, 0.61, 1.48, 0.32);
        for (let i = 0; i < 3; i++) {
          const y = 5.82 - i * 0.49;
          hard.cyl(
            black,
            u,
            y,
            z + k * 0.258,
            0.19,
            0.184,
            Math.PI * 0.5,
            0,
            0.205,
            10,
          );
          const lit = (k > 0 ? 0 : 2) === i;
          (lit ? emissive : hard).cyl(
            lit ? (i === 0 ? 0xff4120 : 0x1fffc8) : 0x272522,
            u,
            y,
            z + k * 0.365,
            0.164,
            0.04,
            Math.PI * 0.5,
            0,
            0.164,
            10,
          );
        }
      }
      board(8, x + side * 1.54, 6.68, z + k * 0.11, 2.22, 1.03, face);
      board(8, x + side * 1.54, 6.68, z - k * 0.11, 2.22, 1.03, face + Math.PI);
      hard.box(black, x + side * 1.54, 6.68, z, 2.32, 1.11, 0.16);
    }
    if (city && kind === "shop") {
      const side = -Math.sign(x),
        edge = x + side * w * 0.5;
      for (const end of [-1, 1]) {
        hard.box(
          0x4c4940,
          edge + side * 0.56,
          2.58,
          z + end * (d * 0.41),
          1.3,
          0.06,
          0.05,
          0,
          0,
          -side * 0.26,
        );
      }
      const count = 17;
      for (let j = 0; j < count; j++) {
        const u = z + ((j - 8) * d * 0.86) / count,
          stripe = j % 2 === 0 ? (x > 0 ? 0x9a392a : 0x2d5858) : 0xc8b78d;
        hard.box(
          stripe,
          edge + side * 0.59,
          2.76,
          u,
          1.31,
          0.09,
          (d * 0.86) / count,
          0,
          0,
          -side * 0.28,
        );
        hard.box(
          stripe,
          edge + side * 1.19,
          2.49,
          u,
          0.085,
          0.21,
          (d * 0.86) / count,
        );
      }
      // Faded brick parapet, cornice and exterior rainwater downpipes.
      hard.box(0xb2a38a, x, 6.49, z, w + 0.28, 0.18, d + 0.25);
      hard.box(0x3e3938, x, 6.58, z, w + 0.21, 0.05, d + 0.22);
      for (let i of [-1, 1])
        hard.cyl(
          0x464847,
          edge + side * 0.135,
          h * 0.5,
          z + i * (d / 2 - 0.21),
          0.063,
          h,
        );
    }
    if (city && kind === "pump") {
      const side = Math.abs(x) < 9 ? 1 : -1;
      hard.box(0x263643, x, 1.71, z, 0.896, 0.095, 0.931);
      for (const a of [-1, 1]) {
        hard.box(0x393b3a, x, 0.83, z + a * 0.405, 0.671, 0.28, 0.035);
        board(0, x, 0.392, z + a * 0.411, 0.45, 0.432, a > 0 ? 0 : Math.PI);
        for (let j = -1; j <= 1; j++)
          hard.box(
            j === 0 ? 0xd5b05d : 0x994928,
            x + j * 0.18,
            0.82,
            z + a * 0.428,
            0.13,
            0.12,
            0.023,
          );
      }
      board(1, x + side * 0.436, 1.28, z, 0.67, 0.68, (side * Math.PI) / 2);
    }
    if (kind === "roof") {
      const arcade = b.arcade,
        ground = y - (arcade ? 3.25 : 3.4),
        edgeZ = d * 0.5 - (arcade ? 0.5 : 0.53);
      const size = w * 0.5 - (arcade ? 0.5 : 0.45);
      for (let sign of [-1, 1]) {
        const az = z + sign * edgeZ;
        const side = sign > 0 ? Math.PI : 0;
        // Illuminated exit sign, door jambs and fire point, mounted inside the actual opening.
        hard.box(0x243832, x, y - 0.431, az, 0.89, 0.344, 0.073);
        board(3, x, y - 0.431, az - sign * 0.044, 0.84, 0.298, side);
        for (const dx of [-1, 1])
          hard.box(
            0x3f413c,
            x + dx * 1.268,
            ground + 1.275,
            az,
            0.109,
            2.55,
            0.091,
          );
        if (arcade) {
          board(
            2,
            x + sign * w * 0.26,
            ground + 1.68,
            az - sign * 0.031,
            1.36,
            1.81,
            side,
          );
          board(
            5,
            x - sign * w * 0.26,
            ground + 1.72,
            az - sign * 0.03,
            1.86,
            1.35,
            side,
          );
        }
        hard.box(
          0x494747,
          x + sign * 1.61,
          ground + 1.34,
          az,
          0.31,
          1.56,
          0.089,
        );
        hard.cyl(
          0xaa2715,
          x + sign * 1.61,
          ground + 0.92,
          az - sign * 0.14,
          0.145,
          0.61,
        );
        hard.cyl(
          0x3b3c3b,
          x + sign * 1.61,
          ground + 1.29,
          az - sign * 0.14,
          0.055,
          0.18,
        );
        board(
          6,
          x + sign * 1.61,
          ground + 1.77,
          az - sign * 0.065,
          0.29,
          0.45,
          side,
        );
        // Counter ceiling rails, acoustic tile seams and utility grilles.
        for (let n = 1; n < size; n++)
          hard.box(
            0x797b75,
            x + n * sign,
            y - 0.012,
            z,
            0.013,
            0.016,
            d - 0.57,
          );
        for (let n = 1; n < edgeZ; n++)
          hard.box(
            0x797b75,
            x,
            y - 0.013,
            z + n * sign,
            w - 0.57,
            0.016,
            0.012,
          );
        hard.box(
          0x7f817c,
          x + sign * size * 0.64,
          y - 0.034,
          z,
          0.86,
          0.07,
          0.78,
        );
        for (let n = -3; n <= 3; n++)
          hard.box(
            black,
            x + sign * size * 0.64 + n * 0.089,
            y - 0.073,
            z,
            0.04,
            0.017,
            0.62,
          );
      }
      if (city) {
        const side = Math.sign(x) * size + x;
        board(
          4,
          side + k * 0.03,
          ground + 1.92,
          z - k * 2.21,
          0.91,
          1.38,
          (k * Math.PI) / 2,
        );
        const ax = x + 5.64 * k;
        hard.box(black, ax, y + 1.61, z + 4.93 * k, 0.11, 3.14, 0.107);
        hard.box(
          black,
          ax - 1.37 * k,
          y + 1.98,
          z + 4.93 * k,
          2.82,
          2.35,
          0.14,
        );
        board(0, ax - 1.37 * k, y + 1.98, z + k * 5.018, 2.69, 2.26, face);
        board(
          1,
          ax - 1.37 * k,
          y + 1.98,
          z - k * 4.843,
          2.69,
          2.26,
          face + Math.PI,
        );
        hard.box(
          black,
          ax - 1.37 * k,
          y + 0.64,
          z + 4.93 * k,
          2.82,
          0.46,
          0.13,
        );
        board(9, ax - 1.37 * k, y + 0.63, z + k * 5.018, 2.72, 0.44, face);
      }
    }
    if (kind === "counter") {
      // Low cash terminal and printer, on the actual counter top.
      const ax = x,
        az = z - k * 0.26;
      hard.box(0x2b3032, ax, y + h + 0.061, az, 0.47, 0.119, 0.41);
      hard.box(tin, ax, y + h + 0.2, az, 0.073, 0.28, 0.09);
      hard.box(0x303134, ax, y + h + 0.35, az, 0.547, 0.38, 0.085);
      for (const side of [-1, 1])
        board(
          7,
          ax,
          y + h + 0.35,
          az + side * 0.048,
          0.498,
          0.33,
          side > 0 ? 0 : Math.PI,
        );
      hard.box(0x333837, ax, y + h + 0.028, az + k * 0.34, 0.47, 0.05, 0.16);
      if (!lite)
        for (let i = -3; i <= 3; i++)
          hard.box(
            ivory,
            ax + i * 0.058,
            y + h + 0.055,
            az + k * 0.34,
            0.032,
            0.008,
            0.13,
          );
      hard.box(
        0xd1c097,
        ax,
        y + h + 0.012,
        z + k * 0.69,
        0.35,
        0.02,
        0.4,
        0,
        0.21,
      );
      hard.box(
        0xa0804b,
        ax,
        y + h + 0.043,
        z + k * 0.69,
        0.025,
        0.018,
        0.262,
        0,
        -0.2,
      );
    }
    if (kind === "truck") {
      const front = z - 3.51 * b.sign;
      for (const j of [-1, 1]) {
        hard.box(
          0x202832,
          x + j * (w * 0.5 - 0.081),
          2.086,
          front,
          0.135,
          0.98,
          0.11,
        );
        for (let k = 0; k < 3; k++)
          hard.box(
            0xcead69,
            x + j * k * 0.403,
            2.721,
            front + 0.14 * b.sign,
            0.192,
            0.094,
            0.08,
          );
        emissive.box(
          0xffd58a,
          x + j * 0.91,
          1.22,
          front - 0.099 * b.sign,
          0.387,
          0.182,
          0.058,
        );
      }
      hard.box(black, x, 0.9, front, 1.22, 0.56, 0.12);
      for (let i = -3; i <= 3; i++)
        hard.box(
          0x848482,
          x,
          0.91 + i * 0.064,
          front - 0.072 * b.sign,
          1.08,
          0.031,
          0.023,
        );
      hard.box(0x333838, x, 0.496, front, 2.61, 0.19, 0.311);
      hard.box(0xd8bc81, x, 0.521, front - 0.17 * b.sign, 0.45, 0.13, 0.038);
      hard.box(black, x, 2.14, front, 0.039, 0.91, 0.063);
    }
  }
  // Silhouettes beyond the play boundary provide heading cues. Each end has
  // the same mass and sight lines as its counterpart.
  for (const dir of [-1, 1]) {
    if (id === 3) {
      const z = -dir * (Z + 6.2),
        x = -dir * 6.5;
      hard.cyl(0xeadaca, x, 6, z, 0.084, 12, 0, 0, 0.14, 9);
      for (let i = 0; i < 6; i++)
        hard.cyl(
          0xd94622,
          x,
          2.1 * i + 0.62,
          z,
          0.153 - i * 0.009,
          1.06,
          0,
          0,
          0.154 - i * 0.009,
          8,
        );
      // Alternating fabric bands and a drooping tail on the runway windsock.
      for (let i = 0; i < 6; i++)
        hard.cyl(
          i % 2 ? ivory : 0xcf481c,
          x + (0.32 + i * 0.64) * dir,
          11.98 - 0.042 * i * i,
          z,
          0.61 - i * 0.06,
          0.689,
          0,
          dir * (Math.PI * 0.5 - 0.084 * i),
          0.54 - i * 0.06,
          12,
        );
      emissive.ball(0xff3922, x, 12.31, z, 0.14, 0.14, 0.14);
      for (let i = -7; i <= 7; i++) {
        const j = dir * (Z + 3.27);
        hard.box(black, i * 2, 0.29, j, 0.065, 0.62, 0.065);
        emissive.box(
          i === 0 ? 0xff3628 : 0xffac34,
          i * 2,
          0.65,
          j,
          0.51,
          0.19,
          0.145,
        );
      }
    }
    if (snow) {
      const z = -dir * (Z + 8.5),
        x = -dir * 12;
      concrete.box(0x95a4ae, x, 2.71, z, 13.3, 5.55, 11.12);
      hard.box(0xf85724, x, 4.88, z, 13.46, 0.92, 11.28);
      hard.cyl(0x52626c, x, 6, z, 5.53, 1.35, 0, 0, 5.79, 26);
      hard.cyl(0xeaeef1, x, 6.62, z, 5.64, 0.19, 0, 0, 5.8, 26);
      const dome = new T.IcosahedronGeometry(5.58, lite ? 2 : 4);
      const point = dome.attributes.position;
      for (let i = 0; i < point.count; i++)
        point.setY(i, Math.max(-0.4, point.getY(i)));
      dome.computeVertexNormals();
      hard.put(dome, 0xcbdcec, x, 6.91, z);
      for (let i of [-1, 1]) {
        const ax = x + i * 6.29;
        hard.cyl(tin, ax, 6.84, z, 0.065, 13.75);
        for (let j = 0; j < 5; j++)
          hard.box(
            0x373f49,
            ax,
            11 + j * 0.55,
            z,
            2.42 - j * 0.33,
            0.078,
            0.077,
          );
        emissive.ball(0xff4916, ax, 13.84, z, 0.15, 0.15, 0.15);
      }
      board(0, x, 2.38, z + dir * 5.575, 3.82, 3.34, dir > 0 ? 0 : Math.PI);
    }
    if (id === 6) {
      const z = dir * 17,
        x = dir * 5;
      for (let i of [-1, 1]) {
        const end = x + i * 2.98;
        hard.cyl(tin, end, 0.067, z + dir * 1.24, 0.087, 0.123, 0, 0, 0.116, 8);
        hard.box(0x959c9e, end, 0.139, z + dir * 1.24, 0.41, 0.053, 0.086);
        const curve = new T.CatmullRomCurve3([
          new T.Vector3(end, 0.139, z + dir * 1.24),
          new T.Vector3(x + i * 2.36, 0.27, z + dir * 1.03),
          new T.Vector3(x + i * 1.84, 0.933, z + dir * 0.57),
        ]);
        hard.put(
          new T.TubeGeometry(curve, 10, 0.024, 5, false),
          0xc2a16a,
          0,
          0,
          0,
        );
      }
      for (const i of [-1, 1]) {
        const tx = x + 1.62 * i;
        hard.box(0x322c23, tx, 0.77, z, 0.12, 0.38, 1.09);
        hard.box(0x987854, tx, 0.941, z, 0.34, 0.065, 1.07);
      }
      // A life ring fixed to the shore-facing end of the hull.
      const ring = new T.TorusGeometry(0.245, 0.064, 7, 24);
      hard.put(ring, 0xec5b20, x - 0.67 * dir, 0.659, z + 0.847 * dir);
      for (const t of [-1, 1]) {
        hard.box(
          ivory,
          x - 0.67 * dir + t * 0.245,
          0.659,
          z + 0.847 * dir,
          0.138,
          0.088,
          0.14,
        );
        hard.box(
          ivory,
          x - 0.67 * dir,
          0.659 + t * 0.245,
          z + 0.847 * dir,
          0.098,
          0.138,
          0.14,
        );
      }
    }
    if (night) {
      const z = dir * (Z + 3.3),
        streak = dir > 0 ? 0xe43e78 : 0x32a4f9;
      hard.box(0x202239, 0, 6.37, z, X * 2 + 13, 1.42, 3.92);
      for (const side of [-1, 1]) {
        concrete.box(0x31304a, side * 8.5, 3.4, z, 1.66, 6.88, 3.17);
        hard.box(0x282a45, side * 8.5, 5.48, z, 4.34, 0.7, 3.66);
        emissive.box(streak, side * 8.5, 3.6, z - dir * 1.62, 0.24, 4.4, 0.08);
      }
      emissive.box(streak, 0, 6.08, z - dir * 2, X * 2 + 10, 0.134, 0.18);
      for (let i = -1; i <= 1; i++) {
        const x = -3 * dir + 9.63 * i;
        hard.box(0x66677e, x, 8.89, z, 9.53, 3.58, 2.86);
        hard.box(0x20243c, x, 9.08, z, 9.55, 1.32, 2.91);
        hard.box(0x111427, x, 10.54, z, 9.62, 0.33, 2.98);
        emissive.box(streak, x, 7.87, z, 9.57, 0.14, 2.98);
        for (let k = 0; k < 7; k++) {
          const u = x - 3.8 + 1.27 * k;
          if (k === 1 || k === 5)
            hard.box(0x282a42, u, 8.73, z, 1.08, 2.95, 3.01);
          emissive.box(
            k % 3 ? 0x87b3c9 : 0x40639a,
            u,
            9.13,
            z,
            0.82,
            0.85,
            3.04,
          );
        }
      }
    }
    if (id === 8) {
      const z = dir * (Z + 5.7),
        x = dir * 6;
      for (let i = 0; i < 5; i++) {
        const level = 3 * i;
        concrete.box(0x746961, x, level, z, 14.1 - i * 0.82, 0.39, 8);
        for (let j = 0; j < 5; j++) {
          if (i + j > 6) continue;
          const cx = x + (j - 2) * 2.49;
          brick.box(
            0x937160,
            cx,
            level + 1.5,
            z - 3.27 * dir,
            0.97,
            3.14,
            0.84,
          );
          brick.box(0x69534b, cx, level + 1.6, z + dir * 1.24, 2.51, 3.1, 0.64);
          if (j === 2 || j === 3)
            emissive.box(
              0xfe6921,
              cx - 0.82,
              level + 0.36,
              z + dir * 0.86,
              0.62,
              0.32,
              0.078,
            );
        }
      }
      for (let j = 0; j < 9; j++) {
        const height = 1.45 + random() * 1.5;
        hard.cyl(
          0x542c1e,
          x - 5 + random() * 6,
          15.15,
          z - 3 * dir,
          0.044,
          height,
          random() * 0.45,
          random() * 0.38,
          0.048,
          5,
        );
      }
    }
  }
  for (const item of stockLabels) board(...item);

  boards.finish(scene, false);
  emissive.finish(scene, false);
}
