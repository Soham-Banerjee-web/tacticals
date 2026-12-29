// Author a skinned field uniform and bake the hand/foot targets into glTF.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { V, G, KitBatch, glovedHand } from "./models.js";
const black = 0x16191e,
  carbon = 0x24282a,
  web = 0x545647,
  camo = 0xfefefe,
  edge = 0x92856b,
  cloth = 0x323d4c,
  amber = 0xe27235,
  gold = 0xc89643,
  metal = 0x555b5a,
  pi = Math.PI;
// Elliptical sections for tailoring, equipment and facial contours.
function shell(b, c, rows, n = 14) {
  const p = [],
    uv = [],
    idx = [];
  rows.forEach(([y, w, d, z = 0], j) => {
    for (let i = 0; i <= n; i++) {
      const a = (i * 2 * pi) / n,
        k = p.length / 3;
      p.push(w * Math.sin(a), y, z + d * Math.cos(a));
      uv.push(i / n, j / (rows.length - 1));
      if (i && j) idx.push(k - n - 2, k - n - 1, k, k - n - 2, k, k - 1);
    }
  });
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  b.put(g, c, 0, 0, 0);
}
function headgear(head, i) {
  const b = new KitBatch();
  if (i === 1) {
    shell(b, web, [
      [0.042, 0.139, 0.161],
      [0.076, 0.147, 0.173],
      [0.144, 0.131, 0.146],
      [0.188, 0.084, 0.101],
      [0.205, 0, 0],
    ]);
    b.box(black, 0, 0.074, -0.128, 0.163, 0.106, 0.065, 0, 0, 0, 0.027);
    b.ball(black, 0, 0.063, -0.151, 0.119, 0.05, 0.041);
    for (const s of [-1, 1]) {
      b.box(
        0xbc552b,
        s * 0.049,
        0.061,
        -0.182,
        0.111,
        0.062,
        0.026,
        0.09,
        s * 0.24,
        s * 0.071,
        0.011,
      );
      b.box(
        0xffb261,
        s * 0.05,
        0.079,
        -0.196,
        0.085,
        0.007,
        0.004,
        0.09,
        s * 0.24,
        s * 0.071,
      );
      b.box(
        0xffdead,
        s * 0.076,
        0.066,
        -0.191,
        0.009,
        0.027,
        0.003,
        0,
        s * 0.24,
        0.25,
      );
    }
    b.box(black, 0, 0.029, -0.199, 0.028, 0.036, 0.009);
    b.box(0xffce8a, 0, 0.087, -0.182, 0.126, 0.004, 0.004);
    b.box(carbon, 0, 0.159, -0.147, 0.058, 0.084, 0.044, -0.27);
    for (const s of [-1, 1]) {
      b.box(web, s * 0.13, 0.05, 0.024, 0.055, 0.143, 0.112, 0, 0, 0, 0.02);
      b.cyl(black, s * 0.158, 0.043, 0.02, 0.051, 0.024, 0, pi / 2);
      b.box(carbon, s * 0.037, 0.2, -0.166, 0.038, 0.09, 0.05, -0.4);
      for (let k = 0; k < 2; k++) {
        let x = s * (0.034 + k * 0.065);
        b.cyl(black, x, 0.237, -0.201, 0.033, 0.117, 1.22);
        b.cyl(metal, x, 0.252, -0.246, 0.035, 0.017, 1.22);
        b.cyl(0x633858, x, 0.259, -0.261, 0.024, 0.008, 1.22);
      }
      b.box(web, s * 0.09, -0.046, -0.093, 0.025, 0.148, 0.017, 0.52);
    }
    b.box(black, 0, -0.022, -0.15, 0.062, 0.073, 0.033, -0.25, 0, 0, 0.014);
    for (let j = 0; j < 4; j++)
      b.box(metal, 0, -0.042 + j * 0.012, -0.17, 0.04, 0.004, 0.006);
  } else if (i === 2) {
    shell(b, carbon, [
      [-0.151, 0.203, 0.17, 0.046],
      [-0.102, 0.173, 0.159, 0.05],
      [0.038, 0.148, 0.152, 0.034],
      [0.139, 0.137, 0.167],
      [0.2, 0.078, 0.107],
      [0.23, 0, 0],
    ]);
    b.ball(black, 0, 0.024, -0.119, 0.112, 0.14, 0.059);
    for (let s of [-1, 1]) {
      b.box(
        0x404249,
        s * 0.072,
        0.127,
        -0.153,
        0.147,
        0.045,
        0.118,
        0.13,
        0,
        -s * 0.21,
        0.016,
      );
      b.box(
        amber,
        s * 0.067,
        0.104,
        -0.205,
        0.128,
        0.006,
        0.006,
        0,
        0,
        -s * 0.21,
      );
      b.box(
        0xff9231,
        s * 0.042,
        0.064,
        -0.174,
        0.076,
        0.014,
        0.017,
        0,
        0,
        s * 0.18,
      );
      for (let j = 0; j < 4; j++)
        b.cyl(
          0x9a9590,
          s * (0.11 + j * 0.009),
          -0.027,
          -0.131 + j * 0.019,
          0.008,
          0.229,
          0.09,
          s * 0.09,
          0.001,
        );
    }
  } else {
    b.ball(gold, 0, 0.03, -0.109, 0.116, 0.102, 0.066);
    b.box(gold, 0, -0.036, -0.125, 0.138, 0.099, 0.085, 0.17, 0, 0, 0.023);
    for (const s of [-1, 1]) {
      b.ball(black, s * 0.054, 0.048, -0.158, 0.045, 0.034, 0.024);
      b.box(
        0xf4bf62,
        s * 0.055,
        0.083,
        -0.164,
        0.094,
        0.017,
        0.021,
        0,
        0,
        s * 0.22,
      );
      b.ball(gold, s * 0.083, -0.002, -0.14, 0.036, 0.023, 0.023);
    }
    b.ball(black, 0, 0.008, -0.177, 0.014, 0.025, 0.009);
    for (let j = -4; j <= 4; j++)
      b.box(
        0xffd574,
        j * 0.012,
        -0.038,
        -0.173 + j * j * 0.0008,
        0.01,
        0.027,
        0.008,
      );
  }
  b.finish(head).name = "Mask" + i;
}
export function operator() {
  const g = G(),
    bones = [],
    geo = [],
    b = new KitBatch();
  g.userData.forwardAxis = "-Z";
  function bone(parent, name, x, y, z, paint) {
    const a = new T.Bone();
    a.name = name;
    a.position.set(x, y, z);
    parent?.add(a);
    const id = bones.push(a) - 1,
      p = a.getWorldPosition(V());
    paint?.();
    for (const part of b.a) {
      part.translate(p.x, p.y, p.z);
      const n = part.attributes.position.count,
        ids = new Uint16Array(n * 4),
        weights = new Float32Array(n * 4);
      for (let j = 0; j < n; j++) {
        ids[4 * j] = id;
        weights[4 * j] = 1;
      }
      part.setAttribute("skinIndex", new T.BufferAttribute(ids, 4));
      part.setAttribute("skinWeight", new T.BufferAttribute(weights, 4));
      geo.push(part);
    }
    b.a = [];
    return a;
  }
  const hips = bone(null, "Hips", 0, 0.915, 0, () => {
    b.ball(camo, 0, 0.014, 0, 0.186, 0.125, 0.13);
    b.cyl(black, 0, 0.077, 0, 0.16, 0.074);
    b.box(edge, 0, 0.075, -0.159, 0.08, 0.047, 0.02);
    for (const s of [-1, 1])
      b.box(web, s * 0.16, 0.027, 0.063, 0.107, 0.134, 0.133, 0, 0, 0, 0.02);
  });
  const spine = bone(hips, "Spine", 0, 0.08, 0, () => {
    shell(b, cloth, [
      [0, 0.136, 0.095],
      [0.157, 0.155, 0.105],
      [0.32, 0.206, 0.126],
      [0.414, 0.222, 0.108],
      [0.47, 0.108, 0.09],
      [0.484, 0.058, 0.06],
    ]);
    shell(b, web, [
      [0.04, 0.16, 0.124],
      [0.096, 0.176, 0.139],
      [0.28, 0.19, 0.157],
      [0.367, 0.161, 0.149],
      [0.411, 0.136, 0.133],
      [0.416, 0, 0],
    ]);
    b.box(web, 0, 0.252, 0.193, 0.328, 0.414, 0.153, 0.04, 0, 0, 0.042);
    b.box(carbon, 0, 0.224, 0.273, 0.24, 0.208, 0.06, 0, 0, 0, 0.024);
    for (let j = 0; j < 5; j++)
      b.box(0x37392d, 0, 0.172 + j * 0.042, -0.153, 0.322, 0.019, 0.015);
    for (let j = -1; j <= 1; j++) {
      b.box(
        web,
        j * 0.105,
        0.167,
        -0.169,
        0.101,
        0.193,
        0.078,
        0.03,
        0,
        0,
        0.014,
      );
      b.box(0x3e4438, j * 0.105, 0.23, -0.201, 0.098, 0.079, 0.029, 0.04);
      b.box(edge, j * 0.105, 0.2, -0.22, 0.025, 0.029, 0.006);
    }
    for (const s of [-1, 1]) {
      b.box(
        carbon,
        s * 0.136,
        0.39,
        -0.093,
        0.069,
        0.187,
        0.064,
        0.55,
        0,
        s * 0.2,
        0.018,
      );
      b.box(
        metal,
        s * 0.133,
        0.361,
        -0.147,
        0.067,
        0.04,
        0.023,
        0,
        0,
        0.16 * s,
      );
      b.cyl(web, s * 0.181, 0.177, -0.08, 0.042, 0.168);
      b.cyl(black, s * 0.181, 0.262, -0.08, 0.038, 0.018);
      b.box(black, s * 0.102, 0.263, 0.286, 0.036, 0.379, 0.033);
    }
    b.cyl(web, 0, 0.493, 0, 0.113, 0.089, 0, 0, 0.149);
    b.box(0xffac3e, 0.036, 0.34, -0.161, 0.083, 0.025, 0.01);
  });
  const head = bone(spine, "Head", 0, 0.566, 0, () => {
    b.ball(black, 0, 0.052, 0, 0.114, 0.16, 0.128);
    shell(b, carbon, [
      [-0.108, 0.061, 0.062, -0.043],
      [-0.059, 0.09, 0.109, -0.037],
      [0.038, 0.106, 0.126, -0.026],
    ]);
  });
  [0, 1, 2].forEach((i) => headgear(head, i));
  const limbs = [-1, 1].map((s) => {
    const side = s === 1 ? "Right" : "Left";
    const thigh = bone(hips, side + "Thigh", s * 0.102, 0, 0, () => {
      shell(b, camo, [
        [-0.448, 0.059, 0.062],
        [-0.376, 0.073, 0.086],
        [-0.345, 0.083, 0.093],
        [-0.311, 0.071, 0.082],
        [-0.25, 0.088, 0.097],
        [-0.132, 0.101, 0.114],
        [-0.038, 0.098, 0.109],
        [0.028, 0.077, 0.09],
      ]);
      b.box(web, s * 0.081, -0.181, 0.014, 0.065, 0.146, 0.145, 0, 0, 0, 0.019);
      b.cyl(carbon, 0, -0.265, 0, 0.093, 0.032);
    });
    const knee = bone(thigh, side + "Knee", 0, -0.411, 0, () => {
      b.ball(carbon, 0, 0, -0.025, 0.083, 0.101, 0.082);
      b.box(web, 0, -0.014, -0.097, 0.117, 0.145, 0.036, 0.08, 0, 0, 0.017);
      shell(b, camo, [
        [-0.373, 0.06, 0.065],
        [-0.304, 0.064, 0.068],
        [-0.287, 0.077, 0.075],
        [-0.25, 0.069, 0.065],
        [-0.145, 0.078, 0.088, 0.011],
        [-0.057, 0.068, 0.075],
        [0, 0.061, 0.065],
      ]);
      b.cyl(black, 0, -0.089, 0, 0.083, 0.026);
    });
    const foot = bone(knee, side + "Boot", 0, -0.408, 0, () => {
      b.cyl(carbon, 0, 0.025, 0, 0.072, 0.149);
      b.box(black, 0, -0.069, -0.051, 0.147, 0.052, 0.276, 0, 0, 0, 0.017);
      b.box(0x423f36, 0, -0.018, -0.061, 0.139, 0.089, 0.248, 0, 0, 0, 0.033);
      for (let j = 0; j < 4; j++)
        b.box(black, 0, 0.028, -0.058 - 0.014 * j, 0.099, 0.012, 0.008);
    });
    const arm = bone(spine, side + "Arm", s * 0.207, 0.411, 0, () => {
      b.ball(cloth, 0, -0.034, 0, 0.084, 0.098, 0.093);
      shell(b, cloth, [
        [-0.32, 0.06, 0.065],
        [-0.274, 0.066, 0.071],
        [-0.251, 0.056, 0.062],
        [-0.219, 0.075, 0.077],
        [-0.139, 0.073, 0.083],
        [-0.044, 0.079, 0.085],
      ]);
      b.box(
        carbon,
        s * 0.047,
        -0.073,
        0,
        0.079,
        0.138,
        0.157,
        0,
        0,
        0.11 * s,
        0.024,
      );
      b.box(web, s * 0.089, -0.069, 0, 0.009, 0.069, 0.097);
      b.box(edge, s * 0.095, -0.066, 0, 0.004, 0.009, 0.077);
    });
    const fore = bone(arm, side + "Elbow", 0, -0.312, 0, () => {
      b.ball(carbon, 0, 0.003, 0, 0.071, 0.076, 0.076);
      shell(b, cloth, [
        [-0.295, 0.046, 0.046],
        [-0.207, 0.059, 0.058],
        [-0.171, 0.071, 0.063],
        [-0.147, 0.062, 0.059],
        [-0.096, 0.078, 0.077],
        [-0.02, 0.062, 0.068],
      ]);
      b.cyl(web, 0, -0.237, 0, 0.062, 0.042);
      b.cyl(carbon, 0, -0.27, 0, 0.056, 0.04);
    });
    const hand = bone(fore, side + "Hand", 0, -0.31, 0, () =>
      glovedHand(b, 0, 0, 0, -s),
    );
    return { s, arm, fore, hand, thigh, knee, foot };
  });
  const skin = new T.SkinnedMesh(mergeGeometries(geo), b.mat);
  skin.name = "FieldKit";
  skin.add(hips);
  g.add(skin);
  g.updateMatrixWorld(true);
  skin.bind(new T.Skeleton(bones));
  function world(j, q) {
    j.quaternion.copy(
      j.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(q),
    );
  }
  function chain(a, b, c, end, pole) {
    const start = a.getWorldPosition(V()),
      axis = end.clone().sub(start),
      l1 = -b.position.y,
      l2 = -c.position.y;
    const length = T.MathUtils.clamp(axis.length(), 0.02, l1 + l2 - 0.0001);
    axis.normalize();
    const along = (l1 * l1 - l2 * l2 + length * length) / (2 * length);
    const bend = pole
      .addScaledVector(axis, -axis.dot(pole))
      .normalize()
      .multiplyScalar(Math.sqrt(Math.max(0, l1 * l1 - along * along)));
    const turn = (v) =>
      new T.Quaternion().setFromUnitVectors(V(0, -1, 0), v.normalize());
    world(a, turn(axis.clone().multiplyScalar(along).add(bend)));
    world(b, turn(axis.multiplyScalar(length - along).sub(bend)));
    world(c, new T.Quaternion());
  }
  const clips = [];
  for (const [name, duration, stride] of [
    ["Idle", 3, 0],
    ["Walk", 0.83, 0.25],
    ["Run", 0.63, 0.32],
    ["Sprint", 0.48, 0.38],
    ["Shoot", 0.2, 0],
    ["Reload", 2, 0],
    ["Crouch", 1, 0.15],
    ["Crawl", 1.3, 0.135],
    ["Slide", 0.68, 0],
    ["Jump", 0.74, 0],
  ]) {
    const keys = [],
      values = bones.map(() => []),
      pos = [];
    for (let f = 0; f <= 24; f++) {
      const t = f / 24,
        u = 2 * pi * t,
        wave = Math.sin(u),
        hop = Math.sin(t * pi),
        crawl = name === "Crawl",
        slide = name === "Slide",
        duck = name === "Crouch",
        jump = name === "Jump",
        reload = name === "Reload" ? hop : 0;
      const y = crawl
        ? 0.184
        : slide
          ? 0.33
          : duck
            ? 0.49
            : 0.891 -
              (stride ? 0.044 : 0) +
              (stride ? 0.024 * Math.cos(2 * u) : 0.004 * wave);
      hips.position.set(
        0.017 * stride * wave,
        y,
        crawl ? 0.57 : slide ? 0.29 : 0,
      );
      spine.rotation.set(
        crawl ? -1.48 : slide ? 0.3 : duck ? -0.33 : -0.105 - 0.34 * stride,
        0.19 * stride * wave,
        0,
      );
      head.rotation.set(crawl ? 0.95 : -spine.rotation.x, 0, 0);
      for (const { s, arm, fore, hand, thigh, knee, foot } of limbs) {
        const lift = Math.max(0, s * Math.cos(u)) * stride;
        const heel = V(
          0.118 * s,
          0.095 + lift * 0.57 + (jump ? hop * (0.21 + 0.095 * s) : 0),
          s * (wave * stride + 0.084),
        );
        if (crawl)
          heel.set(s * 0.257, 0.094 + lift * 0.25, 1.31 + s * wave * 0.08);
        if (slide) heel.set(s * 0.166, 0.096, -0.388 + s * 0.104);
        chain(
          thigh,
          knee,
          foot,
          heel,
          crawl ? V(s, 0.04, 0.1) : V(0.14 * s, 0, -1),
        );
        if (crawl)
          world(foot, new T.Quaternion().setFromAxisAngle(V(1, 0, 0), -1.49));
        const grip = V(
          0.12,
          y + 0.394 + 0.013 * wave,
          -0.329 + (name === "Shoot" ? 0.076 * hop : 0),
        );
        if (crawl) grip.set(0.131, 0.267, -0.421 + wave * 0.057);
        if (slide) grip.set(0.132, 0.582, -0.263);
        grip.y -= reload * 0.087;
        if (s < 0)
          grip.add(
            V(
              -0.083 - reload * 0.086,
              0.038 - reload * 0.239,
              -0.284 + reload * 0.19,
            ),
          );
        chain(arm, fore, hand, grip, V(s * 0.67, -1, 0.34));
      }
      keys.push(t * duration);
      pos.push(...hips.position.toArray());
      bones.forEach((b, i) => values[i].push(...b.quaternion.toArray()));
    }
    clips.push(
      new T.AnimationClip(name, duration, [
        new T.VectorKeyframeTrack("Hips.position", keys, pos),
        ...bones.map(
          (b, i) =>
            new T.QuaternionKeyframeTrack(
              b.name + ".quaternion",
              keys,
              values[i],
            ),
        ),
      ]),
    );
  }
  g.traverse((o) => {
    if (o.isBone) o.quaternion.identity();
  });
  hips.position.set(0, 0.915, 0);
  g.updateMatrixWorld(true);
  return { g, clips };
}
