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
export function stride(actor, p, m, dt, dx, dz) {
  const { body, g } = actor;
  const a = (actor.gait ??= setup(body));
  if (a.skip) return;
  const distance = Math.hypot(dx, dz);
  if (!p.grounded || p.slide || p.pose === 2 || distance > 1 || dt > 0.18) {
    a.weight = 0;
    for (const leg of a.legs) leg.anchor = null;
    return;
  }
  a.saved = a.bones.map((b) => [b, b.position.clone(), b.quaternion.clone()]);
  const sprint = p.sprint || 0,
    crouch = p.pose === 1;
  const strideLength = crouch ? 0.93 : 1.43 + 0.59 * sprint;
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
  const length = strideLength * (1 - 0.29 * lateralTravel);
  a.phase = (a.phase + distance / length) % 1;
  const step = Math.sin(a.phase * 2 * Math.PI) * a.weight;
  const local = a.dir.clone().applyQuaternion(g.quaternion.clone().invert());
  const turn = local.x * a.weight;
  a.hips.rotateY(0.27 * turn + 0.088 * step);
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
    const rest = g.position
      .clone()
      .addScaledVector(
        right,
        side * ((crouch ? 0.17 : 0.128) + 0.077 * Math.abs(turn)),
      )
      .addScaledVector(forward, -side * 0.042);
    const contact = 0.39 - 0.12 * sprint;
    const reach = length * contact * 0.5;
    const landing = rest.clone().addScaledVector(a.dir, reach);
    const swing = MathUtils.clamp((phase - contact) / (1 - contact), 0, 1);
    if (!leg.anchor || phase < leg.phase || a.weight < 0.04)
      leg.anchor = landing.clone().addScaledVector(a.dir, -phase * length);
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
    foot.y =
      MathUtils.clamp(y, p.y - 0.19, p.y + 0.3) +
      0.096 +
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
          -0.12 * side - 0.35 * turn,
        ),
      );
    ankle.multiply(
      new Quaternion().setFromAxisAngle(
        v(1, 0, 0),
        -0.28 * Math.sin(2 * Math.PI * swing) * a.weight,
      ),
    );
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
