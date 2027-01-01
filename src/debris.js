import * as T from "three";
import { V, tex } from "./models.js";
import { cast, ground, floor, dir } from "./sim.js";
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
// The pool allocates transforms lazily. Expired entries become free slots
// and active transforms remain densely packed for one draw per effect.
export function bucket(scene, name, geo, material, max, colored = false) {
  const m = new T.InstancedMesh(geo, material, max);
  m.name = name;
  m.count = 0;
  m.visible = false;
  m.frustumCulled = false;
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  if (colored) {
    m.setColorAt(0, new T.Color());
    m.instanceColor.setUsage(T.DynamicDrawUsage);
  }
  scene.add(m);
  const entries = [],
    free = [];
  return {
    m,
    entries,
    take(pos, life) {
      const a =
        entries.length === max
          ? entries.shift()
          : free.pop() || {
              o: new T.Object3D(),
              v: V(),
              color: new T.Color(),
            };
      a.life = a.start = life;
      a.o.position.copy(pos);
      a.o.quaternion.identity();
      a.o.scale.setScalar(1);
      a.v.setScalar(0);
      entries.push(a);
      return a;
    },
    tick(dt, update) {
      let n = 0;
      for (const a of entries) {
        if ((a.life -= dt) <= 0) {
          free.push(a);
          continue;
        }
        update(a, dt);
        a.o.updateMatrix();
        m.setMatrixAt(n, a.o.matrix);
        if (colored) m.setColorAt(n, a.color);
        entries[n++] = a;
      }
      entries.length = n;
      m.count = n;
      m.visible = n > 0;
      if (n)
        for (const attr of [m.instanceMatrix, m.instanceColor])
          if (attr) {
            attr.clearUpdateRanges();
            attr.addUpdateRange(0, n * attr.itemSize);
            attr.needsUpdate = true;
          }
    },
  };
}
const surfaceFX = {
  concrete: [0xa99780, 0.032, 0.55, 7],
  glass: [0xb2e6ff, 0.049, 1.4, 11],
  metal: [0xffb34a, 0.078, 1.35, 12],
  wood: [0xb6814c, 0.061, 1.3, 9],
  water: [0x8bd4ff, 0.048, 0.65, 13],
  snow: [0xe2f1ff, 0.035, 0.52, 8],
  grass: [0x79683e, 0.042, 0.54, 7],
};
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
    // Time-varying opacity, independent of screen size. One shared draw for
    // dust clouds, muzzle gas and mist, with a separate fade per sprite.
    const plume = new T.PlaneGeometry(1, 1);
    this.opacity = new T.InstancedBufferAttribute(new Float32Array(72), 1);
    this.opacity.setUsage(T.DynamicDrawUsage);
    plume.setAttribute("opacityScale", this.opacity);
    const smokeMaterial = new T.MeshBasicMaterial({
      map: smoke,
      transparent: true,
      depthWrite: false,
    });
    smokeMaterial.onBeforeCompile = (shader) => {
      shader.vertexShader =
        "attribute float opacityScale; varying float density;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\n density = opacityScale;",
        );
      shader.fragmentShader =
        "varying float density;\n" +
        shader.fragmentShader.replace(
          "#include <map_fragment>",
          "#include <map_fragment>\n diffuseColor.a *= density;",
        );
    };
    this.smoke = bucket(scene, "Smoke", plume, smokeMaterial, 72, true);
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
    const mark = tex(64, (c) => {
      // Deterministic bevel and granular edge. Rotation is per instance.
      const g = c.createRadialGradient(31, 33, 0, 32, 32, 28);
      for (const [u, v] of [
        [0, "#121110"],
        [0.31, "#201e1b"],
        [0.36, "#bfb9a7"],
        [0.57, "#66574880"],
        [1, "#a6988a00"],
      ])
        g.addColorStop(u, v);
      c.fillStyle = g;
      c.beginPath();
      for (let i = 0; i < 48; i++) {
        const r = 20 + 6 * Math.sin(64 * i),
          t = (i * Math.PI) / 24;
        c.lineTo(32 + r * Math.cos(t), 32 + r * Math.sin(t));
      }
      c.fill();
    });
    this.marks = bucket(
      scene,
      "ImpactMarks",
      new T.PlaneGeometry(1, 1),
      new T.MeshBasicMaterial({
        map: mark,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
      110,
    );
    this.fragments = bucket(
      scene,
      "Fragments",
      new T.OctahedronGeometry(1),
      new T.MeshBasicMaterial({ toneMapped: false }),
      160,
      true,
    );
    this.beams = bucket(scene, "Tracer streaks",
      new T.BoxGeometry(1,1,1), new T.MeshBasicMaterial({color:0xffffff,toneMapped:false}), 64, true);
    this.normal = V();
    this.axis = V(0, 0, 1);
    this.velocity = V();
  }
  surface(e) {
    const mat = e.material || "concrete",
      pos = e.pos;
    const [color, length, ratio, count] = surfaceFX[mat] || surfaceFX.concrete;
    const n = this.normal.setScalar(0);
    n[e.axis || "y"] = e.sign || 1;
    const spark = mat === "metal";
    if (mat === "grass" && this.map.id === 3) {
      const x = pos.x,
        z = pos.z;
      n.set(
        floor(this.map, x - 0.1, z) - floor(this.map, x + 0.1, z),
        0.2,
        floor(this.map, x, z - 0.1) - floor(this.map, x, z + 0.1),
      ).normalize();
    }
    if (mat !== "water" && mat !== "snow" && mat !== "grass") {
      const a = this.marks.take(pos, 12);
      a.o.position.addScaledVector(n, mat === "glass" ? 0.035 : 0.01);
      a.o.quaternion.setFromUnitVectors(this.axis, n);
      a.o.rotateZ(R() * Math.PI * 2);
      a.size = 0.102 + R() * 0.05;
    }
    const skim = this.velocity.setScalar(0);
    if (e.o) {
      skim.subVectors(e.pos, e.o).normalize();
      skim.addScaledVector(n, -skim.dot(n));
    }
    if (!spark && mat !== "glass") {
      // The dust front moves out from the wall, then loses speed to drag.
      for (let j = 0; j < 3; j++) {
        const a = this.smoke.take(pos, 0.36 + R() * 0.3);
        a.color.setHex(color);
        a.size = (mat === "water" ? 0.67 : 0.44) * (0.72 + R() * 0.65);
        a.density = mat === "water" ? 0.73 : 0.92;
        a.v
          .set(R() - 0.5, R() - 0.2, R() - 0.5)
          .addScaledVector(skim, 0.39)
          .addScaledVector(n, 0.28 + 1.1 * R());
        a.o.position.addScaledVector(n, 0.05);
      }
    }
    for (let i = 0; i < count; i++) {
      const a = this.fragments.take(pos, (spark ? 0.1 : 0.18) + R() * 0.21);
      a.o.position.addScaledVector(n, 0.044);
      a.color
        .setHex(color)
        .multiplyScalar(spark ? 1.2 + R() : 0.6 + R() * 0.55);
      a.spin = (R() - 0.5) * 28;
      a.streak = spark;
      a.size = length * (0.45 + R() * 0.75);
      a.width = (spark ? 0.095 : mat === "wood" ? 0.21 : 0.62) / ratio;
      a.v.set(R() - 0.5, R() - 0.3, R() - 0.5).multiplyScalar(spark ? 10 : 4);
      // Glancing strikes continue along the face, including on metal.
      a.v.addScaledVector(skim, spark ? 6.3 : 2.2);
      a.v.addScaledVector(n, 1 + R() * 2 - a.v.dot(n));
    }
  }
  tracer(from,to,p) {
    const delta=to.clone().sub(from), length=delta.length();
    if(length<.04)return;
    const direction=delta.multiplyScalar(1/length);
    // Short luminous segment travels toward the actual impact, instead of
    // allocating a full-length cube on each discharge.
    const a=this.beams.take(from,.055);
    a.direction=direction; a.distance=length;
    a.origin=from.clone();a.length=Math.min(length, p.k.w===2?5:3.2);
    a.color.setHex(p.k.w===2?0xffe0a4:0xffc37a);
    a.o.quaternion.setFromUnitVectors(this.axis,direction);
    a.o.scale.set(.009,.009,a.length);
  }
  muzzle(pos, p) {
    const muted = p.k.mods[0] && p.k.brake === 2;
    const size = [0.19, 0.14, 0.31, p.k.minimi ? 0.21 : 0.24][p.k.w];
    const d = dir(p);
    for (let j = 0; j < (muted ? 1 : 3); j++) {
      const a = this.smoke.take(pos, muted ? 0.32 : 0.4 + R() * 0.18);
      a.size = size * (muted ? 0.58 : 0.85 + R() * 0.53);
      a.color.setHex(j ? 0xd4dde5 : 0xffebca);
      a.density = muted ? 0.26 : 0.52;
      a.v
        .set(R() * 0.54 - 0.27, 0.11 + R() * 0.26, R() * 0.4 - 0.2)
        .addScaledVector(d, muted ? 0.55 : 0.6 + 0.84 * j);
    }
  }
  eject(p, origin) {
    const a = this.brass.take(origin, 2 + R()),
      x = Math.cos(p.yaw),
      z = Math.sin(p.yaw),
      d = dir(p);
    const offset = 0.15 - 0.095 * p.ads;
    // The ejection port is forward of the eye and offset along the local
    // right axis. Transfer some of the carrier's movement to the case.
    a.o.position.addScaledVector(d, 0.32);
    a.o.position.x += x * offset;
    a.o.position.z += z * offset;
    a.o.position.y -= 0.078;
    const side = 1.36 + R() * 0.94;
    a.v.set(
      side * x + (p.mx || 0) * 0.37,
      1.1 + R(),
      side * z + (p.mz || 0) * 0.37,
    );
    a.v.addScaledVector(d, R() * 0.7 - 0.42);
    a.spin = 17 + R() * 18;
    a.length = [1.18, 0.64, 1.68, p.k.minimi ? 1.35 : 1.53][p.k.w];
    a.width = [1, 0.78, 1.15, p.k.minimi ? 0.86 : 1.06][p.k.w];
  }
  hit(pos, d) {
    for (let i = 0; i < 4; i++) {
      const a = this.mist.take(pos, 0.22);
      a.v
        .set(R() - 0.5, R() - 0.2, R() - 0.5)
        .addScaledVector(d, i === 0 ? -1 : 1.4);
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
      const normal = this.normal.setScalar(0);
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
      const a = this.decals.take(h.point, 7),
        o = a.o;
      o.position.copy(h.point).addScaledVector(normal, 0.006);
      o.quaternion.setFromUnitVectors(V(0, 0, 1), normal);
      o.rotateZ(R() * 6.28);
      a.size = size;
      break;
    }
  }
  puff(pos, size) {
    for (let j = 0; j < 3; j++) {
      const a = this.smoke.take(pos, 0.48);
      a.size = size;
      a.density = 0.72;
      a.color.setHex(0xe7dfd7);
      a.v.set(R() * 0.55 - 0.27, 0.27 + R() * 0.4, R() * 0.45 - 0.22);
    }
  }
  tick(dt, camera) {
    this.marks.tick(dt, (a) =>
      a.o.scale.setScalar(a.size * Math.min(1, a.life)),
    );
    this.fragments.tick(dt, (a) => {
      const { o, v, size, life, width } = a;
      o.position.addScaledVector(v, dt);
      v.y -= 9.81 * dt;
      const span = size * Math.min(1, 8 * life);
      o.scale.set(span * width, span * width, span);
      if (a.streak)
        o.quaternion.setFromUnitVectors(
          this.axis,
          this.velocity.copy(v).normalize(),
        );
      else {
        o.rotation.x += a.spin * dt;
        o.rotation.y += dt * 7;
      }
    });
    let index = 0;
    this.smoke.tick(dt, ({ o, size, v, life, start, density }) => {
      o.position.addScaledVector(v, dt);
      v.multiplyScalar(Math.exp(-dt * 4));
      v.y += dt * 0.85;
      o.quaternion.copy(camera.quaternion);
      const t = 1 - life / start;
      o.scale.setScalar(size * (0.42 + Math.sqrt(t)));
      this.opacity.setX(index++, density * (1 - t) * (1 - t));
    });
    if (index) this.opacity.needsUpdate = true;
    this.beams.tick(dt,a=>{
      const progress=1-a.life/a.start;
      const lead=Math.min(a.distance,a.length+progress*a.distance);
      const length=Math.min(a.length,lead);
      a.o.position.copy(a.origin).addScaledVector(a.direction,lead-length*.5);
      a.o.scale.set(.009,.009,length);
    });
    this.decals.tick(dt, (a) =>
      a.o.scale.setScalar(a.size * Math.min(1, a.life * 2)),
    );
    this.mist.tick(dt, ({ o, v, life }) => {
      o.position.addScaledVector(v, dt);
      o.quaternion.copy(camera.quaternion);
      o.scale.setScalar(0.36 * Math.sin((Math.PI * life) / 0.23));
    });
    this.brass.tick(dt, ({ o, v, spin, life, length, width }) => {
      o.scale.set(width, length, width).multiplyScalar(Math.min(1, life * 3));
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
