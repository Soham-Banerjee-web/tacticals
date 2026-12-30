import { lakeWaves, wreckPlumes } from "./weather.js";
import * as T from "three";
import boat from "./lake.json";
import panels from "./cyber.json";
import wreck from "./postwar.json";
import { mesh } from "./models.js";
// Object-space, 16 bit positions and indices. Original GLB materials are replaced for night and weather.
function prop(s, data, b, tint, glow = 0) {
  const [v, c, f] = data.map(
    (a) => Uint8Array.from(atob(a), (x) => x.charCodeAt(0)).buffer,
  );
  const g = new T.BufferGeometry();
  g.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      Array.from(new Uint16Array(v), (x) => x / 65535),
      3,
    ),
  );
  g.setIndex(new T.BufferAttribute(new Uint16Array(f), 1));
  g.translate(-0.5, 0, -0.5)
    .rotateY(Math.PI / 2)
    .scale(b.w, b.h, b.d);
  g.computeVertexNormals();
  const o = mesh(
    s,
    g,
    new T.MeshStandardMaterial({
      color: tint,
      roughness: 0.6,
      metalness: 0.35,
      side: T.DoubleSide,
      emissive: glow,
    }),
  );
  o.position.set(b.x, b.base, b.z);
  o.castShadow = o.receiveShadow = true;
}
export function field(
  s,
  m,
  hard,
  brick,
  concrete,
  sun,
  dome,
  rand,
  signboard,
  glass,
) {
  const { id, X, Z } = m,
    ice = id === 5,
    night = id === 7;
  if (id < 5) return () => {};
  const band = [0xef5624, 0x236458, 0x08bada, 0x823920][id - 5];
  if (ice || night) {
    sun.color.set(night ? 0x84adff : 0xcadfff);
    sun.intensity = night ? 1.85 : 2.3;
    dome.material.color.set(night ? 0x272752 : 0xd7edff);
    s.fog = new T.FogExp2(night ? 0x212048 : 0xc8dfea, night ? 0.022 : 0.016);
    if (night) s.children.find((o) => o.isHemisphereLight).intensity = 1.05;
  }
  for (const b of m.boxes) {
    const { x, z, w, d, h, kind, base: y } = b;
    if (kind === "boat" || kind === "wreck")
      prop(
        s,
        kind === "boat" ? boat : wreck,
        b,
        kind === "boat" ? 0x885534 : 0x824033,
      );
    if (["lab", "roof", "ruin"].includes(kind) && !b.arcade) {
      const mat = kind === "ruin" ? brick : concrete;
      mat.box(ice ? 0xffffff : 0xacb0b2, x, y + h / 2, z, w, h, d);
      if (kind === "lab") {
        for (const dy of [0.22, 2.84])
          hard.box(band, x, dy, z, w + 0.04, 0.27, d + 0.04);
        if (d > w)
          for (const k of [-1, 0, 1]) {
            hard.box(0x1c3040, x, 1.82, z + k * 2.45, w + 0.045, 1.38, 2.12);
            glass.box(0x567987, x, 1.83, z + k * 2.45, w + 0.052, 1.19, 1.95);
            hard.box(0x24282e, x, 1.83, z + k * 2.45, w + 0.07, 1.23, 0.07);
          }
      }
      if (kind === "roof") {
        hard.box(
          ice ? 0xecffff : 0x40484e,
          x,
          y + 0.33,
          z,
          w + 0.15,
          0.14,
          d + 0.15,
        );

        for (const sign of [-1, 1])
          signboard(
            ["POLAR LAB  //  07", "LAKEWATCH", "NEXUS  24", "TRANSIT"][id - 5],
            x,
            3.03,
            z + 4.62 * sign,
            3.98,
            0.64,
            sign,
            night ? "#236087" : "#813519",
          );
      }
      if (kind === "ruin")
        for (let j = 0; j < 12; j++)
          brick.box(
            0x86675a,
            x + (w > 1 ? ((j - 5.5) * w) / 12 : 0),
            h,
            z + (d > 1 ? ((j - 5.5) * d) / 12 : 0),
            w > 1 ? w / 12 : w,
            rand() * 1.3,
            d > 1 ? d / 12 : d,
          );
    }
    if (kind === "tower") {
      hard.box(0x1b2039, x, h / 2, z, w, h, d);
      for (let i = 1; i < h; i += 2) {
        hard.box(i % 3 ? 0x539ada : 0xde47ad, x, i, z, w + 0.1, 0.43, d + 0.1);
        for (let j = -2; j <= 2; j++)
          hard.box(0x1a2130, x + (j * w) / 5, i, z, 0.42, 0.51, d + 0.13);
      }
      prop(
        s,
        panels,
        { ...b, w: w + 0.5, d: d + 0.5, h: 9, base: 5 },
        0x452945,
        0xff2681,
      );
      const light = new T.PointLight(z > 0 ? 0xff218a : 0x00cfff, 65, 14);
      light.position.set(x - (Math.sign(x) * w) / 2, 3, z);
      s.add(light);
    }
  }
  if (ice || id === 6) {
    for (let j = 0; j < 37; j++) {
      const a = (j * 6.283) / 37,
        ht = 12 + rand() * 34;
      const g = new T.ConeGeometry(21, ht, 12, 6);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++)
        p.setY(i, p.getY(i) + Math.sin(p.getX(i) * 2 + p.getZ(i)) * 2);
      g.computeVertexNormals();
      hard.put(
        g,
        ice ? 0xdfedff : 0x6b8178,
        Math.cos(a) * 83,
        ht * 0.4,
        Math.sin(a) * 83,
      );
    }
  }
  if (id === 6) {
    const water = mesh(
      s,
      new T.PlaneGeometry(220, 220),
      new T.MeshStandardMaterial({
        color: 0x244338,
        roughness: 0.26,
        metalness: 0.09,
      }),
    );
    water.receiveShadow = true;
    water.rotation.x = -Math.PI / 2;
    water.position.y = -0.018;
    return lakeWaves(water.material);
  }
  if (id === 8) return wreckPlumes(s, m.boxes);
  if (!ice && !night) return () => {};
  const pts = new Float32Array(1500 * 3);
  for (let i = 0; i < pts.length; i += 3)
    pts.set([(rand() - 0.5) * X * 2, rand() * 15, (rand() - 0.5) * Z * 2], i);
  const a = new T.BufferAttribute(pts, 3);
  const flakes = new T.Points(
    new T.BufferGeometry().setAttribute("position", a),
    new T.PointsMaterial({
      size: ice ? 0.087 : 0.04,
      color: ice ? 0xffffff : 0x7bc9ff,
      transparent: true,
      opacity: 0.69,
      depthWrite: false,
    }),
  );
  s.add(flakes);
  let last = 0;
  return (time) => {
    const dt = Math.min(0.1, Math.max(0, time - last));
    last = time;
    for (let i = 0; i < pts.length; i += 3) {
      pts[i + 1] = (15 + pts[i + 1] - dt * (ice ? 1.72 : 10)) % 15;
      pts[i] += dt * 0.5 * Math.sin(time + i);
    }
    a.needsUpdate = true;
  };
}
