// Presentation-only motion. Collision, recoil and aim always use simulation state.
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export function momentum(state, p, dt) {
  const dx = p.x - (state.x ?? p.x),
    dz = p.z - (state.z ?? p.z);
  state.x = p.x;
  state.z = p.z;
  if (
    !(dt > 0 && dt <= 0.15) ||
    Math.hypot(dx, dz) > Math.max(0.45, 11 * dt) ||
    (!p.hp && p.hp !== undefined)
  ) {
    state.forward = state.side = state.fore = state.lateral = 0;
    return state;
  }
  const yaw = p.yaw || 0,
    speed = Math.min(11, Math.hypot(dx, dz) / dt),
    len = Math.hypot(dx, dz) || 1;
  const f = ((Math.sin(yaw) * dx - Math.cos(yaw) * dz) * speed) / len;
  const s = ((Math.cos(yaw) * dx + Math.sin(yaw) * dz) * speed) / len;
  const prevF = state.forward || 0,
    prevS = state.side || 0;
  const response = 1 - Math.exp(-dt * 12),
    recovery = 1 - Math.exp(-dt * 7);
  state.forward = prevF + (f - prevF) * response;
  state.side = prevS + (s - prevS) * response;
  state.fore =
    (state.fore || 0) +
    (clamp((state.forward - prevF) / dt / 25, -1, 1) - (state.fore || 0)) *
      recovery;
  state.lateral =
    (state.lateral || 0) +
    (clamp((state.side - prevS) / dt / 25, -1, 1) - (state.lateral || 0)) *
      recovery;
  return state;
}
// Guests interpolate a bounded visual copy only. Never change host snapshots,
// hitboxes, inputs, replay records or the local camera.
export function presentRemote(cache, q, dt) {
  const old = cache.get(q.id);
  if (
    !old ||
    !q.hp ||
    !old.hp ||
    old.offline !== q.offline ||
    Math.hypot(q.x - old.x, q.y - old.y, q.z - old.z) > 1.5 ||
    !(dt > 0 && dt <= 0.15)
  ) {
    const next = {
      x: q.x,
      y: q.y,
      z: q.z,
      yaw: q.yaw,
      pitch: q.pitch,
      h: q.h,
      hp: q.hp,
      offline: q.offline,
    };
    cache.set(q.id, next);
    return q;
  }
  const a = 1 - Math.exp(-dt * 24);
  const dx = q.x - old.x,
    dy = q.y - old.y,
    dz = q.z - old.z;
  const dist = Math.hypot(dx, dy, dz),
    follow = Math.max(a, 1 - 0.28 / Math.max(0.001, dist));
  old.x += dx * follow;
  old.y += dy * follow;
  old.z += dz * follow;
  old.yaw += wrap(q.yaw - old.yaw) * a;
  old.pitch += (q.pitch - old.pitch) * a;
  old.h += (q.h - old.h) * a;
  old.hp = q.hp;
  old.offline = q.offline;
  return {
    ...q,
    x: old.x,
    y: old.y,
    z: old.z,
    yaw: old.yaw,
    pitch: old.pitch,
    h: old.h,
  };
}
