import { Vector3, Quaternion, MathUtils } from "three";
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
  return { hips, bones, legs, phase: 0, dir: v(0, 0, -1), weight: 0 };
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
export function stride(actor, p, m, dt, dx, dz) {
  const { body, g } = actor;
  const a = (actor.gait ??= setup(body));
  if (a.skip) return;
  const distance = Math.hypot(dx, dz);
  if (!p.grounded || p.slide || p.pose === 2 || distance > 1 || dt > 0.18) {
    a.weight = 0;
    a.heading = undefined;
    a.velocity = null;
    a.transfer = null;
    a.settle = 0;
    for (const leg of a.legs) {
      leg.anchor = null;
      leg.lockYaw = undefined;
    }
    return;
  }
  a.saved = a.bones.map((b) => [b, b.position.clone(), b.quaternion.clone()]);
  const sprint = p.sprint || 0,
    crouch = p.pose === 1;
  const strideLength = crouch ? 1.06 : 1.61 + 0.74 * sprint;
  const moving = distance > 0.0001;
  const response = 1 - Math.exp(-18 * dt);
  a.weight += ((moving ? 1 : 0) - a.weight) * response;
  if (moving) {
    const direction = v(dx, 0, dz).normalize();
    if (a.dir.dot(direction) < -0.5 || a.weight < 0.25) a.dir.copy(direction);
    else a.dir.lerp(direction, response).normalize();
  }
  const lateralTravel = Math.abs(
    a.dir.dot(v(1, 0, 0).applyQuaternion(g.quaternion)),
  );
  // Keep takeoff cadence proportional to distance, even when the clip
  // switches from running to reloading or the player starts backpedalling.
  const length = strideLength * (1 - 0.19 * lateralTravel);
  a.phase = (a.phase + distance / length) % 1;
  const step = Math.sin(a.phase * 2 * Math.PI) * a.weight;
  const local = a.dir.clone().applyQuaternion(g.quaternion.clone().invert());
  const turn = local.x * a.weight;
  const lag = pivot(a, g, dt, moving || a.weight > 0.12);
  const velocity = v(dx, 0, dz)
    .multiplyScalar(1 / Math.max(0.001, dt))
    .clampLength(0, 9);
  a.velocity ??= velocity.clone();
  const accel = velocity
    .clone()
    .sub(a.velocity)
    .applyQuaternion(g.quaternion.clone().invert());
  a.velocity.lerp(velocity, 1 - Math.exp(-7 * dt));
  a.transfer ??= v();
  a.transfer.lerp(accel.clampLength(0, 3), response);
  actor.rig?.spine.rotateZ(-0.028 * a.transfer.x);
  actor.rig?.spine.rotateX(0.027 * a.transfer.z);
  a.hips.position.z += 0.005 * a.transfer.z;
  a.hips.position.x += 0.006 * a.transfer.x;
  a.hips.rotateY(0.27 * turn + 0.088 * step + 0.62 * lag);
  actor.rig?.spine.rotateY(-0.62 * lag);
  a.hips.position.y -= crouch
    ? 0
    : 0.045 + 0.025 * a.weight + 0.023 * Math.abs(step);
  a.hips.position.x += 0.022 * step;
  actor.rig?.spine.rotateY(-0.21 * turn - 0.065 * step);
  g.updateMatrixWorld(true);
  const forward = v(0, 0, -1).applyQuaternion(g.quaternion);
  const right = v(1, 0, 0).applyQuaternion(g.quaternion);
  let drop = 0;
  for (const leg of a.legs) {
    const side = leg.side,
      phase = (a.phase + (side > 0 ? 0.5 : 0)) % 1;
    const ankleTurn = angle(leg.yaw - g.rotation.y);
    const rest = g.position
      .clone()
      .addScaledVector(
        right,
        side * ((crouch ? 0.17 : 0.128) + 0.077 * Math.abs(turn)),
      )
      .addScaledVector(forward, -side * 0.042);
    if (ankleTurn)
      rest.sub(g.position).applyAxisAngle(up, ankleTurn).add(g.position);
    const contact =
      (crouch ? 0.45 : 0.347 - 0.112 * sprint) * (1 - 0.14 * lateralTravel);
    const reach = length * contact * 0.5;
    const landing = rest.clone().addScaledVector(a.dir, reach);
    const swing = MathUtils.clamp((phase - contact) / (1 - contact), 0, 1);
    const touch = !leg.anchor || phase < leg.phase || a.weight < 0.04;
    const requestedYaw = g.rotation.y - 0.12 * side - 0.31 * turn + ankleTurn;
    if (touch) {
      leg.anchor = landing.clone().addScaledVector(a.dir, -phase * length);
      leg.lockYaw = requestedYaw;
    }
    const planted = 1 - smooth(MathUtils.clamp(swing / 0.62, 0, 1));
    const lock =
      angle((leg.lockYaw ?? requestedYaw) - requestedYaw) * planted * a.weight;
    leg.phase = phase;
    const foot = leg.anchor
      .clone()
      .lerp(landing.addScaledVector(a.dir, (1 - phase) * length), smooth(swing))
      .lerp(rest, 1 - a.weight);
    // Short side steps keep each boot outside the opposite knee.
    const separation = foot.clone().sub(g.position).dot(right) * side;
    if (separation < 0.071)
      foot.addScaledVector(right, side * (0.071 - separation));
    const y = ground(m, foot.x, foot.z, p.y + 0.3);
    // Probe one step ahead during swing to clear risers before the toe
    // reaches their vertical face. Ignore walls above the step height.
    const next = swing > 0 ? ground(m, landing.x, landing.z, p.y + 0.3) : y;
    const stair =
      Math.max(0, Math.min(0.3, next - y)) * Math.sin(Math.PI * swing);
    const along = -local.z * a.weight;
    const soleRoll =
      along *
      (0.18 * Math.exp(-Math.pow(phase / 0.051, 2)) -
        0.28 * Math.sin(2 * Math.PI * swing) +
        0.17 * smooth(MathUtils.clamp((swing - 0.79) / 0.21, 0, 1)));
    const toeClearance =
      Math.abs(Math.sin(soleRoll)) * (soleRoll < 0 ? 0.119 : 0.067);
    foot.y =
      MathUtils.clamp(y, p.y - 0.19, p.y + 0.3) +
      0.096 +
      leg.lift +
      stair +
      toeClearance +
      Math.sin(Math.PI * swing) *
        (0.105 + 0.105 * sprint) *
        a.weight *
        (1 - 0.42 * Math.abs(turn));
    const pole = forward
      .clone()
      .addScaledVector(right, 0.26 * side + 0.35 * turn);
    const ankle = g.quaternion
      .clone()
      .multiply(
        new Quaternion().setFromAxisAngle(
          v(0, 1, 0),
          -0.12 * side -
            0.31 * turn +
            ankleTurn +
            MathUtils.clamp(lock, -0.51, 0.51),
        ),
      );
    ankle.multiply(new Quaternion().setFromAxisAngle(v(1, 0, 0), soleRoll));
    Object.assign(leg, { foot, pole, ankle });
    const hip = leg.upper.getWorldPosition(v()),
      knee = leg.elbow.getWorldPosition(v());
    const span =
      hip.distanceTo(knee) +
      knee.distanceTo(leg.hand.getWorldPosition(v())) -
      0.004;
    const lateral = (hip.x - foot.x) ** 2 + (hip.z - foot.z) ** 2;
    drop = Math.max(
      drop,
      hip.y - foot.y - Math.sqrt(Math.max(0, span ** 2 - lateral)),
    );
  }
  // Move the pelvis before solving both legs. The hip can settle faster
  // than it rises, so neither knee snaps straight at heel contact.
  a.settle = Math.min(
    0.136,
    Math.max(drop, (a.settle || 0) * Math.exp(-dt * 12)),
  );
  a.hips.position.y -= a.settle;
  a.hips.updateWorldMatrix(false, true);
  for (const leg of a.legs) {
    leg.error = solve(leg, leg.foot, leg.pole, leg.ankle);
  }
}
