import { Vector3, Quaternion, MathUtils } from "three";
import { sampleIdle } from "./capture.js";
import { solve } from "./grips.js";

const vec = (...a) => new Vector3(...a);
const up = vec(0, 1, 0);
const smooth = MathUtils.smoothstep;
const poses = new WeakMap();

// These dimensions refer to the bundled 0.819 m leg rig. Let other GLBs
// keep their authored foot positions instead of forcing that skeleton.
function feet(root) {
  const hips = root.getObjectByName("Hips");
  const legs = ["Left", "Right"].map((side, index) => ({
    side: index === 0 ? -1 : 1,
    upper: root.getObjectByName(side + "Thigh"),
    elbow: root.getObjectByName(side + "Knee"),
    hand: root.getObjectByName(side + "Boot"),
  }));
  if (
    !hips?.isBone ||
    !legs.every(
      (l) =>
        l.upper?.parent === hips &&
        l.elbow?.parent === l.upper &&
        l.hand?.parent === l.elbow &&
        Math.abs(l.elbow.position.length() + l.hand.position.length() - 0.819) <
          0.01,
    )
  )
    return null;
  return { hips, legs };
}

function gesture(t, id, weight) {
  // Choose a new focus on each pause. The trigonometric seed keeps a
  // replay deterministic without making each member of a party mirror it.
  const duration = (4.35 + 0.24 * id) * (0.85 + 0.15 * weight);
  const cycle = Math.floor(t / duration);
  const u = t / duration - cycle;
  const seed = Math.abs(Math.sin((cycle + 1) * 9.173 + id * 5.34));
  const look = smooth(u, 0.05, 0.19) * (1 - smooth(u, 0.5, 0.81));
  const attention = smooth(u, 0.17, 0.4) * (1 - smooth(u, 0.58, 0.89));
  const inspect = seed < 0.38 ? attention * Math.min(0.81, 0.73 / weight) : 0;
  const adjust = seed > 0.73 ? attention * 0.76 : 0.28 * inspect;
  const scan =
    (cycle % 2 ? -1 : 1) * (0.21 + seed * 0.29) * look * (1 - inspect);
  return { inspect, adjust, scan };
}

export function readyPose(root, rig, gun, seconds, id = 0, seat = 0) {
  if (!rig) return { posture: {}, check: 0 };
  if (!poses.has(root)) poses.set(root, feet(root));
  const pose = poses.get(root);
  const weight = gun.grips?.weight || 1;
  const clock = seconds * [1, 1.06, 0.91][id % 3] + 1.63 * id + seat * 1.87;
  const shift = sampleIdle(clock);
  const { inspect, adjust, scan } = gesture(clock, id, weight);
  const load = MathUtils.clamp((weight - 0.72) / 0.62, 0, 1);
  const { head, spine } = rig;
  if (pose) {
    const { hips, legs } = pose;
    const spread = 0.154 + 0.022 * load;
    hips.position.set(
      shift.x,
      0.878 + shift.y - load * 0.012 - inspect * 0.006,
      shift.z,
    );
    hips.rotation.set(shift.pitch - 0.016 * load, shift.yaw, shift.roll, "YXZ");
    const parent = hips.parent;
    parent.updateWorldMatrix(true, true);
    const orientation = parent.getWorldQuaternion(new Quaternion());
    const scale = parent.getWorldScale(vec()).x;
    for (const leg of legs) {
      const s = leg.side;
      const goal = vec(
        s * spread,
        0.096,
        s * (0.068 + 0.014 * load),
      ).applyMatrix4(parent.matrixWorld);
      // Face the leading knee slightly outward. Rebuild the neutral chain
      // each tick so the last frame's solution cannot bias the new pole.
      leg.upper.quaternion.identity();
      leg.elbow.quaternion.identity();
      leg.hand.quaternion.identity();
      leg.upper.updateWorldMatrix(true, true);
      leg.error =
        solve(
          leg,
          goal,
          vec(s * 0.23, 0.12, -1).applyQuaternion(orientation),
          orientation
            .clone()
            .multiply(new Quaternion().setFromAxisAngle(up, -s * 0.15)),
        ) / scale;
    }
    rig.bootError = Math.max(legs[0].error, legs[1].error);
  }
  spine.rotateX(shift.spinePitch - 0.043 * load - 0.07 * inspect);
  spine.rotateY(shift.spineYaw + 0.22 * scan - 0.11 * inspect);
  spine.rotateZ(shift.spineRoll + 0.012 * adjust);
  head.rotateX(shift.headPitch - 0.35 * inspect - 0.11 * adjust);
  head.rotateY(shift.headYaw + 0.81 * scan + 0.16 * inspect);
  head.rotateZ(shift.headRoll - 0.056 * inspect);
  root.updateMatrixWorld(true);
  const posture = {
    pitch: shift.spinePitch * 0.57 + shift.pitch * 0.38 - 0.075 - 0.132 * load,
    adjust,
    carryYaw: 0.115 + 0.2 * scan + 0.42 * (shift.yaw + shift.spineYaw),
    carryRoll: 0.47 * (shift.roll + shift.spineRoll),
  };
  return { posture, check: inspect };
}
