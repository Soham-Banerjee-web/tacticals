import { ground } from "./sim.js";
// Support-plane gradient estimated at the actual ankle. Avoid tilting a
// planted boot across the top of a step, crate edge or other discontinuity.
export function supportPlane(m, x, z, y, span = 0.12) {
  if (m.id !== 3) return { x: 0, y: 1, z: 0 };
  const h = ground(m, x, z, y),
    a = ground(m, x - span, z, y),
    b = ground(m, x + span, z, y),
    c = ground(m, x, z - span, y),
    d = ground(m, x, z + span, y);
  if ([a, b, c, d].some((v) => Math.abs(v - h) > 0.105))
    return { x: 0, y: 1, z: 0 };
  const dx = (b - a) / (2 * span),
    dz = (d - c) / (2 * span);
  const length = Math.hypot(dx, 1, dz);
  return { x: -dx / length, y: 1 / length, z: -dz / length };
}
// Damped bounded secondary movement. State is presentation-only.
export function gearMotion(s, accel, dt, weight = 1) {
  if (!(dt > 0 && dt < 0.18)) {
    s.x = s.z = s.vx = s.vz = 0;
    return s;
  }
  const k = 17 / Math.sqrt(weight),
    e = Math.exp(-k * dt);
  for (const axis of ["x", "z"]) {
    const target = Math.max(
      -0.065,
      Math.min(0.065, (accel[axis] || 0) * 0.018),
    );
    const v = "v" + axis,
      d = (s[axis] || 0) - target,
      u = (s[v] || 0) + k * d;
    s[axis] = target + (d + u * dt) * e;
    s[v] = ((s[v] || 0) - k * u * dt) * e;
  }
  return s;
}
