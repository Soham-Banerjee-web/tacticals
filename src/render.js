import { momentum, presentRemote } from "./momentum.js";
import { exchange, performancePose, applyView } from "./handling.js";
import { streamSurfaces } from "./stream.js";
import { stageLamps, nearCover, scopeGlass } from "./presentation.js";
import { workbench } from "./bench.js";
import { FieldLivery } from "./finish.js";
import { daylight } from "./daylight.js";
import { carry } from "./grips.js";
import { collapse } from "./collapse.js";
import { Traces } from "./debris.js";
import { Ordnance } from "./ordnance.js";
import { impact, anatomy, restore, animateBody } from "./motion.js";
import { animateReload, animateHands, solveSleeves } from "./reload.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { Arsenal, Crowd, gunKey, operatorKey, equipped } from "./assets.js";
import * as T from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import {
  V,
  G,
  Batch,
  mesh,
  basic,
  weapon,
  soldier,
  strikeJet,
  tex,
  PI,
} from "./models.js";
import { scenery } from "./scenery.js";
import {
  tuneWeapon,
  eye,
  dir,
  dist,
  clear,
  ground,
  floor,
  clamp,
  vec,
} from "./sim.js";
const $ = (id) => document.getElementById(id),
  R = Math.random;
const v = (p) => V(p.x, p.y, p.z);
const glow = tex(128, (c, n) => {
  let g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "#ffffffff");
  g.addColorStop(0.12, "#ffde8cff");
  g.addColorStop(0.4, "#ff8a1b88");
  g.addColorStop(1, "#ff630000");
  c.fillStyle = g;
  c.fillRect(0, 0, n, n);
});
const splat = tex(128, (c, n) => {
  for (let i = 0; i < 45; i++) {
    let t = R() * 6.28,
      r = R() * 57;
    c.fillStyle = "#620805";
    c.beginPath();
    c.arc(
      64 + r * Math.cos(t),
      64 + r * Math.sin(t),
      R() * (60 - r) * 0.24,
      0,
      7,
    );
    c.fill();
  }
});
const dot = new T.MeshBasicMaterial({
  map: splat,
  transparent: true,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -2,
  side: T.DoubleSide,
});
const circle = new T.PlaneGeometry(1, 1),
  box = new T.BoxGeometry(),
  sparkMat = new T.MeshBasicMaterial({ vertexColors: false }),
  shadowM = new T.MeshBasicMaterial({
    color: 0x0a1016,
    transparent: true,
    depthWrite: false,
    map: tex(96, (ctx, n) => {
      const f = ctx.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
      f.addColorStop(0, "#ffffffa6");
      f.addColorStop(0.36, "#ffffff6a");
      f.addColorStop(0.71, "#ffffff1f");
      f.addColorStop(1, "#ffffff00");
      ctx.fillStyle = f;
      ctx.fillRect(0, 0, n, n);
    }),
  });
// One instanced draw for body and boot contact. Project onto the local
// terrain plane rather than letting the texture cut across a slope.
const shadowUp = V(0, 1, 0),
  shadowNormal = V(),
  shadowRotation = new T.Quaternion();
function contact(view, map, q, actor, count, prone) {
  const sh = view.shadowPose,
    yaw = prone ? q.legYaw : q.yaw;
  const pitch = shadowRotation.setFromAxisAngle(shadowUp, -yaw);
  const stamp = (x, z, height, w, d) => {
    const base = ground(map, x, z, height + 0.16);
    if (height - base > 0.44) return;
    // Interior finish and paved curbs sit above the terrain.
    let y = base + 0.018;
    if (
      map.id >= 3 &&
      map.boxes.some(
        (b) =>
          b.kind === "roof" &&
          Math.abs(x - b.x) < b.w / 2 &&
          Math.abs(z - b.z) < b.d / 2,
      )
    )
      y = base + 0.036;
    if (
      [4, 7, 8].includes(map.id) &&
      Math.abs(Math.abs(x) - 5.59) < 0.65 &&
      base === 0
    )
      y = 0.127;
    sh.position.set(x, y, z);
    shadowNormal.set(0, 1, 0);
    if (map.id === 3 && Math.abs(base - floor(map, x, z)) < 0.05) {
      shadowNormal
        .set(
          floor(map, x - 0.5, z) - floor(map, x + 0.5, z),
          1,
          floor(map, x, z - 0.5) - floor(map, x, z + 0.5),
        )
        .normalize();
    }
    sh.quaternion.setFromUnitVectors(shadowUp, shadowNormal).multiply(pitch);
    sh.rotateX(-PI / 2);
    sh.scale.set(w, d, 1);
    sh.updateMatrix();
    view.shadows.setMatrixAt(count++, sh.matrix);
  };
  stamp(
    q.x - 0.55 * prone * Math.sin(yaw),
    q.z + 0.55 * prone * Math.cos(yaw),
    q.y,
    1.16,
    1 + 1.22 * prone,
  );
  if (actor?.g.visible && q.grounded && !prone && actor.gait?.legs) {
    for (const leg of actor.gait.legs) {
      const pos = leg.hand.matrixWorld.elements;
      stamp(pos[12], pos[14], pos[13], 0.42, 0.61);
    }
  }
  return count;
}
function dispose(g) {
  if (!g) return;
  g.removeFromParent();
  g.traverse((o) => {
    o.skeleton?.dispose();
    if (
      o.geometry &&
      !o.geometry.userData.shared &&
      !["CircleGeometry", "BoxGeometry", "PlaneGeometry"].includes(
        o.geometry.type,
      )
    )
      o.geometry.dispose();
  });
}
function flash(g, x, y, z, size) {
  let o = new T.Sprite(
    new T.SpriteMaterial({
      map: glow,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  o.scale.setScalar(size);
  o.position.set(x, y, z);
  g.add(o);
  return o;
}
import { graphics, tune } from "./graphics.js";
import { align, alignmentError } from "./alignment.js";
// A separate clock per operator prevents synchronised party gestures.
import { readyPose } from "./readiness.js";
export class View {
  constructor() {
    let probe = document.createElement("canvas").getContext("webgl2"),
      info = probe?.getExtension("WEBGL_debug_renderer_info");
    let autoLite =
      info &&
      /swiftshader|llvmpipe|software/i.test(
        probe.getParameter(info.UNMASKED_RENDERER_WEBGL),
      );
    probe?.getExtension("WEBGL_lose_context")?.loseContext();
    const lite = (this.lite =
      new URLSearchParams(location.search).has("lite") || autoLite);
    const r = (this.r = new T.WebGLRenderer({
      canvas: $("screen"),
      powerPreference: "high-performance",
      antialias: true,
      alpha: true,
    }));
    r.setClearAlpha(1);
    r.autoClear = false;
    r.info.autoReset = false;
    r.shadowMap.enabled = true;
    r.shadowMap.type = lite ? T.BasicShadowMap : T.PCFShadowMap;
    this.cam = new T.PerspectiveCamera(73, 1, 0.042, 240);
    this.handcam = new T.PerspectiveCamera(58, 1, 0.008, 10);
    let pm = new T.PMREMGenerator(r),
      room = new RoomEnvironment();
    this.stage = new T.Scene();
    this.pad = new T.Mesh(circle, shadowM);
    this.pad.visible = false;
    this.footPads = [0, 1].map(() => {
      const contact = new T.Mesh(circle, shadowM);
      contact.scale.set(0.32, 0.36, 1);
      this.pad.add(contact);
      return contact;
    });
    this.stage.add(this.pad);
    this.stage.environment = pm.fromScene(room, 0.04).texture;
    room.dispose();
    pm.dispose();
    let edge = new T.DirectionalLight(0xffd389, 3.3);
    edge.position.set(-2, 3, -1);
    let main = new T.DirectionalLight(0xbfdeff, 2.55);
    main.position.set(1, 3, 1);
    this.stage.add(edge, main, new T.HemisphereLight(0xcde1ff, 0xe0b78e, 0.85));
    let blade = new Batch(
      new T.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.22,
        metalness: 0.76,
      }),
    );
    blade.cyl(0xdadfe2, 0, 0.14, 0, 0.004, 0.28, 0, 0, 0.038, 5);
    blade.box(0x171b20, 0, 0, 0, 0.143, 0.018, 0.041);
    blade.cyl(0x343837, 0, -0.081, 0, 0.027, 0.15);
    blade.ball(0x493e30, 0, -0.08, 0, 0.069, 0.079, 0.067);
    this.knife = blade.finish(this.stage);
    this.flame = flash(this.stage, 0, 0, 0, 0.28);
    stageLamps(this, main, edge);
    graphics(this);
    this.scale = 1;
    this.resize();
    this.current = -1;
    this.fx = [];
    this.units = [];
    this.angle = 0;
    this.kick = 0;
    this.shake = 0;
    this.assets = new Arsenal(r, (key) => this.install(key));
  }
  install(key) {
    if (this.partyKits) this.setParty(this.partyKits);
    const asset = this.assets.models[key];
    if (key === "attachments") {
      if (this.crowd) this.crowd.pack = asset;
      return;
    }
    if (key === "environment") {
      this.stage.environment = asset.texture;
      this.stage.environmentIntensity = 0.88;
      if (this.world) {
        this.world.s.environment = asset.texture;
        this.world.s.environmentIntensity = 0.65;
      }
    } else this.world?.install(key, asset);
  }
  resize() {
    let w = innerWidth,
      h = innerHeight;
    const cfg = this.config,
      ratio =
        ((cfg.res ? cfg.res / Math.min(w, h) : devicePixelRatio) * cfg.scale) /
        100;
    this.r.setPixelRatio(
      Math.min(
        ratio * (this.lite ? this.scale : 1),
        Math.sqrt(9000000 / (w * h)),
        this.r.capabilities.maxTextureSize / Math.max(w, h),
      ),
    );
    this.r.setSize(w, h, false);
    for (let c of [this.cam, this.handcam]) {
      c.aspect = w / h;
      c.updateProjectionMatrix();
    }
  }
  load(id, reset = false) {
    if (!reset && this.current === id) return;
    for (const body of this.collapses || []) body.dispose();
    for (const marker of this.objectives || []) {
      if (!marker) continue;
      marker.removeFromParent();
      marker.geometry.dispose();
      marker.material.dispose();
    }
    this.objectives = [];
    this.crowd?.dispose();
    this.livery?.dispose();
    this.world?.s.traverse((o) => {
      if (o.isInstancedMesh) o.dispose();
    });
    this.daylight?.dispose();
    this.world?.dispose();
    this.inspect = 0;
    this.handMotion = null;
    this.exchange = {};
    this.current = id;
    this.world = scenery(id, this.r, this.lite);
    const s = this.world.s;
    tune(s, this.r, this.config.quality);
    this.resetWorldPass();
    streamSurfaces(this);
    this.daylight = daylight(this);
    this.rig = soldier();
    this.shots = [];
    this.collapses = [];
    this.traces = new Traces(s, this.world.m, dot);
    this.crowd = new Crowd(s);
    this.livery = new FieldLivery(this.daylight, this.world);
    for (let key in this.assets.models) this.install(key);
    this.instances = this.rig.joints.map((p) => {
      let o = p.children[0],
        a = new T.InstancedMesh(o.geometry, o.material, 12);
      a.frustumCulled = false;
      a.count = 0;
      s.add(a);
      return a;
    });
    this.shadows = new T.InstancedMesh(circle, shadowM, 36);
    this.shadows.count = 0;
    this.shadows.frustumCulled = false;
    s.add(this.shadows);
    this.shadowPose = new T.Object3D();
    this.units = [];
    this.fx = [];
    this.frags = [];
    this.flights = [];
    this.ps = [];
    this.pool = new T.InstancedMesh(box, sparkMat, 550);
    this.pool.count = 0;
    this.pool.frustumCulled = false;
    s.add(this.pool);
    this.lights = Array.from({ length: this.lite ? 1 : 3 }, () => {
      let a = new T.PointLight(0xff741e, 0, 7);
      s.add(a);
      return a;
    });
    this.ordnance = new Ordnance(s, this.lights, this.lite);
    this.stageKey = "";
    $("tags").replaceChildren();
  }
  gun(k, hands) {
    if (this.display) this.display.root.visible = false;
    if (this.pad) this.pad.visible = false;
    let model = this.assets.models[gunKey(k)];
    let key =
      JSON.stringify(k) + hands + !!model + !!this.assets.models.attachments;
    if (key !== this.stageKey) {
      this.stageKey = key;
      dispose(this.held);
      this.held = equipped(model, k, hands, this.assets.models.attachments);
      this.stage.add(this.held);
    }
    this.held.visible = true;
    return this.held;
  }
  fly(t, thumb = false, descent = null) {
    let { r, cam: c, world: w } = this,
      { X, Z, id } = w.m;
    r.info.reset();
    r.clear();
    let an = 0.68 + Math.sin(t * 0.089) * 0.9;
    c.fov = thumb ? 62 : 58;
    c.position.set(
      -Math.sin(an) * X * 0.84,
      (thumb ? 6.7 : 7.6) + Math.sin(t * 0.19) * 2,
      Math.cos(an) * Z * 0.86,
    );
    if (id === 1) c.position.y += 2;
    if (id === 2) c.position.x *= 0.47;
    if (id >= 3) {
      c.position.set(
        Math.sin(t * 0.12) * 3,
        (id === 3 ? 4.7 : 3.7) + Math.sin(t * 0.23),
        Z * 0.86 - 6 * Math.sin(t * 0.125),
      );
    }
    c.lookAt(id >= 3 ? -1 : X * 0.18, thumb ? 1.2 : 2.6, -Z * 0.28);
    if (descent !== null) {
      const approach = T.MathUtils.smootherstep(descent, 0, 1);
      const swing = id === 7 || id === 3 || id === 6 ? -1 : 1;
      c.position.set(
        swing * (X * 0.24 * (1 - approach) + 0.9),
        14.1 - 9.25 * approach,
        Z * (0.39 + 0.39 * approach),
      );
      c.lookAt(
        -swing * 2.6 * (1 - approach),
        0.82 + 0.94 * approach,
        -0.16 * Z,
      );
      c.rotateZ(swing * 0.044 * Math.sin(Math.PI * descent));
      c.fov = 52 + 12 * approach;
    }
    c.updateProjectionMatrix();
    w.update(c, t, thumb);
    this.drawWorld(w.s, c);
  }
  setParty(kits) {
    if (this.party)
      for (const item of this.party) {
        item.root.traverse((o) => o.skeleton?.dispose());
        dispose(item.gun);
        item.root.removeFromParent();
      }
    this.party = null;
    this.partyKits = kits;
    if (!kits?.length) return;
    this.party = kits.flatMap((k) => {
      const a = this.assets.models[operatorKey(k)];
      if (!a) return [];
      const root = clone(a.root),
        mixer = new T.AnimationMixer(root);
      if (a.clips.idle) mixer.clipAction(a.clips.idle).play();
      const gun = equipped(
        this.assets.models[gunKey(k)],
        k,
        false,
        this.assets.models.attachments,
      );
      this.stage.add(root, gun);
      return [
        {
          rig: anatomy(root),
          root,
          gun,
          mixer,
          hand: root.getObjectByName("RightHand"),
        },
      ];
    });
  }
  partyFrame(t) {
    this.previewLight(true, this.partyKits[0]?.operator ?? 0);
    this.pad.visible = false;
    if (this.held) this.held.visible = false;
    if (this.display) this.display.root.visible = false;
    if (this.pad) this.pad.visible = false;
    const c = this.handcam,
      items = this.party,
      n = items.length;
    const scale = Math.min(0.31, (0.66 * c.aspect) / n);
    c.position.set(0, 0, 1.28);
    c.fov = 38;
    c.updateProjectionMatrix();
    this.flame.visible = this.knife.visible = false;
    items.forEach(({ rig, root, gun, mixer, hand }, i) => {
      restore(rig);
      mixer.setTime(t + i * 0.4);
      animateBody(rig, null, null, t + i, 0.016, false);

      if (rig) rig.enter ??= t;
      const entrance = rig ? Math.max(0, 1 - (t - rig.enter) / 0.65) ** 2 : 0;
      root.scale.setScalar(scale);
      root.position.set(
        entrance * 0.32 + 0.18 * c.aspect + (i - (n - 1) / 2) * scale * 0.71,
        -0.86 * scale,
        0,
      );
      root.rotation.y = PI + 0.32;
      root.updateMatrixWorld(true);
      const { posture, check } = readyPose(
        root,
        rig,
        gun,
        t,
        this.partyKits[i]?.operator,
        i,
      );
      if (carry(root, gun, posture, check)) return;
      gun.scale.setScalar(scale);
      gun.rotation.set(0.32 * check, root.rotation.y, 0.35 * check, "YXZ");
      if (hand) hand.getWorldPosition(gun.position);
      else
        gun.position.copy(V(0.15, 1.25, -0.29).applyMatrix4(root.matrixWorld));
    });
    this.r.clearDepth();
    this.r.render(this.stage, c);
    c.position.set(0, 0, 0);
  }
  preview(k, t, lobby = false) {
    this.previewLight(
      true,
      lobby || this.inspectOperator ? k.operator : undefined,
    );
    this.pad.visible = false;
    const { r, handcam: c, stage: s } = this,
      g = this.gun(k, false),
      portrait = innerWidth / innerHeight < 0.8;
    r.info.reset();
    r.clearDepth();
    if (!lobby && !this.inspectOperator && g.parent !== s) s.add(g);
    g.matrixAutoUpdate = true;
    g.rotation.set(
      0.09 * Math.cos(t * 0.35),
      PI / 2 + this.angle + 0.15 * Math.sin(t * 0.55),
      -0.012,
      "YXZ",
    );
    const box = this.assets.models[gunKey(k)]?.box;
    const tip = g.userData.muzzle?.z ?? box?.min.z;
    const offset = box ? -(tip + box.max.z) * 0.5 : 0.135;
    g.position.set(
      offset * Math.sin(g.rotation.y),
      0.032,
      offset * Math.cos(g.rotation.y),
    );
    const asset =
      (lobby || this.inspectOperator) && this.assets.models[operatorKey(k)];
    if (asset) {
      if (this.display?.asset !== asset) {
        if (this.display) {
          this.display.root.removeFromParent();
          this.display.root.traverse((o) => o.skeleton?.dispose());
        }
        const root = clone(asset.root),
          mixer = new T.AnimationMixer(root);
        if (asset.clips.idle) mixer.clipAction(asset.clips.idle).play();
        s.add(root);
        this.display = {
          asset,
          root,
          mixer,
          rig: anatomy(root),
          feet: ["LeftBoot", "RightBoot"].map((name) =>
            root.getObjectByName(name),
          ),
          hand: root.getObjectByName("RightHand"),
        };
      }
      const { root, mixer, hand } = this.display;
      restore(this.display.rig);
      mixer.setTime(t);
      animateBody(this.display.rig, null, null, t, 0.016, false);
      root.visible = true;
      root.rotation.y = PI + 0.4 + this.angle;
      // Keep the boots clear of the navigation. The equipment camera stays
      // independent of the world FOV and render scale.
      const distance = Math.max(
        1.02,
        1.65 / (c.aspect * (portrait ? 1 : 0.525)),
      );
      const scale =
        distance *
        (portrait
          ? lobby
            ? Math.min(
                k.operator === 0 ? 0.174 : 0.202,
                c.aspect * (k.operator === 0 ? 0.421 : 0.472),
              )
            : 0.16
          : lobby
            ? Math.min(k.operator === 0 ? 0.258 : 0.277, c.aspect * 0.25)
            : Math.min(k.operator === 0 ? 0.226 : 0.245, c.aspect * 0.216)) *
        (this.zoom || 1);
      root.scale.setScalar(scale);
      root.position.set(
        0,
        -(lobby ? (portrait ? 0.955 : 0.923) : 0.91) * scale,
        0,
      );
      root.updateMatrixWorld(true);
      this.pad.visible = true;
      this.pad.position.set(0, root.position.y, -0.085 * scale);
      this.pad.scale.set(1.42 * scale, 0.25 * scale, 1);
      // Fade a broad contact patch into two denser shadows. Track each
      // boot in pad space even as the user turns or magnifies the model.
      this.pad.updateMatrixWorld();
      this.footPads.forEach((spot, i) => {
        const boot = this.display.feet[i];
        spot.visible = !!boot;
        if (!boot) return;
        this.pad.worldToLocal(boot.getWorldPosition(spot.position));
        spot.position.y = 0.018;
        spot.position.z -= 0.018 * scale;
      });
      const { posture, check } = readyPose(
        root,
        this.display.rig,
        g,
        t,
        k.operator,
      );
      if (!carry(root, g, posture, check)) {
        g.scale.setScalar(scale);
        g.rotation.set(
          -0.06 + 0.34 * check,
          root.rotation.y,
          0.44 * check,
          "YXZ",
        );
        if (hand) hand.getWorldPosition(g.position);
        else
          g.position.copy(V(0.15, 1.25, -0.29).applyMatrix4(root.matrixWorld));
      }
    } else {
      const size =
        (box ? Math.min(1, 0.77 / (box.max.z - tip)) : 1) * (this.zoom || 1);
      g.scale.setScalar(size);
      g.position.multiplyScalar(size);
    }
    if (k.skin === 4)
      g.traverse((o) => {
        if (o.material?.emissiveMap)
          o.material.emissiveIntensity = 1.4 + Math.sin(t * 3) * 0.65;
      });
    c.fov = 37;
    c.position.set(
      0,
      0,
      Math.max(1.02, 1.65 / (c.aspect * (portrait ? 1 : 0.525))),
    );
    c.setViewOffset(
      innerWidth,
      innerHeight,
      portrait
        ? innerWidth * (lobby ? 0.04 : 0)
        : innerWidth * (lobby ? 0.061 : -0.012),
      portrait
        ? innerHeight * (lobby ? (k.operator === 0 ? 0.052 : 0.099) : 0.272)
        : innerHeight *
            (lobby
              ? k.operator === 0
                ? 0.039
                : 0.063
              : this.inspectOperator
                ? 0.104
                : 0),
      innerWidth,
      innerHeight,
    );
    workbench(this, g, k, c, t, lobby);
    this.flame.visible = this.knife.visible = false;
    const exposure = s.environmentIntensity;
    s.environmentIntensity = exposure * (asset ? 1.23 : 1.65);
    const isolate = !lobby && !this.inspectOperator;
    if (isolate) {
      const key = innerWidth + "/" + innerHeight;
      if (this.panelSize !== key) {
        this.panelSize = key;
        const left = $("bench").getBoundingClientRect(),
          right = $("stats").getBoundingClientRect();
        this.cut = portrait
          ? [0, innerHeight - left.top, innerWidth, left.top]
          : [left.right, 0, Math.max(1, right.left - left.right), innerHeight];
      }
      r.setScissor(...this.cut);
      r.setScissorTest(true);
    }
    r.render(s, c);
    if (isolate) r.setScissorTest(false);
    s.environmentIntensity = exposure;
    c.clearViewOffset();
    c.position.set(0, 0, 0);
  }
  particle(p, col, n, speed, size = 0.035, up = 1) {
    for (let i = 0; i < n && this.ps.length < 550; i++)
      this.ps.push({
        p: v(p),
        v: V(
          (R() - 0.5) * speed,
          (R() - 0.18) * speed * up,
          (R() - 0.5) * speed,
        ),
        life: 0.22 + R() * 0.65,
        size: size * (0.35 + R()),
        col,
      });
  }
  fxAdd(o, life, grow = 0, fade = false) {
    this.fx.push({ o, life, max: life, grow, fade });
  }
  rag(q) {
    let { g, parts } = soldier(),
      s = this.world.s;
    g.position.copy(q);
    g.rotation.y = -q.yaw;
    g.scale.y = q.h / 1.8;
    s.add(g);
    g.updateMatrixWorld();
    let bodies = parts.map((o, i) => {
      let pos = o.getWorldPosition(V());
      s.attach(o);
      return {
        o,
        p: pos,
        vel: V(R() * 4 - 2, 1 + R() * 2, R() * 4 - 2),
        spin: V(R() * 10 - 5, R() * 6, R() * 8 - 4),
        r: [0.16, 0.23, 0.16, 0.16, 0.13, 0.13][i],
      };
    });
    let links = [0, 2, 3, 4, 5].map((i) => [
      i,
      bodies[i].p.distanceTo(bodies[1].p),
    ]);
    this.fx.push({ life: 4.3, bodies, links, o: g });
  }
  event(e, sim, id) {
    let s = this.world.s,
      p = sim.players[e.id],
      q = sim.players[e.victim];
    if (e.type === "inbound") {
      for (let i = 0; i < (e.drone ? 1 : 2); i++) {
        const jet = strikeJet(e.drone);
        s.add(jet);
        const yaw = e.yaw + PI * 0.5;
        jet.rotation.y = -yaw;
        jet.scale.setScalar(e.drone ? 0.68 : 1);
        this.flights.push({
          jet,
          yaw,
          age: -i * 0.18,
          target: v(e.pos),
          offset: i,
          drone: e.drone,
        });
      }
    } else if (e.type === "shot") {
      this.shots[e.id] = sim.t + 0.22;
      this.traces.eject(p, e.o);
      if (e.id === id) {
        this.kick = p.pose === 2 ? 0.15 : 1;
        this.kickVelocity = 0;
        this.cycle = 0;
      }
      let a = v(e.o),
        b = v(e.pos);
      if (e.id !== id) {
        a.addScaledVector(v(dir(p)), 0.75);
        a.y -= 0.2;
        this.fxAdd(flash(s, ...a.toArray(), 0.7), 0.08, 0, true);
      } else {
        a.addScaledVector(v(dir(p)), 0.6);
        a.y -= 0.105;
      }
      let o = mesh(s, box, basic(0xffd488));
      o.position.lerpVectors(a, b, 0.5);
      o.scale.set(0.009, 0.009, a.distanceTo(b));
      o.lookAt(b);
      this.fxAdd(o, 0.047);
      this.traces.muzzle(a, p);
      if (e.wall) this.traces.surface(e);
    } else if (e.type === "hit") {
      const hit = impact(p, q, e, sim.t),
        a = this.crowd.actors[q.id];
      if (a?.rig) a.rig.hit = hit;
      this.particle(e.pos, 0x920906, 9, 3, 0.036);
      this.traces.hit(e.pos, hit.d);
    } else if (e.type === "death") {
      const a = this.crowd.actors[q.id];
      const body = collapse(a, q, a?.rig?.hit, sim.m);
      if (body) {
        delete this.crowd.actors[q.id];
        if (this.collapses.length >= 12) this.collapses.shift().dispose();
        this.collapses.push(body);
      } else this.rag(q);
    } else if (e.type === "throw" && e.id === id) {
      this.ordnance.release(sim.t, id);
    } else if (e.type === "ignite") {
      this.ordnance.ignite(e);
    } else if (e.type === "boom") {
      let a = e.pos;
      this.ordnance.blast(a, e.r);
      this.particle(a, 0x594f43, 28, 10, 0.08);
      this.shake = Math.max(
        this.shake,
        Math.max(0, 1 - dist(a, sim.players[id]) / 19),
      );
    }
  }
  effects(sim, dt, t) {
    const { s, m } = this.world;
    this.traces.tick(dt, this.cam);
    this.collapses = this.collapses.filter((b) => {
      if (b.step(dt)) return true;
      b.dispose();
      return false;
    });
    let i = 0;
    this.flights = this.flights.filter((f) => {
      let { jet, yaw, target, offset, drone } = f,
        t = (f.age += dt);
      if (t > 3.3) {
        dispose(jet);
        return false;
      }
      let along = (t - 1.12) * (drone ? 24 : 41),
        lateral = offset * 5;
      jet.position.set(
        target.x + Math.sin(yaw) * along + Math.cos(yaw) * lateral,
        target.y + 8 + offset * 2 + (drone ? 6 : 0) + 0.003 * along * along,
        target.z - Math.cos(yaw) * along + Math.sin(yaw) * lateral,
      );
      jet.rotation.z = 0.29 * Math.sin(2.4 * t + offset);
      jet.rotation.x = along * 0.006;
      if (t > 0.25 && t < 2.8)
        this.particle(jet.position, 0xffdb9d, 2, 1, 0.124, 0.4);
      return true;
    });
    this.ordnance.update(sim.bombs, dt, this.cam);
    for (const b of sim.strikes) {
      let a = this.frags[i];
      if (!a) {
        const g = G(),
          f = flash(g, 0, 0, 0, 1.9),
          j = mesh(g, box, basic(0xffbd47));
        s.add(g);
        a = { g, f, j };
        this.frags.push(a);
      }
      a.g.visible = true;
      a.g.position.copy(b);
      a.j.scale.set(0.1, 2.5, 0.1);
      a.j.position.y = b.wait * 25;
      i++;
    }
    for (; i < this.frags.length; i++) this.frags[i].g.visible = false;
    this.fx = this.fx.filter((a) => {
      a.life -= dt;
      let o = a.o;
      if (a.bodies) {
        for (let b of a.bodies) {
          b.vel.y -= 14 * dt;
          b.p.addScaledVector(b.vel, dt);
          b.o.rotation.x += b.spin.x * dt;
          b.o.rotation.z += b.spin.z * dt;
        }
        for (let it = 0; it < 4; it++) {
          for (let [j, len] of a.links) {
            let b = a.bodies[j],
              c = a.bodies[1],
              u = b.p.clone().sub(c.p);
            u.multiplyScalar(0.5 * (1 - len / Math.max(0.001, u.length())));
            b.p.sub(u);
            c.p.add(u);
          }
          for (let b of a.bodies) {
            let y = ground(m, b.p.x, b.p.z, b.p.y + 0.45) + b.r;
            if (b.p.y < y) {
              b.p.y = y;
              b.vel.y = Math.abs(b.vel.y) * 0.24;
              b.vel.multiplyScalar(0.79);
              b.spin.multiplyScalar(0.8);
            }
            b.o.position.copy(b.p);
          }
        }
      }
      if (a.life <= 0) {
        o.removeFromParent();
        if (a.bodies) a.bodies.forEach((b) => dispose(b.o));
        else if (o.material !== dot) {
          o.material.dispose();
          if (o.geometry.type === "RingGeometry") o.geometry.dispose();
        }
        return false;
      }
      if (a.grow) o.scale.addScalar(a.grow * dt);
      if (a.fade) o.material.opacity = a.life / a.max;
      return true;
    });
    let obj = new T.Object3D(),
      n = 0,
      col = new T.Color();
    this.ps = this.ps.filter((a) => {
      a.life -= dt;
      if (a.life <= 0) return false;
      a.v.y -= dt * 10;
      a.p.addScaledVector(a.v, dt);
      obj.position.copy(a.p);
      obj.scale.setScalar(a.size * Math.min(1, a.life * 6));
      obj.updateMatrix();
      this.pool.setMatrixAt(n, obj.matrix);
      this.pool.setColorAt(n++, col.set(a.col));
      return true;
    });
    this.pool.count = n;
    this.pool.instanceMatrix.needsUpdate = true;
    if (n) this.pool.instanceColor.needsUpdate = true;
  }
  play(sim, id, t, dt, networkGuest = false) {
    if (this.presentationSim !== sim) {
      this.presentationSim = sim;
      this.remoteActors = new Map();
      this.bodyMotion = {};
    }
    if (!networkGuest) this.remoteActors.clear();
    let { r, cam: c, handcam: hc, world: w } = this,
      p = sim.players[id],
      presented = exchange((this.exchange ??= {}), p, gunKey(p.k), sim.t),
      scoped = presented.k.optic >= 2 && presented.ads > 0.89;
    this.shake = Math.max(0, this.shake - dt * 2);
    // Closed-form damped return remains stable during long frames.
    const frequency = [38, 48, 19, 31][p.k.w],
      decay = Math.exp(-dt * frequency);
    const impulse = (this.kickVelocity || 0) + frequency * this.kick;
    this.kickVelocity =
      ((this.kickVelocity || 0) - frequency * impulse * dt) * decay;
    this.kick = (this.kick + impulse * dt) * decay;
    this.cycle = (this.cycle ?? 1) + dt;
    const travel = Math.min(1, this.cycle / [0.075, 0.053, 0.46, 0.083][p.k.w]);
    const stroke = Math.sin(Math.PI * travel) ** 2;
    c.position.copy(eye(p));
    c.position.y +=
      this.config.bob *
        0.01 *
        Math.sin(p.seq * 2) *
        (p.pose === 2 ? 0.0008 : 0.015) *
        (1 - p.ads) *
        p.motion -
      p.dip * this.config.motion * 0.01;
    if (!p.hp) c.position.y = p.y + 0.36;
    c.rotation.set(
      p.pitch +
        (1 - p.ads) *
          this.config.shake *
          0.01 *
          this.shake *
          (R() - 0.5) *
          0.06,
      -p.yaw,
      p.hp ? p.roll * this.config.motion * 0.01 : -0.28,
      "YXZ",
    );
    const base = this.config.fov;
    c.fov =
      base +
      p.sprint * 9 * this.config.motion * 0.01 -
      (base - [60, 52, 22, 34][presented.k.optic]) * presented.ads;
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    if (this.crowd.actors[id]) this.crowd.actors[id].g.visible = false;
    if (this.units[id]?.tag) this.units[id].tag.hidden = true;
    this.crowd.sim = sim;
    this.crowd.start(c, sim.m);

    let contacts = 0,
      fallbackCount = 0;
    for (let q of sim.players)
      if (q !== p) {
        if (networkGuest) q = presentRemote(this.remoteActors, q, dt);
        let a = this.units[q.id];
        if (!a) {
          a = { ...this.rig };
          this.units[q.id] = a;
          a.tag = document.createElement("div");
          $("tags").append(a.tag);
        }
        const allied = sim.allies(p, q);
        if (a.allied !== allied) {
          a.allied = allied;
          a.tag.className = allied ? "tag friend" : "tag";
        }
        const low = clamp((1.2 - q.h) / 0.58, 0, 1) * (q.pose === 2 ? 1 : 0);
        const actor =
          this.assets.models[operatorKey(q.k)] || this.assets.models.soldier;
        const gun = this.assets.models[gunKey(q.k)];
        if (actor)
          this.crowd.draw(q, actor, gun, dt, sim.t, low, this.shots[q.id], a);
        if (!q.hp) {
          a.tag.hidden = true;
          continue;
        }
        if (!actor) {
          a.g.position.copy(q);
          a.g.rotation.y = -(q.pose === 2 ? q.legYaw : q.yaw);

          a.g.scale.y = (q.h / 1.8) * (1 - low) + low * 0.83;
          for (let j = 0; j < 6; j++) {
            let part = a.parts[j];
            if (!part.userData.base) part.userData.base = part.position.clone();
            part.position.copy(part.userData.base);
            part.rotation.x = 0;
            if (low) {
              const y = [0.5, 0.367, 0.34, 0.34, 0.325, 0.325][j],
                z = [0, 0.415, 0.085, 0.085, 0.86, 0.86][j];
              part.position.y += (y - part.position.y) * low;
              part.position.z += z * low;
              if (j === 1 || j > 3) part.rotation.x = -1.47 * low;
            }
          }
          a.parts[4].rotation.x =
            -1.47 * low + Math.sin(q.seq) * 0.49 * (1 - low) * q.motion;
          a.parts[5].rotation.x = -2.94 * low - a.parts[4].rotation.x;
          const motion = (1 - low) * q.motion;
          for (let side = 0; side < 2; side++) {
            const phase = Math.sin(q.seq + side * PI);
            a.joints[8 + side].rotation.x =
              -Math.max(0, -phase) * 0.59 * motion -
              0.21 * (q.pose === 1 ? 1 : 0);
            a.joints[6 + side].rotation.x =
              clamp(q.pitch, -0.65, 0.65) * 0.78 +
              Math.sin(t * 2 + side) * 0.012 +
              0.042 * motion * phase;
          }
          a.parts[0].rotation.x = clamp(q.pitch, -0.48, 0.55);
          a.parts[1].rotation.x += clamp(q.pitch, -0.33, 0.35) * (1 - low);
          a.g.updateMatrixWorld();
          this.crowd.draw(q, null, gun, dt, sim.t, low, this.shots[q.id], a);
        }
        const unit = this.crowd.actors[q.id];
        if (unit) this.livery.outfit(unit, allied);
        if (!unit || unit.g.visible)
          contacts = contact(this, sim.m, q, unit, contacts, low);
        if (!actor)
          this.instances.forEach((o, i) =>
            o.setMatrixAt(fallbackCount, a.joints[i].matrixWorld),
          );
        if (!actor) fallbackCount++;
        let u = v(q);
        u.y += q.h + 0.22;
        u.project(c);
        a.tag.hidden =
          !q.hp ||
          u.z > 1 ||
          u.z < 0 ||
          Math.abs(u.x) > 1 ||
          !clear(sim.m, eye(p), eye(q));
        if (!a.tag.hidden) {
          a.tag.style.left = 50 + 50 * u.x + "%";
          a.tag.style.top = 50 - u.y * 50 + "%";
          if (!a.tag.firstChild) {
            a.tag.textContent = q.name;
            a.tag.append(document.createElement("i"));
          }
          a.tag.lastChild.style.width = (100 * q.hp) / sim.maxHP + "%";
        }
      }
    for (const marker of this.objectives) if (marker) marker.visible = false;
    for (const [index, site] of (sim.sites || []).entries()) {
      if (!site.active) continue;
      let ring = this.objectives[index];
      if (!ring) {
        const geo = new T.CylinderGeometry(3.6, 3.6, 0.19, 56, 1, true);
        ring = this.objectives[index] = new T.Mesh(
          geo,
          new T.MeshBasicMaterial({
            transparent: true,
            opacity: 0.55,
            side: T.DoubleSide,
            depthWrite: false,
          }),
        );
        w.s.add(ring);
      }
      ring.visible = true;
      ring.position.set(site.x, site.y + 0.1, site.z);
      ring.material.color.setHex(
        site.contested
          ? 0xffbb22
          : site.owner === -1
            ? 0xeeeeee
            : site.owner === p.team
              ? 0x47ffee
              : 0xff4433,
      );
      ring.material.opacity = 0.47 + 0.15 * Math.sin(5 * t);
    }
    this.crowd.finish();
    for (let a of [...this.instances, this.shadows]) {
      a.count = a === this.shadows ? contacts : fallbackCount;
      a.visible = a.count > 0;
      a.instanceMatrix.needsUpdate = true;
    }
    this.effects(sim, dt, t);
    r.info.reset();
    r.clear();
    w.update(c, t);
    this.drawWorld(w.s, c);
    p =
      this.insertion !== undefined
        ? { ...presented, lower: false, part: this.insertion }
        : presented;
    scopeGlass(p, scoped && !!p.hp, this.kick, this.handMotion);
    if (!p.hp) return;
    r.clearDepth();
    let g = this.gun(p.k, true),
      take = performancePose(p, gunKey(p.k), this.cycle),
      ads = take.aim,
      bob =
        this.config.bob *
        0.01 *
        Math.sin(p.seq) *
        (p.pose === 2 ? 0.00035 : 0.009) *
        (1 - ads) *
        p.motion,
      reload = animateReload(g, p, true, stroke),
      slash = p.slash ? Math.sin((p.slash / 0.31) * PI) : 0;
    // Camera input stays immediate. The receiver follows it with a short damped lag.
    const m = (this.handMotion ??= { yaw: p.yaw, pitch: p.pitch, x: 0, y: 0 });
    const drift =
      this.config.motion * 0.01 * (1 - ads) * (p.pose === 2 ? 0.14 : 1);
    const sx = clamp(
        Math.atan2(Math.sin(p.yaw - m.yaw), Math.cos(p.yaw - m.yaw)),
        -0.12,
        0.12,
      ),
      sy = clamp(p.pitch - m.pitch, -0.095, 0.095);
    m.yaw = p.yaw;
    m.pitch = p.pitch;
    const weight = g.grips?.weight || 1;
    const inertia = 17 / weight;
    for (const [axis, impulse] of [
      ["x", sx],
      ["y", sy],
    ]) {
      const v = "v" + axis,
        velocity = (m[v] || 0) + impulse * inertia * 1.35;
      const k = velocity + inertia * m[axis],
        damping = Math.exp(-inertia * dt);
      m[v] = (velocity - inertia * k * dt) * damping;
      m[axis] = (m[axis] + k * dt) * damping;
    }
    const sway = clamp(m.x, -0.075, 0.075) * drift,
      tilt = clamp(m.y, -0.06, 0.06) * drift;
    const breath =
      Math.sin(t * 2.7) *
      0.0032 *
      tuneWeapon(p.k).sway *
      drift *
      (1 - p.motion);
    if (p.k.skin === 4)
      g.traverse((o) => {
        if (o.material?.emissiveMap)
          o.material.emissiveIntensity =
            1.3 + 0.2 * Math.min(7, p.streak) + this.kick * 2;
      });
    const phase = p.reload ? 1 - p.reload / tuneWeapon(p.k).reload : 0;
    const magazine = Math.sin(PI * clamp((phase - 0.18) / 0.5, 0, 1));
    const seat = Math.exp(-Math.pow((phase - 0.61) / 0.038, 2));
    const bolt =
      +(p.ammo === 0 || p.k.w >= 2) *
      Math.exp(-Math.pow((phase - 0.8) / 0.052, 2));
    const turn =
      (0.028 * Math.sin(p.seq) + 0.013 * Math.sin(2 * p.seq)) *
      drift *
      p.motion;
    hc.fov = 58;
    hc.updateProjectionMatrix();
    let sight = g.userData.sight;
    let y = sight?.y ?? [0.114, 0.142, 0.142, 0.142][p.k.optic];
    g.position.set(
      (0.178 + bob - 0.035 * reload + sway * 0.55 + 0.032 * magazine) *
        (1 - ads) -
        (sight?.x || 0) * ads,
      (sight ? -0.246 : -0.192) * (1 - ads) -
        y * ads +
        Math.abs(bob) -
        reload * -0.144 +
        breath -
        tilt * 0.6 +
        0.028 * seat -
        0.032 * bolt -
        slash * 0.43,
      -0.372 +
        0.034 * take.spec.power * this.kick -
        0.129 * ads -
        0.157 * reload +
        0.048 * bolt,
    );
    g.rotation.set(
      0.048 * (1 - ads) +
        ((0.042 * take.spec.power) / weight) * this.kick +
        0.265 * reload +
        0.105 * magazine +
        0.047 * seat -
        tilt +
        breath,
      0.118 * (1 - ads) + 0.31 * reload + 0.125 * magazine + sway + 0.22 * turn,
      -0.065 * (1 - ads) -
        0.51 * reload -
        0.18 * magazine +
        0.32 * bolt -
        0.51 * slash -
        turn +
        sway * 0.4,
    );
    // Distinct weapon mass affects how the viewmodel settles on a stop or
    // changes direction. ADS alignment remains exact, including the scope.
    const balance = momentum(this.bodyMotion, p, dt);
    const carry =
      drift * (p.slide ? 0.28 : 1) * weight * (1 - 0.85 * Math.min(1, reload));
    g.position.x -= balance.lateral * 0.016 * carry;
    g.position.z += balance.fore * 0.031 * carry;
    g.rotation.z -= balance.lateral * 0.048 * carry;
    g.rotation.x -= balance.fore * 0.046 * carry;
    g.position.y -= p.dip * 0.33;
    applyView(g, take, this.config.motion);
    if (ads || p.reload || p.sprint || p.slash || this.kick > 0.08)
      this.inspect = 0;
    this.inspect = Math.max(0, (this.inspect || 0) - dt);
    const inspect = Math.sin((Math.PI * this.inspect) / 2.4) ** 2,
      draw = take.swap;
    g.position.y += 0.115 * inspect;
    g.position.x -= 0.105 * inspect;
    g.position.z -= 0.17 * inspect;
    g.rotation.y += (1.04 - 0.13 * weight) * inspect;
    g.rotation.z += inspect * Math.cos(this.inspect * 3) * 0.52;
    g.rotation.x += 0.22 * inspect;
    g.position.y -= 0.16 * (p.vault || 0);
    g.rotation.x -= 0.32 * (p.vault || 0);
    this.clearance = nearCover(sim.m, p, c.position, g, m, dt);
    animateHands(g, p, t, dt, this.kick, inspect, draw, drift);
    align(g, gunKey(p.k), p.k.optic, ads, this.kick);
    if (scoped) return;
    const heldGrenade = this.ordnance?.pose(g, p, sim.t, hc.aspect);
    if (heldGrenade) this.stage.add(heldGrenade);
    solveSleeves(g, hc);
    this.knife.visible = p.slash > 0;
    this.knife.position.set(
      0.35 - 0.68 * (1 - p.slash / 0.31),
      -0.42 + 0.33 * slash,
      -0.4,
    );
    this.knife.rotation.z = 1.2 - 2.6 * slash;
    this.flame.material.color.setHex(p.k.skin === 4 ? 0xcb80ff : 0xffffff);
    this.flame.visible = this.cycle < 0.05 && !(p.k.mods[0] && p.k.brake === 2);
    if (g.userData.muzzle) {
      g.updateMatrix();
      this.flame.position.copy(g.userData.muzzle).applyMatrix4(g.matrix);
    } else this.flame.position.set(0.083 * (1 - ads), -0.111, -0.93);
    this.flame.scale.setScalar(
      (0.17 + R() * 0.22) * [1, 0.69, 1.32, 1.14][p.k.w],
    );
    this.shotLight(p, g, this.flame);
    r.render(this.stage, hc);
    heldGrenade?.removeFromParent();
    this.ordnance?.relax();
  }
}
