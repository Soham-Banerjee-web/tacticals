import { momentum } from "./momentum.js";
import { rigGloves } from "./digits.js";
import * as T from "three";
import { clear, clamp, eye } from "./sim.js";
import { V } from "./models.js";

// Material islands of the three packed color atlases. The original images
// contain no roughness maps. Keep one skinned draw by classifying their UVs.
const islands = {
  soldier: [4, [1, 5, 13], [4, 6]],
  nikto: [
    7,
    [1, 5, 6, 9, 12, 14, 15, 18, 20, 28, 30, 39, 40, 41],
    [17, 22, 23, 25, 26, 27, 31, 32, 33, 34, 35, 37, 42],
  ],
  velikan: [
    8,
    [
      1, 5, 6, 11, 12, 14, 17, 20, 21, 22, 23, 28, 32, 34, 36, 38, 40, 42, 48,
      49, 50, 51, 53,
    ],
    [2, 3, 15, 16, 18, 24, 26, 27, 31, 33, 35, 37, 41, 52, 54, 55, 56],
  ],
};
export function gearFinish(root, url, json) {
  const slot = url.split("/").pop().split(".")[0],
    map = islands[slot];
  if (!map || json.asset.generator !== "Tacticals game adaptation") return;
  root.traverse((o) => {
    if (!o.isSkinnedMesh || !o.geometry.attributes.uv) return;
    rigGloves(o, slot);
    const [n, plates, hardware] = map,
      { position: p, uv } = o.geometry.attributes;
    const surf = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const id = Math.floor(uv.getX(i) * n) + Math.floor(uv.getY(i) * n) * n;
      const x = Math.abs(p.getX(i)),
        y = p.getY(i),
        z = p.getZ(i);
      const shoulder = Math.max(
        0,
        1 - Math.hypot(x - 0.214, y - 1.38, z) * 6.3,
      );
      const visor =
        y > 1.615 && y < 1.686 && x < 0.09 && z < -0.077 && slot !== "soldier";
      const metal = hardware.includes(id) || visor;
      const plate = plates.includes(id) || shoulder > 0.48;
      surf.set(
        [metal ? 0.15 : plate ? 0.45 : 0.9, metal ? 0.85 : 0, shoulder],
        i * 3,
      );
    }
    o.geometry.setAttribute("surface", new T.BufferAttribute(surf, 3));
    const mat = o.material;
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader =
        "attribute vec4 thread; varying vec4 glove; attribute vec3 surface; varying vec3 gear;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\ngear = surface;glove=thread;",
        );
      shader.fragmentShader =
        "varying vec4 glove; varying vec3 gear;\n" +
        shader.fragmentShader
          .replace(
            "#include <map_fragment>",
            `#include <map_fragment>
            // Fine diagonal seams only when the glove is large enough
            // to resolve them. Keep the baked uniform colour elsewhere.
            vec2 grain = vMapUv*vec2(74.,93.);
            float resolved=1.-smoothstep(.9,2.4,length(fwidth(grain)));
            float fibre=sin(grain.y+grain.x*1.5)*cos(grain.x-grain.y*.5);
            float seam=1.-smoothstep(.022,.055,abs(vMapUv.y-.545));
            vec3 hide=glove.rgb*(.84 + resolved*(.14*fibre-.34*seam));
            diffuseColor.rgb = mix(diffuseColor.rgb, hide, glove.a);`,
          )
          .replace(
            "#include <roughnessmap_fragment>",
            "float roughnessFactor = mix(gear.x,.71,glove.a);",
          )
          .replace(
            "#include <metalnessmap_fragment>",
            "float metalnessFactor = gear.y*(1.-glove.a);",
          )
          .replace(
            "#include <opaque_fragment>",
            `float edge = 1.0 - clamp(dot(normalize(vViewPosition), normal),0.0,1.0);
    outgoingLight += vec3(.27,.37,.46)*gear.z*edge*edge;
    #include <opaque_fragment>`,
          );
    };
    mat.customProgramCacheKey = () => "tacticals-gear-2";
  });
}

export function anatomy(body) {
  const spine = body.getObjectByName("Spine"),
    head = body.getObjectByName("Head");
  if (!spine || !head) return null;
  return {
    spine,
    head,
    baseSpine: spine.quaternion.clone(),
    baseHead: head.quaternion.clone(),
    scale: spine.scale.clone(),
    turn: 0,
    nod: 0,
    hit: null,
    nextScan: 0,
    az: 0,
    el: 0,
  };
}
// Restore before mixer.update, even if an animation track is constant.
export function restore(r) {
  if (!r) return;
  r.spine.quaternion.copy(r.baseSpine);
  r.head.quaternion.copy(r.baseHead);
  r.spine.scale.copy(r.scale);
}
export function animateBody(r, q, sim, t, dt, moving) {
  if (!r) return;
  const { head, spine } = r;
  r.baseSpine.copy(spine.quaternion);
  r.baseHead.copy(head.quaternion);
  r.scale.copy(spine.scale);
  const breath =
    (moving ? 0.004 : 0.017) * Math.sin(t * 2.84 + (q?.id || 0) * 1.75);
  // Uniform inflation avoids shearing the entire shoulder hierarchy when
  // both arm chains rotate against the breathing thorax.
  spine.scale.multiplyScalar(1 + breath * 0.48);
  if (sim && t >= r.nextScan) {
    r.nextScan = t + 0.16;
    r.az = r.el = 0;
    let nearest = 15;
    const origin = eye(q);
    for (const other of sim.players) {
      if (other.id === q.id || other.hp <= 0 || sim.allies(q, other)) continue;
      const dx = other.x - q.x,
        dz = other.z - q.z,
        d = Math.hypot(dx, dz);
      if (d >= nearest) continue;
      const a = Math.atan2(dx, -dz) - q.yaw,
        angle = Math.atan2(Math.sin(a), Math.cos(a));
      if (Math.abs(angle) > 1.6 || !clear(sim.m, origin, eye(other))) continue;
      nearest = d;
      r.az = -clamp(angle * 0.42, -0.42, 0.42);
      r.el = clamp(Math.atan2(eye(other).y - origin.y, d), -0.16, 0.16);
    }
  }
  const blend = 1 - Math.exp(-7 * dt);
  // Let the torso participate in the sight line, with a short counter-turn
  // from the head to keep the gaze stable through reloads and footfalls.
  if (q && q.pose !== 2) {
    const sprint = q.sprint || 0;
    const weight = q.k?.w === 3 ? 1.24 : q.k?.w === 1 ? 0.82 : 1;
    const air =
      q.grounded === false ? clamp(-(q.vy || 0) * 0.015, -0.054, 0.075) : 0;
    r.airLean =
      (r.airLean || 0) + (air - (r.airLean || 0)) * (1 - Math.exp(-13 * dt));
    const pitch = clamp(q.pitch || 0, -0.74, 0.74);
    const recoil = clamp((q.action || 0) / 0.09, 0, 1);
    const reload = q.reload ? 1 : 0;
    r.lean =
      (r.lean || 0) +
      (-0.077 * sprint * weight -
        r.airLean +
        0.21 * pitch +
        (0.038 * recoil) / weight -
        0.043 * reload -
        (r.lean || 0)) *
        blend;
    r.lookDown = (r.lookDown || 0) + (reload - (r.lookDown || 0)) * blend;
    const balance = momentum((r.balance ??= {}), q, dt);
    const planted = q.slide ? 0.15 : q.pose === 1 ? 0.42 : 1;
    const bracing = planted * (1 - 0.64 * (q.ads || 0));
    const weightShift =
      bracing * (balance.lateral * 0.077 + balance.side * 0.006) * weight;
    const anticipation = bracing * balance.fore * 0.062 * weight;
    spine.rotateX(r.lean - anticipation);
    spine.rotateZ(-weightShift);
    head.rotateZ(weightShift * 0.58);
    spine.rotateY(-0.035 * r.lookDown);
    head.rotateX(0.31 * pitch - r.lean * 0.73 - 0.16 * r.lookDown);
    head.rotateY(0.04 * r.lookDown);
  } else {
    r.lookDown = r.lean = 0;
  }
  r.turn += (r.az - r.turn) * blend;
  r.nod += (r.el - r.nod) * blend;
  // As the sight comes up, bias the head toward the comb and narrow
  // peripheral tracking so the gaze settles back on the reticle.
  const aim = q?.ads || 0;
  if (q && q.pose !== 2) {
    head.rotateZ(-aim * 0.094);
    head.rotateX(0.058 * aim + 0.049 * (q.sprint || 0));
  }
  head.rotateY(r.turn * (1 - 0.83 * aim));
  head.rotateX(r.nod);
  const hit = r.hit;
  if (!hit) return;
  const u = Math.max(0, t - hit.time);
  if (u > 0.42) {
    r.hit = null;
    return;
  }
  const f =
    (1 - Math.exp(-90 * u)) * Math.exp(-8 * u) * Math.cos(11 * u) * hit.power;
  spine.rotateZ(-hit.local.x * f * 0.28);
  spine.rotateX(hit.local.z * f * (hit.head ? 0.12 : 0.29));
  spine.rotateY(f * hit.side * (hit.shoulder ? 0.48 : 0.17));
  head.rotateX((hit.head ? 0.66 : 0.16) * f * hit.local.z);
  head.rotateZ(-hit.local.x * f * (hit.head ? 0.52 : 0.13));
}
export function impact(p, q, e, t) {
  const d = V().copy(e.pos).sub(eye(p));
  if (p === q || d.lengthSq() < 0.001)
    d.set(-Math.sin(q.yaw), 0.2, Math.cos(q.yaw));
  d.normalize();
  const local = d.clone().applyAxisAngle(V(0, 1, 0), q.yaw);
  const side =
    (e.pos.x - q.x) * Math.cos(q.yaw) + (e.pos.z - q.z) * Math.sin(q.yaw);
  return {
    d,
    local,
    side: clamp(side * 5, -1, 1),
    head: e.why === "head",
    shoulder: Math.abs(side) > 0.14 && e.pos.y > q.y + q.h * 0.53,
    time: t,
    power: clamp(e.amount / 32, 0.25, 1.55),
  };
}
