import * as T from "three";
import { floor } from "./sim.js";
import { inlet } from "./surface.js";

// Sub-decimetre surface features are visual only: never obstruct a navigation
// cell, doorway or projectile. Use the same heightfield as the simulation.
const palettes = {
  3: [0x514b3c, 0x77705a, 0x6a7055], // Pine Ridge: shale and leaf litter
  4: [0x59554a, 0x857867, 0x68594b], // Mill Creek: chipped concrete and gravel
  5: [0xacbac4, 0xd4e1e4, 0x778893], // Arctic: ice and wind-scoured rock
  6: [0x534c3e, 0x7d7664, 0x787653], // Lakewatch: pebbles and silt
  7: [0x414951, 0x67727b, 0x514950], // Neon: asphalt and masonry chips
  8: [0x65574c, 0x998376, 0x544d46], // Ash: brick and ash
};
export function surfaceLayout(m, lite = false) {
  let seed = 7191 + m.id * 233;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const colors = palettes[m.id] || palettes[4],
    entries = [];
  const limit = lite ? 420 : 1240;
  // Bias toward building edges, but leave the foundation, stairs and interior clear.
  const walls = m.boxes.filter(
    (b) => b.h > 0.7 && b.kind !== "roof" && b.base < 0.2,
  );
  for (let i = 0; i < limit * 3 && entries.length < limit; i++) {
    let x = (rand() * 2 - 1) * (m.X - 1.6),
      z = (rand() * 2 - 1) * (m.Z - 1.6);
    if (i % 2 === 0 && walls.length) {
      const b = walls[Math.floor(rand() * walls.length)],
        side = rand() < 0.5 ? -1 : 1;
      if (rand() < 0.5) {
        x = b.x + side * (b.w * 0.5 + 0.22 + rand() * 0.95);
        z = b.z + (rand() - 0.5) * b.d;
      } else {
        z = b.z + side * (b.d * 0.5 + 0.22 + rand() * 0.95);
        x = b.x + (rand() - 0.5) * b.w;
      }
    }
    if (
      Math.abs(x) > m.X - 1 ||
      Math.abs(z) > m.Z - 1 ||
      (m.id === 6 && inlet(x, z) < 1.12)
    )
      continue;
    if (m.spawns.some(([sx, sz]) => Math.hypot(sx - x, sz - z) < 1.7)) continue;
    if (
      m.boxes.some(
        (b) =>
          Math.abs(x - b.x) < b.w * 0.5 + 0.13 &&
          Math.abs(z - b.z) < b.d * 0.5 + 0.13,
      )
    )
      continue;
    const y = floor(m, x, z),
      w = 0.032 + rand() * 0.105,
      h = 0.015 + rand() * 0.045;
    entries.push({
      x,
      y: y + h * 0.19,
      z,
      w,
      h,
      d: w * (0.45 + rand() * 0.7),
      angle: rand() * Math.PI * 2,
      color: colors[Math.floor(rand() * colors.length)],
    });
  }
  return entries;
}
export function surfaceDetail(scene, m, lite) {
  const points = surfaceLayout(m, lite);
  if (!points.length) return;
  const mesh = new T.InstancedMesh(
      new T.IcosahedronGeometry(1, 0),
      new T.MeshStandardMaterial({
        roughness: m.id === 5 ? 0.63 : 0.94,
        metalness: 0,
      }),
      points.length,
    ),
    obj = new T.Object3D(),
    color = new T.Color();
  mesh.name = "Weathered surface fragments";
  points.forEach((p, i) => {
    obj.position.set(p.x, p.y, p.z);
    obj.scale.set(p.w, p.h, p.d);
    obj.rotation.set(0.16, p.angle, 0.1);
    obj.updateMatrix();
    mesh.setMatrixAt(i, obj.matrix);
    mesh.setColorAt(i, color.setHex(p.color));
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.instanceColor.needsUpdate = true;
  mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  scene.add(mesh);
}
