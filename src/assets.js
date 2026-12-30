import { celestial, hardware } from "./finish.js";
import { restoreLegs, stride } from "./stride.js";
import { arms, sockets, carry } from "./grips.js";
import { gearFinish, anatomy, restore, animateBody } from "./motion.js";
import { attachmentPack, mount, fitBarrel } from "./fittings.js";
import { rayBox } from "./sim.js";
import { animateReload } from "./reload.js";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { G, V, Batch, coating, addArms, weapon } from "./models.js";
export const gunKeys = ["ar", "smg", "sniper", "lmg"];
export const gunKey = (k) =>
  k.w === 3 && k.minimi ? "minimi" : k.w === 0 && k.sak ? "sak" : gunKeys[k.w];
export const operatorKey = (k) =>
  ["soldier", "nikto", "velikan"][k.operator] || "soldier";
const clean = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const bounds = (o) => new T.Box3().setFromObject(o, true);
const patterns = {
  idle: /idle|stand|breath/,
  walk: /walk|jog/,
  run: /run|jog/,
  sprint: /sprint|dash/,
  shoot: /shoot|fire|attack/,
  reload: /reload|magchange/,
  crouch: /crouch|duck/,
  crawl: /crawl|prone/,
  slide: /slide/,
  jump: /jump|airborne/,
  death: /death|die|dying|dead/,
};
export function mapAnimations(clips) {
  const out = {};
  for (let [key, re] of Object.entries(patterns)) {
    const candidates = clips.filter(
      (c) => re.test(clean(c.name)) && c.duration > 0,
    );
    const cost = (c) =>
      clean(c.name).length +
      (key !== "shoot" && patterns.shoot.test(clean(c.name)) ? 100 : 0);
    out[key] = candidates.sort((a, b) => cost(a) - cost(b))[0];
  }
  return out;
}
async function bytes(url) {
  const c = new AbortController(),
    // Let the bundled art finish on slow links while the fallback scene runs.
    end = setTimeout(
      () => c.abort(),
      url.startsWith("./assets/") ? 60000 : 15000,
    );
  try {
    const r = await fetch(url, {
      signal: c.signal,
      credentials: "omit",
      mode: "cors",
      cache: "no-cache",
    });
    if (!r.ok || Number(r.headers.get("Content-Length")) > 100 * 1024 ** 2)
      throw Error("Missing or oversized asset");
    return await r.arrayBuffer();
  } finally {
    clearTimeout(end);
  }
}
function find(root, re) {
  let result;
  root.traverse((o) => {
    if (!result && re.test(clean(o.name))) result = o;
  });
  return result;
}
const point = (o) => o.getWorldPosition(V());
function guessAxis(o, kind) {
  const forward = find(o, /^(?:muzzle|muzzleflash|barrelend|firepoint)$/);
  const b = bounds(o),
    s = b.getSize(V());
  if (kind === "actor") {
    const r = find(o, /right(?:arm|shoulder|hand|upleg)$|upperarmr$/);
    const l = find(o, /left(?:arm|shoulder|hand|upleg)$|upperarml$/);
    if (r && l) {
      const f = point(l)
        .sub(point(r))
        .cross(V(0, 1, 0));
      return Math.abs(f.x) > Math.abs(f.z)
        ? f.x > 0
          ? "+X"
          : "-X"
        : f.z > 0
          ? "+Z"
          : "-Z";
    }
    return "+Z";
  }
  if (kind !== "weapon") return "-Z";
  const axis = s.x > s.z ? "x" : "z";
  if (forward)
    return (
      (point(forward)[axis] > b.getCenter(V())[axis] ? "+" : "-") +
      axis.toUpperCase()
    );
  // In the absence of sockets the slimmer terminal section is usually the muzzle.
  const spans = [new T.Box3(), new T.Box3()],
    pt = V();
  o.traverse((m) => {
    if (!m.isMesh) return;
    const pos = m.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      pt.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
      const u = (pt[axis] - b.min[axis]) / s[axis];
      if (u < 0.12 || u > 0.88) spans[Number(u > 0.5)].expandByPoint(pt);
    }
  });
  const area = (v) => {
    const d = v.getSize(V());
    return d.y * (axis === "x" ? d.z : d.x);
  };
  return (area(spans[0]) > area(spans[1]) ? "+" : "-") + axis.toUpperCase();
}
// A parent wrapper preserves the original bind matrices and animation track names.
export async function loadAndNormalizeModel(
  url,
  targetHeight,
  forwardAxis = "auto",
  kind,
) {
  kind ??=
    Object.values(ASSET_MANIFEST).find(
      (v) => url.endsWith(v.local.slice(2)) || v.public === url,
    )?.kind ||
    (/rifle|gun|weapon|sniper|lmg|smg|\bar\.glb/i.test(url)
      ? "weapon"
      : "actor");
  const data = await bytes(url),
    header = new DataView(data);
  if (
    header.getUint32(0, true) !== 0x46546c67 ||
    header.getUint32(4, true) !== 2 ||
    header.getUint32(8, true) !== data.byteLength
  )
    throw Error("Expected a binary glTF 2.0 file");
  const json = JSON.parse(
    new TextDecoder().decode(
      new Uint8Array(data, 20, header.getUint32(12, true)),
    ),
  );
  if (
    [...(json.buffers || []), ...(json.images || [])].some(
      (b) => b.uri && !b.uri.startsWith("data:"),
    )
  )
    throw Error("Embed all textures and buffers in the GLB");
  const gltf = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(data, "");
  const model = gltf.scene,
    rotator = G(),
    root = G();
  let skin = false,
    axis = forwardAxis;
  model.traverse((o) => {
    if (o.isLight || o.isCamera) o.visible = false;
    if (o.isMesh) {
      o.geometry.userData.shared = true;
      o.receiveShadow = true;
      if (
        kind === "weapon" &&
        json.asset.generator === "Tacticals game adaptation"
      )
        hardware(o.material);
      skin ||= !!o.isSkinnedMesh;
    }
    if (axis === "auto" && o.userData.forwardAxis)
      axis = o.userData.forwardAxis;
  });
  if (kind === "prop" && skin) throw Error("Cover needs a static mesh");
  if (kind === "actor") gearFinish(model, url, json);
  const clips = mapAnimations(gltf.animations);
  if (kind === "actor" && clips.idle) {
    const mix = new T.AnimationMixer(model);
    mix.clipAction(clips.idle).play();
    mix.update(0);
  }
  model.updateMatrixWorld(true);
  if (axis === "auto") axis = guessAxis(model, kind);
  const yaw = {
    "+X": Math.PI / 2,
    "-X": -Math.PI / 2,
    "+Z": Math.PI,
    "-Z": 0,
    X: Math.PI / 2,
    Z: Math.PI,
  };
  rotator.rotation.y = yaw[axis] ?? 0;
  rotator.add(model);
  root.add(rotator);
  root.updateMatrixWorld(true);
  let box = bounds(root),
    size = box.getSize(V()),
    gun = kind === "weapon";
  if (!size.toArray().every((n) => n > 1e-7 && Number.isFinite(n)))
    throw Error("Empty model");
  rotator.scale.setScalar(targetHeight / (gun ? size.z : size.y));
  root.updateMatrixWorld(true);
  box = bounds(root);
  size = box.getSize(V());
  const anchor = find(
    model,
    /^(grip|gripsocket|trigger|triggerpoint|righthandgrip)$/,
  );
  const origin = box.getCenter(V());
  origin.y = box.min.y;
  if (gun) {
    if (anchor) origin.copy(point(anchor));
    else {
      origin.z = box.max.z - size.z * 0.31;
      origin.y += size.y * 0.38;
    }
  }
  rotator.position.sub(origin);
  root.updateMatrixWorld(true);
  box = bounds(root);
  const rail = find(root, /^(rail|topsocket|opticmount|railstart)$/);
  const muzzle = find(root, /^(muzzle|muzzleflash|barrelend|firepoint)$/);
  const mid = box.getCenter(V());
  if (gun && !rail) {
    // Find the receiver under the mount and the centre of the end cap.
    let top = -Infinity;
    const end = new T.Box3(),
      p = V();
    root.traverse((m) => {
      if (!m.isMesh) return;
      const pos = m.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        p.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
        if (Math.abs(p.z) < 0.13) top = Math.max(top, p.y);
        if (p.z < box.min.z + 0.018) end.expandByPoint(p);
      }
    });
    if (!end.isEmpty()) {
      mid.x = end.getCenter(V()).x;
      if (!muzzle) mid.y = end.getCenter(V()).y;
    }
    if (Number.isFinite(top)) root.userData.mountBase = top;
  }
  return {
    root,
    skin,
    bundled:
      gun &&
      (json.asset.generator === "Tacticals game adaptation" ||
        (json.asset.generator === "THREE.GLTFExporter r180" &&
          !!root.getObjectByName("Finish"))),
    axis,
    size,
    box,
    clips,
    rail: rail ? point(rail) : V(mid.x, box.max.y, 0),
    muzzle: muzzle ? point(muzzle) : V(mid.x, mid.y, box.min.z),
  };
}
async function lighting(url, r) {
  const buf = await bytes(url);
  const hdr = new HDRLoader().parse(buf);
  if (!hdr?.width || !hdr.height) throw Error("Unreadable HDR");
  const env = new T.DataTexture(
    hdr.data,
    hdr.width,
    hdr.height,
    T.RGBAFormat,
    hdr.type,
  );
  env.colorSpace = T.LinearSRGBColorSpace;
  env.flipY = true;
  env.needsUpdate = true;
  env.minFilter = env.magFilter = T.LinearFilter;
  const pm = new T.PMREMGenerator(r);
  try {
    return pm.fromEquirectangular(env);
  } finally {
    pm.dispose();
    env.dispose();
  }
}
export class Arsenal {
  constructor(r, change) {
    this.models = {};
    this.sources = {};
    this.revision = 0;
    this.r = r;
    this.change = change;
    const offline =
      location.protocol === "file:" ||
      new URLSearchParams(location.search).has("procedural");
    this.ready = Promise.all(
      Object.entries(ASSET_MANIFEST)
        .map(async ([key, spec]) => {
          if (!offline)
            for (const from of ["local", "public"]) {
              if (!spec[from]) continue;
              let result;
              try {
                result =
                  spec.kind === "fittings"
                    ? await attachmentPack(await bytes(spec[from]))
                    : spec.kind === "light"
                      ? await lighting(spec[from], r)
                      : await loadAndNormalizeModel(
                          spec[from],
                          spec.target,
                          from === "local" ? "auto" : spec.forward,
                          spec.kind,
                        );
              } catch {
                continue;
              }
              result.local = from === "local";
              this.models[key] = result;
              this.sources[key] = from;
              this.revision++;
              this.change(key);
              return;
            }
          this.sources[key] = "procedural";
        })
        .map((task, i) =>
          task.finally(() =>
            this.progress?.(
              Object.keys(this.sources).length,
              Object.keys(ASSET_MANIFEST).length,
              Object.keys(ASSET_MANIFEST)[i],
            ),
          ),
        ),
    );
  }
}
const mountMaterial = new T.MeshStandardMaterial({
  metalness: 0.52,
  roughness: 0.46,
  vertexColors: true,
});
function fittings(g, k, a, parts) {
  const live = mount(g, k, a, parts);
  if (live && a.bundled) return;
  const b = new Batch(mountMaterial),
    black = 0x21262a,
    edge = 0x4c5256;
  const { x, y, z } = a.rail;
  b.box(black, x, y + 0.006, z, 0.05, 0.013, 0.17);
  const gap = Math.max(
    k.w === 3 ? 0.035 : 0,
    y - (a.root.userData.mountBase ?? y),
  );
  if (gap > 0.001)
    b.box(edge, x, y - gap / 2, z, 0.046, gap + 0.007, 0.116, 0, 0, 0, 0.004);
  if (!live || !k.optic) {
    if (k.optic === 1) {
      for (const s of [-1, 1])
        b.box(
          edge,
          x + s * 0.042,
          y + 0.049,
          z,
          0.011,
          0.078,
          0.041,
          0,
          0,
          0,
          0.003,
        );
      b.box(black, x, y + 0.09, z, 0.096, 0.013, 0.045);
      b.box(black, x, y + 0.016, z, 0.092, 0.017, 0.074);
    } else if (k.optic >= 2) {
      b.box(black, x, y + 0.025, z, 0.04, 0.039, 0.146);
      b.cyl(black, x, y + 0.062, z, 0.033, 0.29, Math.PI / 2);
      for (let s of [-1, 1])
        b.cyl(edge, x, y + 0.062, z + s * 0.123, 0.044, 0.061, Math.PI / 2);
      b.cyl(0x254656, x, y + 0.062, z + 0.154, 0.035, 0.003, Math.PI / 2);
      b.cyl(edge, x, y + 0.1, z, 0.02, 0.031);
    } else {
      for (let s of [-1, 1])
        b.box(black, x + s * 0.017, y + 0.024, z + 0.046, 0.007, 0.036, 0.018);
      b.box(black, x, y + 0.024, z - 0.19, 0.008, 0.038, 0.018);
      b.box(0xff962c, x, y + 0.044, z - 0.19, 0.007, 0.004, 0.01);
    }
  }
  if (!live && k.mods[0]) {
    const m = a.muzzle;
    b.cyl(black, m.x, m.y, m.z, 0.023, 0.066, Math.PI / 2);
    for (let i = -1; i <= 1; i++)
      b.box(edge, m.x, m.y, m.z + i * 0.014, 0.05, 0.013, 0.005);
  }
  if (!live && k.mods[1])
    b.cyl(black, x, 0.001, a.box.min.z * 0.48, 0.023, 0.15, 0.1);
  if (k.mods[2] && !a.root.getObjectByName("Magazine"))
    b.box(
      black,
      x,
      a.box.min.y - 0.015,
      -0.135,
      k.w === 3 ? 0.115 : 0.053,
      0.064,
      0.073,
      0,
      0,
      0,
      0.004,
    );
  if (k.mods[3])
    b.box(0xf9a228, x + 0.04, y - 0.018, z + 0.059, 0.055, 0.01, 0.015);
  b.finish(g, false);
  if (live) return;
  g.userData.sight = V(x, y + [0.046, 0.052, 0.062, 0.062][k.optic], z);
  g.userData.muzzle = a.muzzle;
}
export function equipped(a, k, hands, parts, crowd = false) {
  if (!a) return weapon(k, hands);
  const root = G(),
    gun = clone(a.root);
  let authored = !!gun.getObjectByName("Finish");
  gun.traverse((o) => {
    if (!o.isMesh) return;
    if (
      (authored && o.name !== "Finish") ||
      (!authored && !k.skin && (o.material.map || a.local))
    )
      return;
    // Project a camo UV onto plain vertex-colored overrides, once per geometry.
    const geo = o.geometry;
    if (!geo.attributes.uv) {
      const p = geo.attributes.position,
        u = [];
      geo.computeBoundingBox();
      const d = geo.boundingBox.getSize(V()),
        span = Math.max(d.x, d.y, d.z);
      for (let j = 0; j < p.count; j++)
        u.push(((p.getX(j) + p.getZ(j)) * 3) / span, (p.getY(j) * 3) / span);
      geo.setAttribute("uv", new T.Float32BufferAttribute(u, 2));
    }
    let mat = coating(k.skin);
    if (!geo.attributes.color) {
      if (!a.uncolored) a.uncolored = {};
      if (!a.uncolored[k.skin]) {
        const copy = mat.clone();
        copy.vertexColors = false;
        if (k.skin === 4) celestial(copy, o.material.map);
        a.uncolored[k.skin] = copy;
      }
      mat = a.uncolored[k.skin];
    }
    // The local elimination flash belongs to one view, never to another
    // player's copy of the same finish in the instanced crowd.
    if (hands && k.skin === 4) {
      mat = a.firstCosmic ??= celestial(
        mat.clone(),
        authored ? null : o.material.map,
      );
    }
    o.material = mat;
  });
  const magazine = gun.getObjectByName("Magazine");
  if (k.mods[2] && magazine) magazine.scale.y *= 1.32;
  root.add(gun);
  root.userData.muzzle = fitBarrel(gun, k, a);
  if (crowd) mount(root, k, a, parts);
  else fittings(root, k, a, parts);
  const fit = sockets(root, gunKey(k), a, k);
  if (hands)
    addArms(
      root,
      fit.nodes.RightHandGrip.position,
      fit.nodes.LeftHandGrip.position.z,
      k.operator,
    );
  return root;
}
// Rigid multipart characters and carried weapons share one draw per mesh,
// even though every player has independent animation and socket transforms.
export class Crowd {
  constructor(scene) {
    this.scene = scene;
    this.batches = new Map();
    this.actors = [];
    this.pose = new T.Matrix4();
    const simple = new Batch(mountMaterial);
    simple.box(0x171a1c, 0, 0.06, -0.13, 0.069, 0.09, 0.57);
    simple.box(0x272929, 0, -0.04, -0.097, 0.054, 0.16, 0.081);
    simple.cyl(0x15191a, 0, 0.06, -0.489, 0.013, 0.221, Math.PI / 2);
    this.simple = G();
    simple.finish(this.simple, false);
  }
  start(camera, map) {
    this.eye = camera.position;
    if (this.map !== map) {
      this.map = map;
      // Use only solid wall volumes. No windows, vehicles, custom props
      // or reflections may take part in the occlusion decision.
      this.solids =
        map?.id === 2
          ? []
          : map?.boxes.filter((b) =>
              ["wall", "roof", "cargo"].includes(b.kind),
            ) || [];
    }
    this.volume = new T.Frustum().setFromProjectionMatrix(
      this.pose.multiplyMatrices(
        camera.projectionMatrix,
        camera.matrixWorldInverse,
      ),
    );
    this.count = 0;
    for (let o of this.batches.values()) o.count = 0;
  }
  submit(m) {
    const key =
      m.geometry.uuid +
      ":" +
      (m.material.uuid || m.material.map((v) => v.uuid).join());
    let o = this.batches.get(key);
    if (!o) {
      o = new T.InstancedMesh(m.geometry, m.material, 12);
      o.count = 0;
      o.frustumCulled = false;
      o.receiveShadow = true;
      this.batches.set(key, o);
      this.scene.add(o);
    }
    if (o.count === o.instanceMatrix.count) {
      const old = o;
      o = new T.InstancedMesh(m.geometry, m.material, old.count * 2);
      o.instanceMatrix.array.set(old.instanceMatrix.array);
      o.count = old.count;
      o.frustumCulled = false;
      o.receiveShadow = true;
      old.removeFromParent();
      old.dispose();
      this.batches.set(key, o);
      this.scene.add(o);
    }
    o.setMatrixAt(o.count++, m.matrixWorld);
  }
  finish() {
    for (let o of this.batches.values()) {
      o.visible = o.count > 0;
      if (o.count) o.instanceMatrix.needsUpdate = true;
    }
  }
  occluded(q) {
    const o = this.eye,
      d = V(q.x - o.x, q.y + 0.9 - o.y, q.z - o.z);
    if (d.lengthSq() < 16) return false;
    // All eight extremities (including the muzzle and prone feet) must be
    // behind the same convex obstacle before skipping animation and skinning.
    const r = q.pose === 2 ? 1.65 : 1.16;
    for (const b of this.solids) {
      const mid = rayBox(o, d, b);
      if (!mid || mid.t >= 1 || mid.t <= 0) continue;
      let hidden = true;
      const delta = V();
      for (let k = 0; k < 8; k++) {
        delta.set(
          d.x + (k & 1 ? r : -r),
          d.y + (k & 2 ? 1.22 : -1.01),
          d.z + (k & 4 ? r : -r),
        );
        const hit = rayBox(o, delta, b);
        if (!hit || hit.t >= 1) {
          hidden = false;
          break;
        }
      }
      if (hidden) return true;
    }
    return false;
  }
  spawn(q, asset) {
    const g = G(),
      body = clone(asset.root),
      rigid = [];
    g.add(body);
    const mixer = new T.AnimationMixer(body);
    const hand =
      arms(body).right?.hand ||
      find(body, /(righthand|handr|weaponr|rhand|rightwrist)$/);
    const socket = hand || G();
    if (!hand) {
      socket.position.set(0.18, 1.28, -0.28);
      g.add(socket);
    }
    body.traverse((o) => {
      if (
        o.isMesh &&
        !o.isSkinnedMesh &&
        !o.morphTargetInfluences &&
        o.visible
      ) {
        if (!/^Mask[012]$/.test(o.name) || o.name === "Mask" + (q.id % 3))
          rigid.push(o);
        o.visible = false;
      }
    });
    this.scene.add(g);
    return (this.actors[q.id] = {
      g,
      body,
      socket,
      rigid,
      rig: anatomy(body),
      mixer,
      asset,
      action: null,
    });
  }
  draw(q, asset, gun, dt, t, low, shot, defaultPose) {
    const previous = this.actors[q.id];
    if (previous && previous.asset !== asset) {
      previous.mixer.stopAllAction();
      previous.g.removeFromParent();
      previous.body.traverse((o) => o.skeleton?.dispose());
      delete this.actors[q.id];
    }
    const actor =
      this.actors[q.id] || (q.hp > 0 && asset && this.spawn(q, asset));
    if (!q.hp && !actor) return;
    const visible =
      this.volume.intersectsSphere(
        new T.Sphere(V(q.x, q.y + 0.9, q.z), 1.72),
      ) && !this.occluded(q);
    if (actor) {
      const { g, mixer, body, rigid, socket } = actor,
        clips = asset.clips;
      g.visible = !!(visible && q.hp);
      if (!g.visible) return;
      const moving = q.motion > 0.19;
      const stance = q.slide
        ? clips.slide
        : q.pose === 2
          ? clips.crawl
          : q.pose === 1
            ? clips.crouch
            : !q.grounded
              ? clips.jump
              : null;
      const clip =
        stance ||
        (q.reload ? clips.reload : shot > t ? clips.shoot : null) ||
        (moving
          ? q.sprint > 0.35
            ? clips.sprint || clips.run
            : clips.walk || clips.run
          : null) ||
        clips.idle;
      if (clip && actor.clip !== clip) {
        actor.action?.fadeOut(0.09);
        const act = mixer.clipAction(clip).reset();
        const once = clip === clips.reload;
        act.setLoop(once ? T.LoopOnce : T.LoopRepeat, once ? 1 : Infinity);
        act.clampWhenFinished = !!once;
        if (clip === clips.reload) act.setDuration(Math.max(0.1, q.reload));
        act.fadeIn(0.09).play();
        actor.action = act;
        actor.clip = clip;
      }
      if (actor.action && (clip === clips.crawl || clip === clips.crouch))
        actor.action.timeScale = moving ? 1 : 0;
      const dx = q.x - (actor.lastX ?? q.x),
        dz = q.z - (actor.lastZ ?? q.z);
      actor.lastX = q.x;
      actor.lastZ = q.z;
      if (
        actor.action &&
        moving &&
        [
          clips.walk,
          clips.sprint,
          clips.run,
          clips.crawl,
          clips.crouch,
        ].includes(clip)
      ) {
        const speed = Math.hypot(dx, dz) / Math.max(dt, 0.001);
        const forward = dx * Math.sin(q.yaw) - dz * Math.cos(q.yaw);
        const lateral = dx * Math.cos(q.yaw) + dz * Math.sin(q.yaw);
        if (speed > 0.01) {
          actor.reverse = forward < -0.35 * Math.hypot(dx, dz);
          actor.strafe = lateral / Math.hypot(dx, dz);
        }
        actor.speed =
          (actor.speed ?? speed) +
          (Math.min(10, speed) - (actor.speed ?? speed)) * Math.min(1, dt * 10);
        const pace = q.pose === 2 ? 1.35 : q.pose ? 2.6 : q.sprinting ? 8 : 4.5;
        actor.action.timeScale =
          (actor.reverse ? -1 : 1) *
          Math.max(0.42, Math.min(1.5, actor.speed / pace));
      }
      restoreLegs(actor);
      restore(actor.rig);
      mixer.update(dt);
      animateBody(actor.rig, q, this.sim, t, dt, moving);
      if (actor.rig && moving && !stance) {
        actor.rig.spine.rotateZ(-0.075 * (actor.strafe || 0) * q.motion);
        actor.rig.spine.rotateY(0.045 * Math.sin(q.seq * 2) * q.motion);
      }
      g.position.copy(q);
      g.rotation.set(0, -(q.pose === 2 ? q.legYaw : q.yaw), 0);
      if (clips.crawl && clips.crouch) {
        body.position.set(0, 0, 0);
        body.rotation.x = 0;
        g.scale.y = 1;
      } else {
        g.scale.y = (q.h / 1.8) * (1 - low) + low * 0.92;
        body.rotation.x = -1.53 * low;
        body.position.set(0, 0.26 * low, 1.57 * low);
      }
      g.updateMatrixWorld(true);
      if (actor.rig && this.sim?.m) stride(actor, q, this.sim.m, dt, dx, dz);
      for (const m of rigid) this.submit(m);
      if (!q.hp) return;
      this.count++;
      const signature = [
        q.k.optic,
        q.k.brake,
        q.k.barrel,
        q.k.laser,
        q.k.stockType,
        q.k.rear,
        +q.k.mods[3],
        +q.k.mods[0],
        +q.k.mods[1],
        +q.k.mods[2],
        q.k.skin,
      ].join("/");
      if (
        !actor.held ||
        actor.gun !== gun ||
        actor.pack !== this.pack ||
        actor.signature !== signature
      ) {
        actor.signature = signature;
        actor.pack = this.pack;
        actor.held?.removeFromParent();
        const held = (actor.held =
          gun && this.pack
            ? equipped(gun, q.k, false, this.pack, true)
            : clone(gun?.root || this.simple));
        actor.gun = gun;
        if (!held.grips) mount(held, q.k, gun, this.pack);
        if (gun && !held.grips) sockets(held, gunKey(q.k), gun, q.k);
        actor.pieces = [];
        held.traverse((m) => {
          if (m.isMesh) {
            actor.pieces.push(m);
            m.visible = false;
          }
        });
        held.matrixAutoUpdate = false;
        socket.add(held);
      }
      // Cancel arbitrary bind-pose roll and bone scale while keeping the grip
      // locked to the animated hand. World pitch/yaw follows the simulation.
      const tilt = animateReload(
        actor.held,
        q,
        false,
        Math.sin(Math.PI * Math.min(1, Math.max(0, (t + 0.22 - shot) / 0.1))) **
          2 || 0,
      );
      if (!carry(g, actor.held, q, 0, tilt)) {
        const matrix = actor.held.matrix;
        matrix.copy(socket.matrixWorld).invert();
        this.pose
          .makeRotationFromEuler(
            new T.Euler(q.pitch, -q.yaw, -0.47 * tilt, "YXZ"),
          )
          .setPosition(point(socket));
        matrix.multiply(this.pose);
        actor.held.updateMatrixWorld(true);
      }
      for (const m of actor.pieces) this.submit(m);
    } else if (visible && q.hp) {
      const gunRoot = gun?.root || this.simple;
      const socket = defaultPose.joints[7];
      const grip = V(-0.158, 0.116, -0.318).applyMatrix4(socket.matrixWorld);
      gunRoot.position.copy(grip);
      gunRoot.rotation.set(q.pitch, -q.yaw, 0, "YXZ");
      gunRoot.updateMatrixWorld(true);
      gunRoot.traverse((m) => {
        if (m.isMesh) this.submit(m);
      });
      gunRoot.position.setScalar(0);
      gunRoot.rotation.set(0, 0, 0);
      gunRoot.updateMatrixWorld(true);
    }
  }
  dispose() {
    for (let a of this.actors)
      if (a) {
        a.mixer.stopAllAction();
        a.mixer.uncacheRoot(a.body);
        a.body.traverse((o) => o.skeleton?.dispose());
        a.g.removeFromParent();
      }
    this.simple.children[0].geometry.dispose();
  }
}
