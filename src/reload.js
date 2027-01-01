import { articulate, wristOffset } from "./gauntlet.js";
import { hinge } from "./grips.js";
import { tuneWeapon } from "./sim.js";
import { sound } from "./audio.js";
import { Vector3 } from "three";
const smooth = (t) => {
  const a = Math.min(1, Math.max(0, t));
  return a * a * (3 - 2 * a);
};
// Withdrawal, sideways travel, rocking angle, bolt travel, handling roll.
// Each action is authored in local metres about the part's actual pivot.
const profile = {
  ar: [0.236, 0.088, 0.34, 0.061, 0.11],
  sak: [0.211, 0.08, 0.23, 0.056, 0.09],
  smg: [0.223, 0.06, 0.065, 0.03, -0.12],
  sniper: [0.185, 0.068, 0.12, 0.071, 0.18],
  minimi: [0.203, 0.115, 0.08, 0.052, -0.17],
  lmg: [0.218, 0.118, 0.11, 0.056, -0.14],
};
const rigs = new WeakMap();
function configure(root) {
  const rig = { last: 0, pulse: 0, streak: 0, sway: 0, turn: 0 };
  for (const key of [
    "Magazine",
    "Cover",
    "Bolt",
    "Belt",
    "SupportArm",
    "TriggerArm",
  ]) {
    const o = root.getObjectByName(key);
    if (!o) continue;
    const center = new Vector3();
    if (o.geometry && !o.isSkinnedMesh) {
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      o.geometry.boundingBox.getCenter(center);
    }
    rig[key] = { o, p: o.position.clone(), r: o.rotation.clone(), center };
  }
  // Several receivers have a single long bolt mesh. The handle is at the
  // outside edge, not the midpoint of the bolt carrier. Find it once.
  if (rig.Bolt?.o.geometry) {
    const { geometry } = rig.Bolt.o;
    const p = geometry.attributes.position,
      bounds = geometry.boundingBox;
    const far = Math.max(Math.abs(bounds.min.x), Math.abs(bounds.max.x));
    const handle = new Vector3();
    let n = 0;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      if (Math.abs(x) < 0.8 * far) continue;
      handle.x += x;
      handle.y += p.getY(i);
      handle.z += p.getZ(i);
      n++;
    }
    rig.handle = n ? handle.divideScalar(n) : rig.Bolt.center.clone();
  }
  rigs.set(root, rig);
  return rig;
}
function chargingPalm(root, rig, side) {
  const point = new Vector3(0.041 * side, 0.06, 0.012);
  if (rig.handle)
    root.worldToLocal(rig.Bolt.o.localToWorld(point.copy(rig.handle)));
  point.x = side * Math.max(0.032, Math.abs(point.x));
  return point.add(wristOffset(side));
}
function handleRight(root, rig, phase) {
  const base = root.grips.nodes.RightHandGrip.position
    .clone()
    .add(wristOffset(1));
  const hand = rig.TriggerArm?.o;
  const goal = chargingPalm(root, rig, 1);
  const position = base.clone().lerp(goal, phase.charge);
  position.x += phase.release * 0.058;
  position.y += phase.release * 0.021;
  if (hand) hand.position.copy(position).sub(base);
  phase.right = position;
}
export function animateReload(root, p, first = false, stroke = 0) {
  const rig = rigs.get(root) || configure(root);
  const [withdraw, lateral, arc, strokeLength] =
    profile[root.grips?.key] || profile.ar;
  const key = root.grips?.key;
  const rightAction = key === "sniper" || key === "ar" || key === "sak";
  const beltFed = !!rig.Belt;
  if (rig.TriggerArm) rig.TriggerArm.o.position.copy(rig.TriggerArm.p);
  root.reloadPose = null;
  // An aborted or completed reload must never leave a translated magazine,
  // lid or support arm on the next shot/weapon switch.
  if (!p.reload && rig.last) {
    for(const key of ["Magazine","Belt","Cover","Bolt","SupportArm","TriggerArm"]) {
      const n=rig[key]; if(n){n.o.position.copy(n.p);n.o.rotation.copy(n.r);}
    }
    rig.last=0;
  }
  if (!p.reload && !rig.last) {
    if (rig.Bolt) rig.Bolt.o.position.z = rig.Bolt.p.z + strokeLength * stroke;
    if (key === "sniper" && rig.Bolt) {
      const lift = smooth(stroke / 0.29);
      const { o, p, r } = rig.Bolt;
      // Rotate about the bolt axis, then translate the handle and the
      // dominant hand together. Never move the supporting hand off the rail.
      o.rotation.z = r.z + 0.67 * lift;
      o.position.x = p.x + rig.Bolt.center.y * Math.sin(0.67 * lift);
      o.position.y = p.y + rig.Bolt.center.y * (1 - Math.cos(0.67 * lift));
      if (stroke > 0) {
        const phase = (root.reloadPose = {
          charge: lift,
          release: 4 * lift * (1 - lift),
          grab: 0,
          open: 0,
          reach: 0,
          t: 0,
        });
        handleRight(root, rig, phase);
      }
    }
    if (rig.Belt) {
      // Each discharge lifts the exposed belt up to the feed pawl and
      // oscillates the hanging links gently as the bolt comes back.
      rig.Belt.o.position.y = rig.Belt.p.y + 0.009 * stroke;
      rig.Belt.o.rotation.z = rig.Belt.r.z - 0.053 * stroke;
    }
    return 0;
  }
  const t = p.reload ? Math.max(0, 1 - p.reload / tuneWeapon(p.k).reload) : 0;
  const range = (a, b) => smooth((t - a) / (b - a)),
    hold = (a, b, c, d) => range(a, b) * (1 - range(c, d));
  const empty = p.ammo === 0 || p.k.w >= 2;
  const lift = hold(0, 0.18, 0.83, 1),
    grab = hold(beltFed ? 0.139 : 0.07, 0.222, 0.624, beltFed ? 0.697 : 0.73),
    pull = range(key === "smg" ? 0.211 : 0.223, key === "smg" ? 0.364 : 0.414),
    push = range(key === "smg" ? 0.474 : 0.457, 0.62),
    drop = pull - push,
    rack =
      +empty *
      hold(
        rightAction ? 0.736 : 0.711,
        0.795,
        0.803,
        key === "sniper" ? 0.886 : 0.861,
      ),
    latch = hold(0.098, 0.22, 0.64, 0.737),
    reach =
      +empty *
      +!rightAction *
      hold(beltFed ? 0.713 : 0.632, 0.766, 0.848, 0.961),
    charge =
      +empty *
      +rightAction *
      hold(0.658, 0.739, key === "sniper" ? 0.89 : 0.856, 0.97),
    release = 4 * charge * (1 - charge),
    rotate = hold(0.185, 0.329, 0.507, 0.63),
    seat = hold(0.57, 0.617, 0.625, 0.675),
    outward = lateral * drop,
    clear = hold(0.234, 0.31, 0.533, 0.613);
  // The insertion takes a distinct arc. Keep the magazine aligned with
  // the well until the catch clears, including on extended magazines.
  const dx = -outward * clear,
    dy = -withdraw * drop + 0.009 * seat;
  const dz = arc * 0.19 * rotate - 0.024 * hold(0.441, 0.51, 0.552, 0.619);
  function move(key, x, y, z, rx = 0, rz = 0, aroundCenter = false) {
    const node = rig[key];
    if (!node) return;
    const { o, p, r, center } = node;
    o.position.set(p.x + x, p.y + y, p.z + z);
    o.rotation.set(r.x + rx, r.y, r.z + rz);
    if (aroundCenter) {
      const local = center.clone().multiply(o.scale);
      o.position
        .add(local.clone().applyEuler(r))
        .sub(local.applyQuaternion(o.quaternion));
    }
  }
  const rock = arc * rotate * (key === "ar" ? 1.18 : key === "smg" ? 0.52 : 1);
  const magRoll = (beltFed ? -0.13 : -0.19) * drop;
  move("Magazine", dx, dy, dz, rock, magRoll, true);
  move(
    "Belt",
    dx - 0.017 * clear,
    dy - 0.017 * rotate,
    dz,
    0.13 * rotate,
    -0.28 * drop,
  );
  move("Cover", 0, 0, 0, -1.14 * latch);
  if (key === "sniper" && rig.Bolt) {
    const turn = 0.67 * hold(0.712, 0.758, 0.882, 0.918);
    const y = rig.Bolt.center.y;
    move(
      "Bolt",
      y * Math.sin(turn),
      y * (1 - Math.cos(turn)),
      strokeLength * rack,
      0,
      turn,
    );
  } else move("Bolt", 0, 0, strokeLength * rack);
  if (root.grips) {
    const n = root.grips.nodes;
    const local = (node) =>
      root.worldToLocal(node.getWorldPosition(new Vector3()));
    const mag = local(n.MagazineSocket);
    // Move inward relative to the *rotated* magazine, allowing the
    // curved magazine, slim stick and wide belt box to grip differently.
    const anchor = beltFed
      ? new Vector3(-0.043, -0.012, -0.013)
      : key === "ar" || key === "sak"
        ? new Vector3(-0.004, -0.015, -0.004)
        : key === "smg"
          ? new Vector3(0, -0.012, -0.009)
          : new Vector3(-0.007, -0.003, -0.009);
    if (rig.Magazine) anchor.applyQuaternion(rig.Magazine.o.quaternion);
    mag.add(anchor).add(wristOffset(-1));
    const handle = chargingPalm(root, rig, -1);
    let lidWeight = 0;
    const target = n.LeftHandGrip.position.clone().add(wristOffset(-1));
    target.lerp(mag, grab);
    if (beltFed && rig.Cover) {
      const { o, center } = rig.Cover;
      const lid = root.worldToLocal(o.localToWorld(center.clone()));
      lid.x -= 0.027;
      lid.z += 0.035;
      lidWeight =
        hold(0.025, 0.098, 0.153, 0.226) + hold(0.622, 0.671, 0.731, 0.772);
      target.lerp(lid, lidWeight);
    }
    target.lerp(handle, reach);
    const open =
      hold(0.037, 0.115, 0.13, 0.224) +
      hold(0.621, 0.687, 0.703, 0.77) +
      +!!(!rightAction && empty) * hold(0.833, 0.897, 0.923, 0.995);
    target.x -= open * (beltFed ? 0.017 : 0.041);
    target.y -= open * (beltFed ? 0 : 0.018);
    root.reloadPose = {
      point: target,
      charge,
      release,
      lid: lidWeight,
      magAngle: rock,
      magRoll,
      amount: 1,
      grab,
      open,
      reach,
      rack,
      drop,
      latch,
      t,
    };
    if (rightAction) handleRight(root, rig, root.reloadPose);
    if (rig.SupportArm) {
      rig.SupportArm.o.position
        .copy(target)
        .sub(n.LeftHandGrip.position)
        .sub(wristOffset(-1));
    }
  }
  if (first && t > rig.last) {
    for (const [mark, key, gain] of [
      [0.106, "rack", beltFed ? 0.39 : 0],
      [0.22, "eject", 1],
      [0.62, "insert", 1],
      [0.723, "insert", beltFed ? 0.58 : 0],
      [0.81, "rack", empty ? 1 : 0],
    ])
      if (gain && rig.last < mark && t >= mark) sound(key, gain);
  }
  rig.last = t;
  return lift;
}

// Additive pose before the optic constraint. All corrections vanish at full ADS.
export function animateHands(g, p, t, dt, kick, inspect, draw, drift) {
  const rig = rigs.get(g) || configure(g);

  const grip = g.grips;
  const weight = grip?.weight || 1;
  const profileRoll = (profile[grip?.key] || profile.ar)[4];
  const phase = g.reloadPose?.t || 0;
  const check = Math.sin(Math.PI * phase);
  const carry = 1 - (p.ads || 0);
  const speed = 1 - Math.exp((-dt * 16) / weight);
  rig.sway +=
    ((p.pose === 2 ? 0.016 : p.pose === 1 ? 0.041 : 0) - rig.sway) * speed;
  rig.turn += ((p.slide ? 0.28 : 0) - rig.turn) * speed;
  const step = p.motion || 0;
  const advance = step * Math.sin(p.seq || 0);
  const heartbeat = 0.0028 * Math.cos(2.7 * t) * drift * (1 - step);
  g.position.x += heartbeat + drift * (0.011 * advance + 0.07 * rig.turn);
  g.position.z +=
    drift * (0.009 * Math.sin(2 * (p.seq || 0)) * step - 0.2 * rig.sway);
  g.position.y -= drift * (rig.sway * 0.31 + rig.turn * 0.19);
  g.rotation.z +=
    drift * (rig.turn - 0.021 * advance) +
    carry *
      (profileRoll * check +
        0.12 * Math.sin(phase * Math.PI * 3) * check +
        draw * 0.34 +
        inspect * 0.17 * Math.sin(t * 4.5) +
        profileRoll * kick * 0.128);
  g.rotation.x +=
    carry * (check * 0.074 * Math.sin(phase * Math.PI * 5) - 0.077 * draw);
  g.rotation.y += carry * (0.12 * inspect * Math.cos(t * 4.3) + 0.09 * draw);
  if (grip?.key === "sniper") {
    const travel = rig.Bolt
      ? (rig.Bolt.o.position.z - rig.Bolt.p.z) / profile.sniper[3]
      : 0;
    g.rotation.z += 0.135 * travel * carry;
    g.position.y -= 0.044 * travel * carry;
  }
  for (const arm of g.children) {
    if (!arm.sleeve) continue;
    articulate(
      arm.skeleton.bones[0],
      arm.sleeve.side,
      grip,
      g.reloadPose,
      kick,
      inspect,
    );
  }
  if (p.k.skin === 4) {
    if ((p.streak || 0) > rig.streak) rig.pulse = 1;
    rig.pulse *= Math.exp(-dt * 3.45);
    rig.streak = p.streak || 0;
    g.traverse((o) => {
      if (o.material?.emissiveMap)
        o.material.emissiveIntensity =
          1.15 +
          0.12 * Math.min(rig.streak, 7) +
          kick * 0.72 +
          rig.pulse * 4.25;
    });
  }
}

// Solve wrist -> elbow -> shoulder in view space after the final ADS
// transform. Never pitch the upper sleeve with the gun. Its seam stays
// behind the near plane, even on ultrawide phones or a raised reload.
export function solveSleeves(g, camera) {
  const inverse = g.quaternion.clone().invert();
  for (const arm of g.children) {
    if (!arm.sleeve) continue;
    const { joint, side, axis, elbow, forearm, upperArm } = arm.sleeve;
    const wrist = joint.position
      .clone()
      .add(arm.position)
      .applyQuaternion(g.quaternion)
      .add(g.position);
    const base = new Vector3(
      side * 0.211,
      -0.204,
      Math.max(0.126, camera.near + 0.104),
    );
    const d = wrist.distanceTo(base);
    // The view camera has different perspective and shoulder depth from
    // the character camera. Distribute any extra reach evenly above and
    // below the elbow, preserving the elbow bend and joined sleeve.
    const reach = Math.max(1, d / (upperArm + forearm - 0.018));
    const bend = hinge(
      base,
      wrist,
      new Vector3(
        side * 0.59 +
          (side < 0
            ? g.grips?.performance?.elbowL || 0
            : g.grips?.performance?.elbowR || 0),
        -1,
        0.03,
      ),
      upperArm * reach,
      forearm * reach,
    );
    const fore = bend.clone().sub(wrist);
    const upper = base.clone().sub(bend);
    joint.scale.z = fore.length() / forearm;
    joint.quaternion
      .setFromUnitVectors(axis, fore.normalize())
      .premultiply(inverse);
    elbow.position
      .copy(bend)
      .sub(g.position)
      .applyQuaternion(inverse)
      .sub(arm.position);
    elbow.scale.z = upper.length() / upperArm;
    elbow.quaternion
      .setFromUnitVectors(axis, upper.normalize())
      .premultiply(inverse);
  }
}
