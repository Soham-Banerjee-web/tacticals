import * as T from "three";
import { V } from "./models.js";
import { floor } from "./sim.js";
const nodes = [
  "Hips",
  "Spine",
  "Head",
  "LeftArm",
  "LeftElbow",
  "LeftHand",
  "RightArm",
  "RightElbow",
  "RightHand",
  "LeftThigh",
  "LeftKnee",
  "LeftBoot",
  "RightThigh",
  "RightKnee",
  "RightBoot",
];
const radii = [
  0.14, 0.165, 0.142, 0.11, 0.078, 0.07, 0.11, 0.078, 0.07, 0.108, 0.085, 0.09,
  0.108, 0.085, 0.09,
];
const next = [1, 2, -1, 4, 5, -1, 7, 8, -1, 10, 11, -1, 13, 14, -1];
// Sphere contacts against the same floor, stairs and solid cover as movement.
function contact(body, m) {
  const { p, last, r } = body;
  let onFloor = false;
  const base = floor(m, p.x, p.z) + r;
  if (p.y < base) {
    p.y = base;
    onFloor = true;
  }
  for (const b of m.boxes) {
    const x = p.x - b.x,
      y = p.y - (b.base + b.h * 0.5),
      z = p.z - b.z;
    const dx = b.w * 0.5 + r - Math.abs(x),
      dy = b.h * 0.5 + r - Math.abs(y),
      dz = b.d * 0.5 + r - Math.abs(z);
    if (dx <= 0 || dy <= 0 || dz <= 0) continue;
    if (dy <= dx && dy <= dz) {
      p.y += y > 0 ? dy : -dy;
      onFloor ||= y > 0;
    } else if (dx <= dz) p.x += x > 0 ? dx : -dx;
    else p.z += z > 0 ? dz : -dz;
  }
  if (onFloor) {
    last.x += (p.x - last.x) * 0.16;
    last.z += (p.z - last.z) * 0.16;
    last.y = p.y;
  }
}
// Hand the live skeleton to a small position-based solver. No mesh swap.
export function collapse(actor, q, hit, world) {
  if (!actor?.rig) return null;
  const bones = nodes.map((n) => actor.body.getObjectByName(n));
  if (bones.some((b, i) => !b?.isBone || (i && !bones.includes(b.parent))))
    return null;
  actor.held?.removeFromParent();
  const g = actor.g;
  g.visible = true;
  g.position.copy(q);
  g.updateMatrixWorld(true);
  const push = hit?.d || V(-Math.sin(q.yaw), 0.18, Math.cos(q.yaw));
  const points = bones.map((bone, i) => {
    const p = bone.getWorldPosition(V()),
      rest = bone.getWorldQuaternion(new T.Quaternion());
    const force = i === 2 && hit?.head ? 3.3 : i < 9 ? 1.65 : 0.36;
    const velocity = push.clone().multiplyScalar(force);
    velocity.y += 0.25;
    velocity.x += 0.27 * Math.sin(3 * i + q.id);
    velocity.z += 0.17 * Math.cos(i + q.id);
    return {
      p,
      last: p.clone().addScaledVector(velocity, -1 / 90),
      r: radii[i],
      bone,
      rest,
    };
  });
  const links = [];
  function link(i, j, strength = 1) {
    const a = points[i].p,
      b = points[j].p;
    links.push({ a, b, length: a.distanceTo(b), strength });
  }
  for (let i = 1; i < bones.length; i++)
    link(i, bones.indexOf(bones[i].parent));
  for (const [i, j] of [
    [3, 6],
    [3, 2],
    [6, 2],
    [0, 3],
    [0, 6],
    [9, 12],
    [1, 9],
    [1, 12],
    [3, 9],
    [6, 12],
    [0, 2],
  ])
    link(i, j);
  for (const [i, j] of [
    [3, 5],
    [6, 8],
    [9, 11],
    [12, 14],
    [4, 7],
    [10, 13],
  ])
    link(i, j, 0.042);
  const delta = V(),
    inv = new T.Quaternion(),
    rotation = new T.Quaternion();
  for (let i = 0; i < points.length; i++) {
    const b = points[i];
    b.target = next[i] === -1 ? null : points[next[i]].p;
    if (b.target) b.axis = b.target.clone().sub(b.p).normalize();
    else b.relative = b.bone.quaternion.clone();
  }
  const qBase = q.y,
    inverse = new T.Matrix4();
  let life = 4.2,
    acc = 0;
  const step = 1 / 90;
  function integrate() {
    for (const b of points) {
      delta.subVectors(b.p, b.last).multiplyScalar(0.988).clampLength(0, 0.115);
      b.last.copy(b.p);
      b.p.add(delta);
      b.p.y -= 9.81 * step * step;
    }
    for (let pass = 0; pass < 6; pass++) {
      for (const { a, b, length, strength } of links) {
        delta.subVectors(b, a);
        delta.multiplyScalar(
          0.5 * strength * (1 - length / Math.max(0.0001, delta.length())),
        );
        a.add(delta);
        b.sub(delta);
      }
      if (pass === 1 || pass === 5) for (const b of points) contact(b, world);
    }
  }
  return {
    points,
    step(dt) {
      life -= dt;
      if (life <= 0) return false;
      if (life > 1.25) {
        acc += Math.min(dt, 0.1);
        while (acc >= step) {
          integrate();
          acc -= step;
        }
        for (const b of points) {
          const bone = b.bone,
            par = bone.parent;
          bone.position
            .copy(b.p)
            .applyMatrix4(inverse.copy(par.matrixWorld).invert());
          if (b.target) {
            delta.subVectors(b.target, b.p).normalize();
            rotation.setFromUnitVectors(b.axis, delta).multiply(b.rest);
            bone.quaternion
              .copy(par.getWorldQuaternion(inv).invert())
              .multiply(rotation);
          } else bone.quaternion.copy(b.relative);
          bone.updateWorldMatrix(false, false);
        }
      } else if (life < 0.55) g.position.y = qBase - 0.52 * (1 - life / 0.55);
      return true;
    },
    dispose() {
      g.removeFromParent();
      actor.mixer.stopAllAction();
      actor.mixer.uncacheRoot(actor.body);
      actor.body.traverse((o) => o.skeleton?.dispose());
    },
  };
}
