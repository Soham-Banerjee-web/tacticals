import { supportPlane, gearMotion } from "./pose-quality.js";
import { Vector3, Quaternion, MathUtils } from "three";
import { sampleGait, sampleIdle } from "./capture.js";
import { solve } from "./grips.js";
import { ground } from "./sim.js";
const v = (...args) => new Vector3(...args);
const smooth = (x) => x * x * (3 - 2 * x);
// Keep the mixer pose intact. A paused clip can skip writing a track entirely.
export function restoreLegs(actor) {
  const gait = actor.gait;
  if (!gait?.saved) return;
  for (const [node, pos, q] of gait.saved) {
    node.position.copy(pos);
    node.quaternion.copy(q);
  }
  gait.saved = null;
}
function setup(body) {
  const hips = body.getObjectByName("Hips");
  const legs = ["Left", "Right"].map((s, i) => ({
    side: i ? 1 : -1,
    upper: body.getObjectByName(s + "Thigh"),
    elbow: body.getObjectByName(s + "Knee"),
    hand: body.getObjectByName(s + "Boot"),
  }));
  const bones = [hips, ...legs.flatMap((l) => [l.upper, l.elbow, l.hand])];
  if (bones.some((b) => !b?.isBone)) return { skip: true };
  return {
    hips,
    legs,
    phase: 0,
    dir: v(0, 0, -1),
    weight: 0,
    speed: 0,
    buffer: bones.map((node) => [node, v(), new Quaternion()]),
    velocity: v(),
    transfer: v(),
    yawVelocity: 0,
    settle: 0,
    landing: 0,
    airTime: 0,
    fall: 0,
    compression: 0,
  };
}
// Pivot in two short steps. The shoulder line stays aligned with aim,
// while the planted boot retains its world heading until toe-off.
const angle = (d) => Math.atan2(Math.sin(d), Math.cos(d));
const up = v(0, 1, 0);
function pivot(a, g, dt, moving) {
  const heading = g.rotation.y;
  if (moving || a.heading === undefined) {
    a.heading = heading;
    a.pivot = null;
    for (const leg of a.legs) {
      leg.yaw = heading;
      leg.lift = 0;
    }
    return 0;
  }
  const delta = angle(heading - a.heading);
  if (!a.pivot && Math.abs(delta) > 0.31) {
    const step = MathUtils.clamp(delta, -0.91, 0.91);
    a.pivot = { from: a.heading, step, time: 0 };
  }
  if (a.pivot) {
    const p = a.pivot;
    p.time = Math.min(1, p.time + dt / 0.355);
    // Keep up with fast look input without winding the spine.
    const twist = angle(heading - p.from);
    if (Math.abs(twist) > 1.32) {
      p.from = heading - Math.sign(twist) * 1.32;
      p.step = Math.sign(twist) * 0.96;
    }
    for (const leg of a.legs) {
      const lead = p.step * leg.side < 0;
      const u = MathUtils.clamp((p.time - (lead ? 0 : 0.46)) / 0.54, 0, 1);
      leg.yaw = p.from + smooth(u) * p.step;
      leg.lift = Math.sin(Math.PI * u) * 0.062;
    }
    a.heading = p.from + p.step * smooth(p.time);
    if (p.time >= 1) a.pivot = null;
  }
  return angle(a.heading - heading);
}

const clamp = MathUtils.clamp;
const clamp01 = (x) => clamp(x, 0, 1);
const tau = 2 * Math.PI;
const rightAxis = v(1, 0, 0);
const expStep = (rate, dt) => 1 - Math.exp(-rate * dt);
const finite = (x) => (Number.isFinite(x) ? x : 0);

// Estimate incoming vertical speed from positions too. A remote pose can
// arrive with zero vertical velocity on the actual landing frame.
function support(a, p, dt, distance) {
  const gap = dt > 0.18 || distance > Math.max(0.85, dt * 11);
  const airborne = !p.grounded && !p.vault;
  if (airborne && !gap) {
    a.airTime += dt;
    const descent = ((a.previousY ?? p.y) - p.y) / Math.max(0.001, dt);
    a.fall = Math.max(a.fall, descent, -finite(p.vy));
  }
  a.previousY = p.y;
  if (gap || p.slide || p.pose === 2 || !p.grounded) {
    a.weight =
      a.speed =
      a.yawVelocity =
      a.settle =
      a.landing =
      a.compression =
        0;
    a.heading = a.yaw = undefined;
    a.velocity.setScalar(0);
    a.transfer.setScalar(0);
    a.stopping = null;
    a.moving = false;
    if (gap || !airborne) a.fall = a.airTime = 0;
    for (const leg of a.legs) leg.foot = leg.anchor = leg.lockYaw = null;
    return false;
  }
  if (a.airTime > 0.04) {
    a.landing = clamp((a.fall - 0.7) * 0.022, 0, 0.132);
    a.landingTime = 0;
  }
  a.fall = a.airTime = 0;
  if (a.landing) {
    a.landingTime += dt;
    const u = a.landingTime * 13.2;
    a.compression = a.landing * u * Math.exp(1 - u);
    if (u > 8) a.compression = a.landing = 0;
  }
  a.compression = Math.max(a.compression, finite(p.dip) * 0.62);
  return true;
}

// Keep measured displacement separate from the momentum of the pelvis.
// The residual reverses on a stop, which gives the trunk its braking lean.
function inertia(a, g, dt, dx, dz, load) {
  const response = expStep(19 / load, dt);
  const velocity = v(dx, 0, dz)
    .multiplyScalar(1 / Math.max(0.001, dt))
    .clampLength(0, 9);
  const speed = velocity.length();
  const moving = speed > 0.075;
  const inverse = g.quaternion.clone().invert();
  const accel = velocity.clone().sub(a.velocity).applyQuaternion(inverse);
  const braking = accel.dot(a.velocity.clone().applyQuaternion(inverse)) < 0;
  a.velocity.lerp(velocity, expStep((braking ? 8 : 10) / load, dt));
  a.speed += (speed - a.speed) * response;
  a.transfer.lerp(accel.clampLength(0, 3.4), response);
  const heading = g.rotation.y;
  const rate = angle(heading - (a.yaw ?? heading)) / Math.max(0.001, dt);
  a.yaw = heading;
  a.yawVelocity +=
    (clamp(rate, -7, 7) - a.yawVelocity) * expStep(13 / load, dt);
  a.weight += ((moving ? clamp01(speed / 1.8) : 0) - a.weight) * response;
  if (moving) {
    const direction = velocity.normalize();
    if (a.dir.dot(direction) < -0.55 || a.weight < 0.1) a.dir.copy(direction);
    else a.dir.lerp(direction, response).normalize();
  }
  return { moving, local: a.dir.clone().applyQuaternion(inverse) };
}

// Mocap is expressed as offsets from the neutral pose. Direction, stance,
// impact and absolute placement remain under simulation control. Sample both
// profiles on the same footfall when crossing the walk / run boundary.
function capture(actor, a, crouch, sprint) {
  if (a.weight < 0.002) return {};
  const sample = actor.mocap ?? sampleGait;
  return (
    sample(
      a.phase,
      crouch ? "crouch" : sprint > 0.5 ? "run" : "walk",
      a.speed,
    ) || {}
  );
}

// The source shift is a standing performance, so ease it down during
// turns and tactical holds. Let each operator start at an independent
// point without advancing their animation according to the render rate.
function resting(actor, a, p, dt) {
  a.idleTime =
    (a.idleTime ?? (p.id || 0) * 2.91 + (p.k?.operator || 0) * 0.73) + dt;
  const target =
    a.moving || p.pose === 1
      ? 0
      : (1 - 0.75 * (p.ads || 0)) *
        (p.reload ? 0.23 : 1) *
        (a.pivot ? 0.17 : 1);
  const gain = target < (a.idle ?? target) ? 13 : 4.5;
  a.idle = (a.idle ?? 0) + (target - (a.idle ?? 0)) * expStep(gain, dt);
  if (a.idle < 0.001) return;
  const idle = (actor.idleCapture ?? sampleIdle)(a.idleTime);
  if (!idle) return;
  const amount = a.idle * (1 - a.weight);
  const hips = a.hips,
    spine = actor.rig?.spine;
  hips.position.x += clamp(finite(idle.x), -0.038, 0.038) * amount;
  hips.position.y += clamp(finite(idle.y), -0.016, 0.016) * amount;
  hips.position.z += clamp(finite(idle.z), -0.027, 0.027) * amount;
  const offset = (k) => clamp(finite(idle[k]), -0.1, 0.1) * amount;
  hips.rotateX(offset("pitch"));
  hips.rotateY(offset("yaw"));
  hips.rotateZ(offset("roll"));
  spine?.rotateX(offset("spinePitch"));
  spine?.rotateY(offset("spineYaw"));
  spine?.rotateZ(offset("spineRoll"));
  actor.rig?.head.rotateX(offset("headPitch") * 0.62);
  actor.rig?.head.rotateY(offset("headYaw") * 0.62);
  actor.rig?.head.rotateZ(offset("headRoll") * 0.62);
}

function balance(actor, a, p, local, captured, turn, lag, load) {
  const { hips, weight, transfer, compression } = a;
  const spine = actor.rig?.spine,
    head = actor.rig?.head;
  const strength = weight * (p.pose === 1 ? 0.63 : 1);
  const forward = -local.z;
  const cycle = a.phase * tau;
  // Left strike is phase 0. The weight moves onto the left leg through
  // midstance, then reverses as the right heel takes the next contact.
  const lateral = clamp(
    captured.x ?? -0.022 * Math.cos(cycle - 0.88),
    -0.055,
    0.055,
  );
  const fore = clamp(finite(captured.z), -0.041, 0.041);
  const upDown = clamp(
    captured.y ?? -0.017 * Math.sin(2 * cycle),
    -0.052,
    0.052,
  );
  const bank = clamp(a.yawVelocity * 0.012 * weight, -0.075, 0.075);
  const rotate =
    clamp(captured.yaw ?? 0.081 * Math.sin(cycle), -0.18, 0.18) * strength;
  const roll = clamp(finite(captured.roll), -0.13, 0.13) * strength;
  const pitch = clamp(finite(captured.pitch), -0.12, 0.12) * strength;
  const supportLoad = clamp01(
    Math.abs(transfer.z) * 0.28 + Math.abs(transfer.x) * 0.2,
  );
  const bend = compression * (p.pose === 1 ? 0.58 : 1);
  const swingX = (forward * lateral - local.x * fore) * strength;
  const swingZ = (local.x * lateral + forward * fore) * strength;
  const supportShift = a.pivot
    ? Math.sign(a.pivot.step) * Math.sin(2 * Math.PI * a.pivot.time) * 0.021
    : 0;
  // Remove the cyclic offsets of the original locomotion clip instead of
  // letting a second, differently timed bob beat against motion capture.
  const upright = MathUtils.smoothstep(hips.position.y, 0.67, 0.81);

  const clipWeight = weight * upright;
  hips.position.x -=
    (hips.position.x - clamp(a.centre.x, -0.12, 0.12)) * clipWeight;
  hips.position.y += (0.845 - hips.position.y) * clipWeight;
  hips.position.y +=
    strength * upDown -
    upright * (0.04 + 0.012 * weight) -
    bend -
    0.019 * supportLoad;
  hips.position.x += swingX + transfer.x * 0.005 + supportShift;
  hips.position.z += swingZ + transfer.z * 0.006;
  const twist = 0.25 * turn + 0.62 * lag + rotate * forward;
  hips.rotateY(twist);
  hips.rotateZ(roll + bank * 0.33);
  hips.rotateX(pitch - 0.34 * bend);
  const steady = 1 - (p.ads || 0) * 0.48;
  const residual=gearMotion((a.gear??={}), transfer, a.dt || .016, load);
  const torsoRoll =
    bank * 0.72 - residual.x * .34 -
    0.034 * transfer.x * load +
    strength * clamp(finite(captured.spineRoll), -0.14, 0.14);
  const torsoPitch =
    0.034 * transfer.z * load + residual.z * .38 -
    0.8 * bend +
    strength * clamp(finite(captured.spinePitch), -0.16, 0.16);
  spine?.rotateZ(torsoRoll * steady - roll * 0.44);
  spine?.rotateX(torsoPitch * steady - pitch * 0.35);
  spine?.rotateY(
    -0.86 * twist +
      strength *
        clamp(finite(captured.spineYaw), -0.18, 0.18) *
        forward *
        steady,
  );
  // Short neck counter-motion stabilises the eye line. The hand IK pass
  // that follows this function is free to maintain the original aim ray.
  const gaze = strength * (1 - (p.ads || 0) * 0.9) * 0.63;
  head?.rotateX(clamp(finite(captured.headPitch), -0.1, 0.1) * gaze);
  head?.rotateY(clamp(finite(captured.headYaw), -0.14, 0.14) * gaze);
  head?.rotateZ(clamp(finite(captured.headRoll), -0.12, 0.12) * gaze);
  head?.rotateZ(-0.52 * torsoRoll * steady - roll * 0.41);
  head?.rotateX(-0.51 * torsoPitch * steady - pitch * 0.48);
}

// Finish the swing already in flight when input stops, then recover the
// trailing foot. Moving both feet towards neutral at once looks like skating.
function brake(a, dt) {
  if (a.moving && a.legs.every((l) => l.foot)) {
    const [l, r] = a.legs;
    const first = l.foot.y >= r.foot.y ? l : r;
    a.stopping = { elapsed: 0, first };
    for (const leg of a.legs) leg.stopFrom = leg.foot.clone();
  }
  if (a.stopping) {
    a.stopping.elapsed += dt;
    if (a.stopping.elapsed > 0.267) a.stopping = null;
  }
}

function stepTarget(
  a,
  leg,
  g,
  right,
  forward,
  local,
  turn,
  map,
  length,
  contact,
  mocap,
  crouch,
  sprint,
) {
  const side = leg.side;
  const phase = (a.phase + (side > 0 ? 0.5 : 0)) % 1;
  const swing = clamp01((phase - contact) / (1 - contact));
  const ankleTurn = angle(leg.yaw - g.rotation.y);
  const rest = g.position
    .clone()
    .addScaledVector(
      right,
      side * ((crouch ? 0.17 : 0.131) + 0.079 * Math.abs(turn)),
    )
    .addScaledVector(forward, -side * 0.042);
  if (ankleTurn)
    rest.sub(g.position).applyAxisAngle(up, ankleTurn).add(g.position);
  const reach = length * contact * 0.5;
  const landing = rest.clone().addScaledVector(a.dir, reach);
  const yaw = g.rotation.y - 0.12 * side - 0.31 * turn + ankleTurn;
  const strike = phase < leg.phase || !leg.anchor;
  let foot,
    lock = 0,
    loft = 0,
    soleRoll = 0;
  leg.planted = false;
  if (a.moving) {
    if (strike) {
      // Account for the part of this frame after heel strike. No blending
      // with a moving rest pose while a boot is bearing the body's weight.
      leg.anchor = rest
        .clone()
        .addScaledVector(
          a.dir,
          (reach - phase * length) * Math.min(1, a.weight * 2),
        );
      leg.lockYaw = yaw;
    }
    if (phase < contact) {
      foot = leg.anchor.clone();
      leg.planted = true;
    } else {
      // A bounded travel-relative arc is stable even on a reversal where
      // the predicted next step can move to the opposite side in one frame.
      const offset = length * (0.5 * contact - phase + smooth(swing));
      foot = rest.clone().addScaledVector(a.dir, offset * a.weight);
      const toe = smooth(clamp01(swing / 0.14));
      if (leg.foot && toe < 1) foot.lerp(leg.foot, 1 - toe);
    }
    lock =
      angle((leg.lockYaw ?? yaw) - yaw) * (1 - smooth(clamp01(swing / 0.52)));
    const captured = side < 0 ? mocap.leftLift : mocap.rightLift;
    const lift = Number.isFinite(captured)
      ? clamp(captured, 0, 0.3) *
        smooth(clamp01(swing / 0.15)) *
        smooth(clamp01((1 - swing) / 0.16))
      : (crouch ? 0.072 : 0.105 + 0.105 * sprint) * Math.sin(Math.PI * swing);
    loft = lift * a.weight * (1 - 0.34 * Math.abs(turn));
    const along = -local.z * a.weight;
    soleRoll =
      along *
      (0.17 * Math.exp(-Math.pow(phase / 0.051, 2)) -
        0.28 * Math.sin(tau * swing) +
        0.17 * smooth(clamp01((swing - 0.79) / 0.21)));
  } else if (a.stopping) {
    const start = a.stopping.first === leg ? 0 : 0.132;
    const u = clamp01((a.stopping.elapsed - start) / 0.135);
    const span = Math.min(1, leg.stopFrom.distanceTo(rest) * 4);
    foot = leg.stopFrom.clone().lerp(rest, smooth(u));
    loft =
      Math.max(0, leg.stopFrom.y - rest.y - 0.096) * (1 - smooth(u)) +
      0.059 * span * Math.sin(Math.PI * u);
    leg.planted = u === 0 || u === 1;
    leg.anchor = null;
  } else {
    foot = rest;
    leg.anchor = null;
    leg.planted = leg.lift < 0.001;
  }
  leg.phase = phase;
  // A pivot beyond the ankle's safe reach unplants the boot, rather than
  // forcing a knee to cross the opposite thigh.
  const separation = foot.clone().sub(g.position).dot(right) * side;
  if (separation < 0.064) {
    foot.addScaledVector(right, side * (0.064 - separation));
    leg.planted = false;
  }
  const y = ground(map, foot.x, foot.z, g.position.y + 0.3);
  if (a.moving && swing > 0) {
    const next = ground(map, landing.x, landing.z, g.position.y + 0.3);
    loft += clamp(next - y, 0, 0.3) * Math.sin(Math.PI * swing);
  }
  const clearance =
    Math.abs(Math.sin(soleRoll)) * (soleRoll < 0 ? 0.119 : 0.067);
  foot.y =
    clamp(y, g.position.y - 0.19, g.position.y + 0.3) +
    0.096 +
    leg.lift +
    loft +
    clearance;
  const pole = forward
    .clone()
    .addScaledVector(right, 0.26 * side + 0.35 * turn);
  const ankle = new Quaternion().setFromAxisAngle(
    up,
    yaw + clamp(lock, -0.51, 0.51),
  );
  // Align the sole to the support plane without changing planted heading.
  // Fade out the adjustment during the aerial part of a step.
  const plane=supportPlane(map,foot.x,foot.z,g.position.y+.3);
  const inclination=new Quaternion().setFromUnitVectors(up,v(plane.x,plane.y,plane.z));
  const terrain=new Quaternion().slerp(inclination,leg.planted ? .85 : .36*(1-swing));
  ankle.premultiply(terrain);
  ankle.multiply(new Quaternion().setFromAxisAngle(rightAxis, soleRoll));
  Object.assign(leg, { foot, pole, ankle });
}

export function stride(actor, p, m, dt, dx, dz) {
  const { body, g } = actor;
  const a = (actor.gait ??= setup(body));
  if (a.skip) return;
  a.saved = a.buffer;
  for (const [node, pos, q] of a.saved) {
    pos.copy(node.position);
    q.copy(node.quaternion);
  }
  // Bounds include packs and extended arms, so their centre can sit
  // considerably ahead of the hip origin. Centre the animated body over
  // the collision capsule before solving the limbs. Keep this correction
  // when jumping or sliding so the torso cannot pop sideways on takeoff.
  a.centre ??= a.hips.parent.worldToLocal(g.getWorldPosition(v()));
  a.hips.position.z += clamp(a.centre.z, -0.23, 0.23);
  a.hips.position.x += clamp(a.centre.x, -0.12, 0.12);
  if (!support(a, p, dt, Math.hypot(dx, dz))) {
    a.hips.updateWorldMatrix(false, true);
    return;
  }
  a.dt=dt;
  const load = clamp(actor.held?.grips?.weight ?? 1, 0.81, 1.29);
  const sprint = clamp01(p.sprint || 0),
    crouch = p.pose === 1;
  const { moving, local } = inertia(a, g, dt, dx, dz, load);
  const lateral = Math.abs(local.x);
  const length = (crouch ? 1.06 : 1.61 + 0.74 * sprint) * (1 - 0.19 * lateral);
  const walk = MathUtils.smoothstep(a.speed, 1.65, 4.3);
  const contact =
    (crouch ? 0.435 : 0.407 - 0.135 * walk - 0.045 * sprint) *
    (1 - 0.14 * lateral);
  if (!moving) brake(a, dt);
  else {
    if (!a.moving) {
      a.phase = contact * 0.47;
      for (const leg of a.legs) {
        leg.anchor = leg.foot?.clone();
        leg.lockYaw = g.rotation.y;
      }
    }
    a.stopping = null;
    a.phase = (a.phase + Math.hypot(dx, dz) / length) % 1;
  }
  a.moving = moving;
  const turn = local.x * a.weight;
  const lag = pivot(a, g, dt, moving || !!a.stopping);
  const mocap = capture(actor, a, crouch, sprint);
  balance(actor, a, p, local, mocap, turn, lag, load);
  resting(actor, a, p, dt);
  g.updateMatrixWorld(true);
  const forward = v(0, 0, -1).applyQuaternion(g.quaternion);
  const right = v(1, 0, 0).applyQuaternion(g.quaternion);
  let drop = 0;
  for (const leg of a.legs) {
    stepTarget(
      a,
      leg,
      g,
      right,
      forward,
      local,
      turn,
      m,
      length,
      contact,
      mocap,
      crouch,
      sprint,
    );
    const hip = leg.upper.getWorldPosition(v()),
      knee = leg.elbow.getWorldPosition(v());
    const span =
      hip.distanceTo(knee) +
      knee.distanceTo(leg.hand.getWorldPosition(v())) -
      0.004;
    const offset = (hip.x - leg.foot.x) ** 2 + (hip.z - leg.foot.z) ** 2;
    drop = Math.max(
      drop,
      hip.y - leg.foot.y - Math.sqrt(Math.max(0, span * span - offset)),
    );
  }
  a.settle = Math.min(0.145, Math.max(drop, a.settle * Math.exp(-dt * 12)));
  a.hips.position.y -= a.settle;
  a.hips.updateWorldMatrix(false, true);
  for (const leg of a.legs)
    leg.error = solve(leg, leg.foot, leg.pole, leg.ankle);
}
