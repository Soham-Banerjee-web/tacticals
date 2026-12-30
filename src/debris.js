import * as T from "three";
import { V, tex } from "./models.js";
import { cast, ground } from "./sim.js";
const R = Math.random;
export function scatter(scene, map, rand) {
  const style = [0x827969, 0x837c77, 0xb69c79, 0x645e4d, 0x585453][map.id];
  const rock = new T.DodecahedronGeometry(1, 0);
  const blades = [];
  for (let i = 0; i < 10; i++) {
    const t = i * 2.4,
      x = 0.048 * Math.sin(t),
      z = 0.048 * Math.cos(t);
    blades.push(
      x - z * 0.25,
      0,
      z + x * 0.25,
      x + z * 0.25,
      0,
      z - x * 0.25,
      x * 2.2,
      0.11 + 0.1 * rand(),
      z * 2.2,
    );
  }
  const grass = new T.BufferGeometry();
  grass.setAttribute("position", new T.Float32BufferAttribute(blades, 3));
  grass.computeVertexNormals();
  for (const [name, geo, color, limit] of [
    ["Rubble", rock, style, 145],
    ["Tufts", grass, map.id === 2 ? 0xa78a46 : 0x627237, map.id === 1 ? 0 : 95],
  ]) {
    if (!limit) {
      geo.dispose();
      continue;
    }
    const m = new T.InstancedMesh(
      geo,
      new T.MeshLambertMaterial({ color, side: T.DoubleSide }),
      limit,
    );
    m.name = name;
    m.count = 0;
    const obj = new T.Object3D(),
      shade = new T.Color();
    for (let i = 0; i < limit * 6 && m.count < limit; i++) {
      const b = map.boxes[Math.floor(rand() * map.boxes.length)],
        x = b.x + (rand() - 0.5) * (b.w + 1.9),
        z = b.z + (rand() - 0.5) * (b.d + 1.9);
      if (
        Math.abs(x) > map.X - 0.2 ||
        Math.abs(z) > map.Z - 0.2 ||
        (map.id === 2 && Math.abs(x) < 4.25) ||
        map.spawns.some(([a, c]) => Math.hypot(a - x, c - z) < 1.5)
      )
        continue;
      const y = ground(map, x, z);
      if (y > 0) continue;
      obj.position.set(x, y + 0.002, z);
      obj.rotation.y = rand() * 6.28;
      if (geo === rock)
        obj.scale.set(
          0.025 + 0.1 * rand(),
          0.013 + 0.03 * rand(),
          0.02 + 0.06 * rand(),
        );
      else obj.scale.setScalar(0.5 + rand());
      obj.updateMatrix();
      m.setMatrixAt(m.count, obj.matrix);
      m.setColorAt(m.count++, shade.setScalar(0.48 + rand() * 0.75));
    }
    m.receiveShadow = true;
    scene.add(m);
  }
}
// Fixed storage and one draw per effect, even during a full-auto burst.
function bucket(scene, name, geo, material, max) {
  const m = new T.InstancedMesh(geo, material, max);
  m.name = name;
  m.count = 0;
  m.frustumCulled = false;
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(m);
  const entries = [];
  return {
    m,
    entries,
    push(item) {
      if (entries.length === max) entries.shift();
      entries.push(item);
    },
    tick(dt, update) {
      let n = 0;
      for (const a of entries) {
        if ((a.life -= dt) <= 0) continue;
        update(a, dt);
        a.o.updateMatrix();
        m.setMatrixAt(n, a.o.matrix);
        entries[n++] = a;
      }
      entries.length = n;
      m.count = n;
      m.visible = n > 0;
      if (n) {
        m.instanceMatrix.clearUpdateRanges();
        m.instanceMatrix.addUpdateRange(0, n * 16);
        m.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
export class Traces {
  constructor(scene, map, stain) {
    this.map = map;
    this.decals = bucket(
      scene,
      "Splatter",
      new T.PlaneGeometry(1, 1),
      stain,
      64,
    );
    this.brass = bucket(
      scene,
      "Casings",
      new T.CylinderGeometry(0.006, 0.0065, 0.031, 7),
      new T.MeshStandardMaterial({
        color: 0xe6af52,
        roughness: 0.31,
        metalness: 0.74,
      }),
      100,
    );
    const fog = tex(64, (c) => {
      const g = c.createRadialGradient(32, 32, 1, 32, 32, 32);
      g.addColorStop(0, "#94120bc0");
      g.addColorStop(0.44, "#83060460");
      g.addColorStop(1, "#60000000");
      c.fillStyle = g;
      c.fillRect(0, 0, 64, 64);
    });
    const smoke = tex(64, (c) => {
      const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, "#dbd5c673");
      g.addColorStop(0.5, "#c2bfba42");
      g.addColorStop(1, "#94928f00");
      c.fillStyle = g;
      c.fillRect(0, 0, 64, 64);
    });
    this.smoke = bucket(
      scene,
      "Smoke",
      new T.PlaneGeometry(1, 1),
      new T.MeshBasicMaterial({
        map: smoke,
        transparent: true,
        depthWrite: false,
      }),
      72,
    );
    this.mist = bucket(
      scene,
      "ImpactMist",
      new T.PlaneGeometry(1, 1),
      new T.MeshBasicMaterial({
        map: fog,
        transparent: true,
        depthWrite: false,
      }),
      64,
    );
  }
  eject(p, origin) {
    const o = new T.Object3D(),
      x = Math.cos(p.yaw),
      z = Math.sin(p.yaw);
    o.position.copy(origin).addScaledVector(V(x, 0, z), 0.19);
    o.position.y -= 0.1;
    this.brass.push({
      o,
      v: V(1.8 * x + R() * 0.2, 1.2 + R(), 1.8 * z + R() * 0.2),
      life: 2 + R(),
      spin: 15 + R() * 15,
    });
  }
  hit(pos, d) {
    for (let i = 0; i < 4; i++) {
      const o = new T.Object3D();
      o.position.copy(pos);
      this.mist.push({
        o,
        life: 0.22,
        v: d
          .clone()
          .multiplyScalar(i === 0 ? -1 : 1.4)
          .add(V(R() - 0.5, R() - 0.2, R() - 0.5)),
      });
    }
    // Project onto the nearest surface along the impact, then try below.
    for (const dir of [d, V(0, -1, 0)]) {
      const h = cast(this.map, pos, dir, 3.2);
      if (
        h.t < 0.002 ||
        h.t >= 3.2 ||
        h.box?.kind === "edge" ||
        h.point.y < -0.05
      )
        continue;
      const o = new T.Object3D(),
        normal = V();
      normal[h.axis] = -Math.sign(dir[h.axis]);
      let size = 0.3 + R() * 0.36;
      if (h.box) {
        const b = h.box;
        for (const [key, center, span] of [
          ["x", b.x, b.w],
          ["y", b.base + b.h * 0.5, b.h],
          ["z", b.z, b.d],
        ]) {
          if (key !== h.axis)
            size = Math.min(
              size,
              1.4 * (span * 0.5 - Math.abs(h.point[key] - center)),
            );
        }
      }
      if (size < 0.05) continue;
      o.position.copy(h.point).addScaledVector(normal, 0.006);
      o.quaternion.setFromUnitVectors(V(0, 0, 1), normal);
      o.rotateZ(R() * 6.28);
      this.decals.push({ o, size, life: 7 });
      break;
    }
  }
  puff(pos, size) {
    for (let j = 0; j < 3; j++) {
      const o = new T.Object3D();
      o.position.copy(pos);
      this.smoke.push({
        o,
        size,
        v: V(R() * 0.55 - 0.27, 0.27 + R() * 0.4, R() * 0.45 - 0.22),
        life: 0.48,
      });
    }
  }
  tick(dt, camera) {
    this.smoke.tick(dt, ({ o, size, v, life }) => {
      o.position.addScaledVector(v, dt);
      o.quaternion.copy(camera.quaternion);
      o.scale.setScalar(size * Math.sin((3.14 * life) / 0.53));
    });
    this.decals.tick(dt, (a) =>
      a.o.scale.setScalar(a.size * Math.min(1, a.life * 2)),
    );
    this.mist.tick(dt, ({ o, v, life }) => {
      o.position.addScaledVector(v, dt);
      o.quaternion.copy(camera.quaternion);
      o.scale.setScalar(0.36 * Math.sin((Math.PI * life) / 0.23));
    });
    this.brass.tick(dt, ({ o, v, spin, life }) => {
      o.scale.setScalar(Math.min(1, life * 3));
      if (!v.lengthSq()) return;
      const prev = o.position.y;
      o.position.addScaledVector(v, dt);
      v.y -= 9.81 * dt;
      o.rotation.x += dt * spin;
      o.rotation.z += dt * spin * 0.67;
      const y =
        ground(this.map, o.position.x, o.position.z, prev + 0.01) + 0.007;
      if (o.position.y < y) {
        o.position.y = y;
        v.multiplyScalar(0.42);
        v.y *= -0.6;
        if (v.y < 0.5) {
          v.setScalar(0);
          o.rotation.set(Math.PI * 0.5, spin, 0);
        }
      }
    });
  }
}
