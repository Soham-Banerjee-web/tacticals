// Shared, original tactical projectiles. The same geometry is used for
// the support-hand pose and every independently tumbling world projectile.
import * as T from "three";
import { V, G, PI, Batch, mesh, tex, grit } from "./models.js";
import { articulate } from "./gauntlet.js";
import { bucket } from "./debris.js";

const rand = Math.random,
  smooth = T.MathUtils.smoothstep,
  up = V(0, 1, 0);
const vec = (p) => V(p.x, p.y, p.z);
const normal = (b) =>
  b.axis === "x"
    ? V(b.sign, 0, 0)
    : b.axis === "z"
      ? V(0, 0, b.sign)
      : V(0, b.sign || 1, 0);

function casing(hot) {
  const g = G();
  g.name = hot ? "Thermite" : "Fragmentation";
  const h = hot ? 0.061 : 0.046,
    r = hot ? 0.026 : 0.03;
  const body = new Batch(
    new T.MeshStandardMaterial({
      vertexColors: true,
      metalness: 0.48,
      roughness: 0.43,
    }),
  );
  const dark = 0x232425,
    alloy = 0x93958b,
    stripe = hot ? 0xf7540b : 0xf3bf36;
  const ink = tex(256, (c, n) => {
    c.fillStyle = hot ? "#403831" : "#5b633c";
    c.fillRect(0, 0, n, n);
    for (let i = 0; i < 8; i++) {
      c.fillStyle = "#00000031";
      c.fillRect(i * 32, 0, 1, n);
      c.fillStyle = "#ffffff19";
      c.fillRect(i * 32 + 1, 0, 1, n);
    }
    for (let j = 0; j < 500; j++) {
      c.fillStyle = j % 2 ? "#08080849" : "#cdcbb47a";
      c.fillRect(rand() * n, rand() * n, rand() * 6, 0.8);
    }
    c.fillStyle = hot ? "#ff580b" : "#f6cc52";
    c.fillRect(0, 12, n, 13);
    c.fillRect(0, 30, n, 3);
    c.fillRect(0, 221, n, 6);
    c.textAlign = "center";
    for (const x of [34, 162]) {
      c.font = "bold 23px monospace";
      c.fillText(hot ? "TH-05" : "F-36", x, 66);
      c.font = "bold 13px monospace";
      c.fillText(hot ? "THERMITE" : "FRAG", x, 86);
      c.fillText("LOT 27-A", x, 200);
      c.beginPath();
      c.moveTo(x, 97);
      c.lineTo(x - 19, 154);
      c.lineTo(x + 19, 154);
      c.closePath();
      c.lineWidth = 3;
      c.strokeStyle = c.fillStyle;
      c.stroke();
      c.font = "bold 30px monospace";
      c.fillText("!", x, 144);
    }
    grit(c, n);
  });
  mesh(
    g,
    new T.CylinderGeometry(r, r, 2 * h - 0.022, 36, 1, true),
    new T.MeshStandardMaterial({ map: ink, roughness: 0.58, metalness: 0.32 }),
  );
  for (const s of [-1, 1]) {
    body.cyl(
      dark,
      0,
      s * (h - 0.011),
      0,
      r + 0.001,
      0.003,
      0,
      0,
      r + 0.001,
      32,
    );
    body.cyl(
      hot ? dark : 0x545d36,
      0,
      s * (h - 0.005),
      0,
      s > 0 ? r - 0.007 : r,
      0.011,
      0,
      0,
      s > 0 ? r : r - 0.007,
      32,
    );
    body.cyl(
      stripe,
      0,
      s * (h - 0.0085),
      0,
      r - 0.0002,
      0.0018,
      0,
      0,
      r - 0.0002,
      32,
    );
  }
  if (hot)
    for (let i = 0; i < 4; i++)
      body.cyl(
        i === 1 ? stripe : dark,
        0,
        -0.049 + i * 0.004,
        0,
        r + 0.0007,
        0.002,
        0,
        0,
        r + 0.0007,
        28,
      );
  body.cyl(dark, 0, h + 0.002, 0, 0.017, 0.008, 0, 0, 0.021, 16);
  body.cyl(alloy, 0, h + 0.008, 0, 0.014, 0.005, 0, 0, 0.014, 12);
  body.cyl(dark, 0, h + 0.015, 0, 0.013, 0.011, 0, 0, 0.013, 12);
  body.box(0x5b594e, 0, h + 0.022, 0, 0.037, 0.01, 0.018, 0, 0, 0, 0.002);
  body.cyl(alloy, 0.012, h + 0.021, 0, 0.004, 0.021, PI / 2);
  body.cyl(dark, 0.012, h + 0.021, 0, 0.002, 0.022, PI / 2);
  body.finish(g, false);
  const spoon = new Batch(body.mat);
  spoon.box(alloy, -0.006, h + 0.029, 0, 0.049, 0.004, 0.016, 0, 0, 0, 0.001);
  spoon.box(
    0x76776b,
    -0.033,
    h + 0.016,
    0,
    0.004,
    0.032,
    0.016,
    0,
    0,
    -0.39,
    0.001,
  );
  spoon.box(
    0x646558,
    -0.04,
    h - 0.027,
    0,
    0.004,
    0.061,
    0.016,
    0,
    0,
    -0.06,
    0.001,
  );
  spoon.finish(g, false).name = "Lever";
  const pin = new Batch(body.mat);
  pin.cyl(0xd3cdc0, 0, 0, 0, 0.0015, 0.039, PI / 2);
  pin.put(
    new T.TorusGeometry(0.015, 0.0017, 8, 30),
    0xb8b9ac,
    0.011,
    -0.01,
    0.02,
  );
  const loop = pin.finish(g, false);
  loop.position.set(0, h + 0.015, 0);
  loop.name = "Safety";
  g.position.set(0.003, 0.007, 0);
  return g;
}

// Build a soft-edged turbulent density sprite once, outside the render loop.
function cloud() {
  return tex(128, (c, n) => {
    const image = c.createImageData(n, n);
    const density = new Float32Array(n * n);
    for (let f = 4; f <= 64; f *= 2) {
      const stride = f + 1,
        noise = Float32Array.from({ length: stride * stride }, rand);
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
          const u = (x * f) / n,
            v = (y * f) / n,
            i = Math.floor(u) + stride * Math.floor(v);
          const sample = (j) => T.MathUtils.lerp(noise[j], noise[j + 1], u % 1);
          density[x + y * n] +=
            T.MathUtils.lerp(sample(i), sample(i + stride), v % 1) /
            Math.sqrt(f);
        }
    }
    for (let i = 0; i < n * n; i++) {
      const d =
        (Math.hypot((i % n) - n / 2, Math.floor(i / n) - n / 2) * 2) / n;
      const a = (1 - smooth(d, 0.23, 0.99)) * Math.max(0, density[i] - 0.29);
      image.data.set([255, 255, 255, Math.min(255, a * 545)], 4 * i);
    }
    c.putImageData(image, 0, 0);
  });
}
function smokePool(scene, map, max, additive) {
  const g = new T.PlaneGeometry(1, 1);
  const fade = new T.InstancedBufferAttribute(new Float32Array(max), 1);
  g.setAttribute("density", fade);
  const m = new T.MeshBasicMaterial({
    map,
    transparent: true,
    depthWrite: false,
    blending: additive ? T.AdditiveBlending : T.NormalBlending,
    toneMapped: false,
  });
  m.onBeforeCompile = (s) => {
    s.vertexShader =
      "attribute float density; varying float haze;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nhaze=density;",
      );
    s.fragmentShader =
      "varying float haze;\n" +
      s.fragmentShader.replace(
        "#include <map_fragment>",
        "#include <map_fragment>\ndiffuseColor.a*=haze;",
      );
  };
  const pool = bucket(
    scene,
    additive ? "Incandescence" : "Pressure dust",
    g,
    m,
    max,
    true,
  );
  pool.m.renderOrder = additive ? 5 : 4;
  pool.step = (dt, c) => {
    let i = 0;
    pool.tick(dt, (a) => {
      const f = a.life / a.start,
        t = 1 - f;
      a.v.multiplyScalar(Math.exp(-dt * a.drag));
      a.v.y += dt * a.lift;
      a.o.position.addScaledVector(a.v, dt);
      a.o.quaternion.copy(c.quaternion);
      a.o.rotateZ(a.spin + t * 0.54);
      a.o.scale.setScalar(a.radius * (0.21 + 0.79 * (1 - f * f)));
      a.color.setHex(a.tone);
      if (a.fire) a.color.lerp(white, Math.pow(f, 3));
      fade.setX(i++, a.alpha * f * (additive ? 1 : Math.min(1, 12 * t)));
    });
    if (i) fade.needsUpdate = true;
  };
  return pool;
}
const direction = V();
const white = new T.Color(0xfff4c8),
  amber = new T.Color(0xff4e05);
function puff(
  pool,
  p,
  life,
  velocity,
  tone,
  radius,
  alpha,
  lift = 0,
  drag = 2,
  fire = false,
) {
  const a = pool.take(p, life);
  a.v.copy(velocity);
  Object.assign(a, {
    radius,
    tone,
    alpha,
    lift,
    drag,
    fire,
    spin: rand() * 2 * PI,
  });
}

export class Ordnance {
  constructor(scene, lights = [], lite = false) {
    this.scene = scene;
    this.lights = lights;
    this.lite = lite;
    this.objects = new Map();
    this.spares = [[], []];
    this.flash = [];
    this.clock = 0;
    this.when = -Infinity;
    this.models = [casing(false), casing(true)];
    // Hidden source objects belong to the map so disposal also covers
    // a round where nobody throws either kind of grenade.
    for (const model of this.models) {
      const source = model.clone();
      source.visible = false;
      scene.add(source);
    }
    const map = cloud();
    this.plumes = smokePool(scene, map, lite ? 80 : 180, false);
    this.burn = smokePool(scene, map, lite ? 50 : 108, true);
    this.sparks = bucket(
      scene,
      "Hot fragments",
      new T.CylinderGeometry(0.25, 1, 1, 4),
      new T.MeshBasicMaterial({
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        blending: T.AdditiveBlending,
      }),
      lite ? 150 : 400,
      true,
    );
    this.sparks.m.renderOrder = 6;
    const ring = tex(128, (c, n) => {
      const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      for (const [s, a] of [
        [0, "00"],
        [0.62, "00"],
        [0.84, "48"],
        [0.92, "bb"],
        [1, "00"],
      ])
        g.addColorStop(s, "#ffffff" + a);
      c.fillStyle = g;
      c.fillRect(0, 0, n, n);
    });
    this.wave = smokePool(scene, ring, 8, true);
  }
  release(t, id) {
    this.when = t;
    this.thrower = id;
  }
  pose(g, p, t, aspect = 1) {
    const elapsed = t - this.when;
    const flying =
      this.thrower === p.id &&
      elapsed >= 0 &&
      elapsed < 0.35 &&
      !p.cook &&
      !p.reload &&
      !p.slash;
    if (!flying && !p.cook) return;
    const arm = g.getObjectByName("SupportArm");
    if (!arm?.sleeve) return;
    const { joint } = arm.sleeve,
      palm = arm.skeleton.bones[0];
    const follow = flying ? smooth(elapsed, 0, 0.165) : 0;
    const amount = flying
      ? 1 - smooth(elapsed, 0.112, 0.35)
      : smooth(p.cook, 0, 0.153);
    const lift = flying ? 1 : smooth(p.cook, 0.045, 0.255);
    const pull = flying ? 0 : Math.sin(PI * smooth(p.cook, 0.2, 0.46));
    const extension = flying ? Math.sin(PI * smooth(elapsed, 0, 0.3)) : 0;
    const sway = 0.004 * Math.sin(3 * t) + 0.004 * p.motion * Math.sin(p.seq);
    const hand = V(
      (-0.146 - 0.071 * pull + 0.077 * extension) * Math.min(1, aspect * 0.93),
      -0.087 + sway - 0.23 * (1 - lift) + 0.094 * extension - 0.056 * follow,
      -0.36 + 0.052 * pull - 0.171 * extension - 0.086 * follow,
    );
    g.position.y -= 0.129 * amount;
    g.position.x += 0.025 * amount;
    g.rotation.z -= 0.29 * amount;
    g.rotation.x -= 0.18 * amount;
    const model = this.models[+!!p.k.gren];
    const rotation = new T.Quaternion().setFromEuler(
      new T.Euler(
        -0.27 + 0.3 * pull - 0.65 * extension,
        -0.18 + 0.24 * pull,
        -0.16 - 0.24 * pull + 0.36 * extension,
      ),
    );
    const local = g.quaternion.clone().invert();
    const oldRot = palm.quaternion.clone();
    this.reset = {
      arm,
      joint,
      position: arm.position.clone(),
      wrist: joint.position.clone(),
    };
    articulate(palm, -1, g.grips, {
      grab: 1,
      open: flying ? 0.22 + 1.22 * amount : 0.25,
    });
    palm.quaternion
      .copy(oldRot)
      .slerp(local.clone().multiply(rotation), amount);
    arm.position.lerp(
      hand.clone().sub(g.position).applyQuaternion(local).sub(palm.position),
      amount,
    );
    const wrist = joint.position
      .clone()
      .sub(palm.position)
      .applyQuaternion(palm.quaternion)
      .add(palm.position);
    joint.position.lerp(wrist, amount);
    if (flying || p.cook < 0.079) return;
    model.quaternion.copy(g.quaternion).multiply(palm.quaternion);
    model.position
      .set(0.003, 0.01, 0)
      .applyQuaternion(palm.quaternion)
      .add(palm.position)
      .add(arm.position)
      .applyQuaternion(g.quaternion)
      .add(g.position);
    const pin = model.getObjectByName("Safety");
    const slide = smooth(p.cook, 0.241, 0.369);
    pin.position.z = 0.064 * slide;
    pin.position.x = 0.08 * slide;
    pin.rotation.z = slide * 1.73;
    pin.visible = slide < 1;
    return model;
  }
  relax() {
    if (!this.reset) return;
    const { arm, joint, position, wrist } = this.reset;
    arm.position.copy(position);
    joint.position.copy(wrist);
    this.reset = null;
  }
  scatter(p, n, count, speed, hot) {
    for (let i = 0; i < (this.lite ? 0.61 : 1) * count; i++) {
      const a = this.sparks.take(p, 0.18 + rand() * (hot ? 0.61 : 0.73));
      a.v.randomDirection();
      a.v.addScaledVector(n, hot ? 0.73 : 0.44);
      if (a.v.dot(n) < 0) a.v.reflect(n);
      a.v.multiplyScalar(speed * (0.12 + 0.88 * rand()));
      a.gravity = hot ? 13 : 18;
      a.width = (0.011 + rand() * 0.014) * (hot ? 0.91 : 1);
    }
  }
  ignite(e) {
    const n = normal(e);
    this.scatter(e.pos, n, 34, 8, true);
    puff(
      this.burn,
      e.pos,
      0.24,
      n.clone().multiplyScalar(3),
      0xff870e,
      2.12,
      1.4,
      0,
      2,
      true,
    );
  }
  blast(p, r = 6) {
    const k = Math.min(1.4, Math.max(0.72, r / 6));
    const o = vec(p);
    o.y += 0.16;
    this.flash.push({ o, until: this.clock + 0.31 });
    if (this.flash.length > 6) this.flash.shift();
    this.scatter(o, up, 79, 18 * k, false);
    puff(this.wave, o, 0.41, V(), 0xffd4a8, k * 11, 0.35);
    puff(this.burn, o, 0.195, V(0, 1, 0), 0xff870f, 5 * k, 2, 0, 1, true);
    for (let i = 0; i < 14; i++) {
      const v = V()
        .randomDirection()
        .multiplyScalar(3 + rand() * 7);
      v.y = Math.abs(v.y) + 0.6;
      puff(
        this.burn,
        o,
        0.18 + rand() * 0.32,
        v,
        0xff4806,
        k * (1.57 + rand() * 1.76),
        0.74,
        3,
        5,
        true,
      );
      puff(
        this.plumes,
        o,
        1.32 + rand() * 1.57,
        v,
        0x403934,
        k * (2 + rand() * 1.8),
        0.67,
        1,
        3.5,
      );
    }
    for (let i = 0; i < 22; i++) {
      const a = (i * PI) / 11;
      const v = V(Math.sin(a), rand() * 0.099, Math.cos(a)).multiplyScalar(
        7 + rand() * 11,
      );
      puff(
        this.plumes,
        o,
        0.73 + rand() * 0.85,
        v,
        0xab9278,
        k * (1.6 + rand() * 1.7),
        0.56,
        0.5,
        3.35,
      );
    }
  }
  update(bombs, dt, c) {
    this.clock += dt;
    let light = 0;
    for (const l of this.lights) l.intensity = 0;
    for (let i = this.flash.length - 1; i >= 0; i--) {
      const { o, until } = this.flash[i],
        remaining = until - this.clock;
      if (remaining <= 0) {
        this.flash.splice(i, 1);
        continue;
      }
      const l = this.lights[light++];
      if (l) {
        l.position.copy(o);
        l.position.y += 0.72;
        l.intensity = 150 * (remaining / 0.31) ** 2;
      }
    }
    for (const a of this.objects.values()) a.used = false;
    for (const b of bombs) {
      const k = +!!b.hot;
      let a = this.objects.get(b.key);
      if (!a) {
        const o = this.spares[k].pop() || this.models[k].clone();
        this.scene.add(o);
        o.visible = true;
        o.getObjectByName("Safety").visible = false;
        o.getObjectByName("Lever").visible = false;
        o.scale.setScalar(1.66);
        o.rotation.set(0.27, -0.19, 0.2);
        a = { k, o, time: 0 };
        this.objects.set(b.key, a);
      }
      a.used = true;
      const { o } = a;
      o.position.copy(b);
      a.time += dt;
      if (b.stuck) {
        const n = normal(b);
        o.quaternion.setFromUnitVectors(up, n);
        o.position.addScaledVector(n, 0.016);
        const l = this.lights[light++];
        if (l) {
          l.position.copy(b).addScaledVector(n, 0.35);
          l.intensity = (13 + rand() * 18) * Math.min(1, b.life * 3);
        }
        // Rate in seconds, independent of frame cap and network tick rate.
        for (let j = 0; a.time >= 0.035 && j < 4; j++, a.time -= 0.035) {
          const v = n.clone().multiplyScalar(1.53);
          v.y += 0.56;
          this.scatter(b, n, 6, 8.1, true);
          puff(
            this.burn,
            b,
            0.31 + rand() * 0.1,
            v,
            0xff5f02,
            0.65 + rand() * 0.75,
            0.77,
            1.7,
            1,
            true,
          );
          if (rand() < 0.42)
            puff(this.plumes, b, 1.4, v, 0x675f57, 1.33, 0.39, 1.2, 2.5);
        }
      } else {
        if (!b.rest) {
          const spin = Math.min(16, b.v ? Math.hypot(b.v.x, b.v.y, b.v.z) : 12);
          o.rotateX(spin * dt);
          o.rotateZ(spin * 0.54 * dt);
        }
        if (b.rest) {
          // The collision radius encloses a tumbling canister. Drop its
          // side to the ground as it rolls to a stop.
          a.flatten ??= new T.Quaternion().setFromAxisAngle(V(0, 0, 1), PI * 0.5);
          o.quaternion.slerp(a.flatten, 1 - Math.exp(-dt * 17));
          o.position.y -= 0.033 * smooth(a.time, 0.05, 0.24);
        }
        if (a.time > 0.051 && !b.rest) {
          a.time = 0;
          puff(
            this.plumes,
            b,
            0.26,
            V(0, 0.52, 0),
            0xbb9973,
            0.198,
            0.33,
            0.05,
          );
          if (k) this.scatter(b, up, 1, 1.39, true);
        }
      }
    }
    for (const [key, a] of this.objects) {
      if (a.used) continue;
      a.o.visible = false;
      this.spares[a.k].push(a.o);
      this.objects.delete(key);
    }
    this.plumes.step(dt, c);
    this.burn.step(dt, c);
    this.wave.step(dt, c);
    this.sparks.tick(dt, (a) => {
      a.v.y -= a.gravity * dt;
      a.v.multiplyScalar(Math.exp(-2.1 * dt));
      a.o.position.addScaledVector(a.v, dt);
      const f = a.life / a.start;
      a.color
        .copy(amber)
        .lerp(white, f * f)
        .multiplyScalar(f * (1 + 2 * f));
      a.o.quaternion.setFromUnitVectors(up, direction.copy(a.v).normalize());
      a.o.scale.set(a.width * f, 0.026 + 0.018 * a.v.length(), a.width * f);
    });
  }
}
