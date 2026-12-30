// These landmarks and the forest relief are shared by rendering and the match simulation.
export function verge(x, z) {
  const t = Math.min(1, Math.max(0, (Math.abs(x) - 5) / 10));
  return (
    t *
    t *
    (3 - 2 * t) *
    Math.min(1, Math.max(0, (37 - Math.abs(z)) * 0.2)) *
    Math.min(1, Math.max(0, (32 - Math.abs(x)) * 0.25))
  );
}
// Level the ranger stations with a smooth apron on both sides of the road.
export function ridge(x, z) {
  const natural = relief(x, z);
  const sign = x < 0 ? 1 : -1,
    dx = Math.abs(x + 15 * sign) - 4.2,
    dz = Math.abs(z - 9 * sign) - 3.8;
  if (dx >= 4 || dz >= 4) return natural;
  const t = Math.min(1, Math.max(0, Math.max(dx, dz) / 4));
  return (
    natural +
    (relief(-15 * sign, 9 * sign) - natural) * (1 - t * t * (3 - 2 * t))
  );
}
function relief(x, z) {
  return (
    verge(x, z) *
    (0.84 + 0.53 * Math.cos(z * 0.173) + 0.36 * Math.sin(0.28 * x + 0.12 * z))
  );
}
export function districts(id, block, boxes, X, Z) {
  const forest = id === 3;
  function place(kind, x, z, w, d, h, props = {}) {
    block(x, z, w, d, h, kind, forest ? ridge(x, z) : 0);
    Object.assign(boxes.at(-1), props);
  }
  // Two opposite doors, a street entrance and an actual firing aperture.
  // Lintels and shelves participate in ballistics and overhead collision.
  function arcade(x, z, w, d, sign) {
    const y = forest ? ridge(x, z) : 0,
      h = 3.25;
    function piece(kind, dx, dz, width, depth, height, dy = 0) {
      block(x + sign * dx, z + sign * dz, width, depth, height, kind, y + dy);
      Object.assign(boxes.at(-1), { sign, arcade: true });
    }
    const door = 2.45;
    for (const k of [-1, 1]) {
      const front = k * (d / 2 - 0.15);
      for (const i of [-1, 1])
        piece("alcove", (i * (w + door)) / 4, front, (w - door) / 2, 0.3, h);
      piece("alcove", 0, front, door, 0.3, h - 2.55, 2.55);
      const side = k * (w / 2 - 0.15),
        opening = k === 1 ? door : 3.2;
      for (const i of [-1, 1])
        piece(
          "alcove",
          side,
          (i * (d - 0.6 + opening)) / 4,
          0.3,
          (d - 0.6 - opening) / 2,
          h,
        );
      piece("alcove", side, 0, 0.3, opening, h - 2.55, 2.55);
      if (k < 0) piece("alcove", side, 0, 0.3, opening, 0.98);
    }
    piece("roof", 0, 0, w + 0.36, d + 0.36, 0.28, h);
    piece(
      "counter",
      -w * 0.27,
      -d * 0.21,
      forest ? 0.8 : 1.1,
      forest ? 1.7 : 3,
      1.05,
    );
    piece("shelf", w / 2 - 0.7, -d * 0.29, 0.72, forest ? 1.24 : 2.25, 2.18);
    if (!forest) {
      piece("shelf", -w / 2 + 0.7, d * 0.31, 0.72, 2.4, 2.18);
      piece("counter", w * 0.22, d * 0.23, 1.12, 2.31, 1.05);
      piece("awning", 0, d / 2 + 1.6, w + 0.3, 3.14, 0.29, 2.96);
      for (const i of [-1, 1])
        piece("awning", i * (w / 2 - 0.48), d / 2 + 2.83, 0.14, 0.14, 2.96);
    }
  }
  function car(x, z, sign, across = false) {
    place("prop", x, z, across ? 4.7 : 2.08, across ? 2.08 : 4.7, 1.67, {
      key: "vehicle",
      sign,
      side: !across,
    });
  }
  for (const s of [-1, 1]) {
    const add = (kind, x, z, w, d, h) =>
      place(kind, x * s, z * s, w, d, h, { sign: s });
    if (id >= 5) {
      const x = [12, 16, 10, 14][id - 5],
        z = [13, 8, 15, 11][id - 5];
      // Through-buildings with two open portals and independent roof collision.
      for (const k of [-1, 1]) {
        add("lab", x + k * 4, z, 0.36, 9, 3.4);
        for (const u of [-1, 1])
          add("lab", x + u * 2.64, z + k * 4.4, 2.78, 0.32, 3.4);
      }
      block(s * x, s * z, 8.5, 9.5, 0.28, "roof", 3.4);
      add("desk", x + 2.8, z, 1.6, 3, 1.03);
      add("shelf", x - 3.39, z - 1.65, 0.72, 2.35, 2.18);
      add("counter", x - 2.27, z + 1.7, 1.02, 2.1, 1.05);
      add("barrierLine", id === 7 ? -1.5 : -3, z + 4, 4, 0.55, 1.05);
      add("barrierLine", id === 7 ? 5.6 : x, -4, 4, 0.55, 1.05);
      add("power", -5, -z, 0.33, 0.33, 9);
      if (id === 5) {
        add("hut", -17, 15, 8, 6, 3.8);
        add("stone", 6, 4, 3, 2.2, 1.8);
        add("stone", -20, 5, 4, 3, 2);
        car(2 * s, -11 * s, s);
      } else if (id === 6) {
        add("boat", 5, 17, 5, 1.7, 1.18);
        add("logpile", -10, 9, 4, 1.6, 1.36);
        for (const [a, b] of [
          [7, 4],
          [21, 18],
          [25, 9],
          [23, -5],
          [-13, 20],
          [-7, 24],
          [-21, 14],
          [-7, 7],
        ])
          add("pine", a, b, 0.7, 0.7, 15);
        add("stone", 16, -15, 5, 3, 1.9);
      } else if (id === 7) {
        add("tower", -14, 8, 11, 9, 22);
        add("tower", 19, 19, 6, 10, 16);
        add("truck", -6, 18, 2.65, 7, 3.35);
        car(3 * s, 6 * s, s);
      } else {
        add("wreck", -3, 7, 4.6, 2.1, 1.45);
        add("wreck", 10, -19, 4.6, 2.1, 1.45);
        add("ruin", -13, 15, 7, 1, 4);
        add("ruin", 7, 5, 1, 6, 3);
        add("shop", -20, 6, 8, 7, 7);
        add("stone", -5, 22, 3, 2, 1.45);
      }
      continue;
    }
    if (forest) {
      arcade(-15 * s, 9 * s, 7.6, 6.6, s);
      add("hut", 21, -24, 8.2, 5.8, 4.1);
      add("logpile", -11, -15, 4, 1.6, 1.36);
      add("logpile", 22, 4, 4, 1.6, 1.36);
      for (const [x, z, r, h] of [
        [-27, 23, 3.5, 2.1],
        [-25, -9, 4, 2.7],
        [-8, 2, 2.85, 1.58],
        [11, 22, 3.3, 1.75],
        [-4.7, 31, 2, 1.25],
        [29, 14, 2, 1.4],
        [2, 9, 1.85, 1.05],
      ]) {
        add("stone", x, z, r, r * 0.79, h);
      }
      for (const [x, z, r] of [
        [-28, 32, 1],
        [-17, 31, 0.7],
        [-10, 27, 0.89],
        [-6, 21, 0.58],
        [-23, 16, 0.91],
        [-27, 18, 0.62],
        [-24, 4, 0.72],
        [-9, 9, 0.56],
        [-5, 14, 0.62],
        [-17, -2, 0.7],
        [29, 29, 0.77],
        [19, 27, 0.92],
        [15, 17, 0.75],
        [25, 19, 0.61],
        [9, 12, 0.87],
        [11, 7, 0.49],
        [29, 5, 0.85],
        [10, -6, 0.89],
        [7, 2, 0.75],
        [4.4, 26, 0.8],
        [5, 18, 0.48],
        [-4, 5, 0.79],
        [-27, -15, 0.69],
        [-31, 23, 0.64],
        [-15, -19, 0.72],
      ]) {
        add("pine", x, z, r, r, 15 + 4 * r);
      }
      car(-2.2 * s, 17 * s, s);
      add("barrierLine", 2.8, -4, 4, 0.65, 1.03);
      add("power", 4, 33, 0.31, 0.31, 9);
      add("power", 4, 11, 0.31, 0.31, 9);
    } else {
      arcade(-14 * s, 6 * s, 12, 10, s);
      add("shop", 14, 17, 11, 8, 6.9);
      add("shed", -18, 22, 7, 5, 3.2);
      add("shop", 21, 5, 7, 8, 7.1);
      add("pump", -7, 14, 0.9, 1.1, 1.64);
      add("pump", -11, 14, 0.9, 1.1, 1.64);
      add("power", 5.7, 9, 0.33, 0.33, 9);
      add("power", 5.7, 25, 0.33, 0.33, 9);
      add("barrierLine", -1.6, 16, 3.4, 0.58, 1.06);
      add("barrierLine", 13, 9, 5, 0.58, 1.1);
      add("truck", -11, -4, 2.65, 7, 3.35);
      add("pine", 13, 26, 0.7, 0.7, 14);
      add("pine", 22, 14, 0.72, 0.72, 12);
      add("pine", -23, 5, 0.68, 0.68, 13);
      car(2.7 * s, 6 * s, s);
      car(-20 * s, 16 * s, s, true);
    }
  }
}
