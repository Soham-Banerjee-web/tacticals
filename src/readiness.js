import { Vector3, Quaternion, MathUtils } from "three";
import { sampleIdle } from "./capture.js";
import { guardSolve } from "./guard.js";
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

// Lead boot, stance width, hip bias and yaw per operator. The rifleman
// rests on the right heel. The scout leads with the other foot and the
// heavy gunner plants a wider, less staggered base.
const stances = [
  {
    spread: 0.181,
    step: 0.102,
    bias: 0.041,
    twist: -0.154,
    roll: 0.024,
    knee: 0.32,
    chest: 0.035,
    gaze: -0.16,
  },
  {
    spread: 0.166,
    step: -0.118,
    bias: -0.037,
    twist: 0.073,
    roll: -0.021,
    knee: 0.27,
    chest: -0.144,
    gaze: -0.366,
  },
  {
    spread: 0.214,
    step: 0.056,
    bias: 0.018,
    twist: -0.055,
    roll: 0.012,
    knee: 0.39,
    chest: 0.096,
    gaze: -0.205,
  },
];

function gesture(t, id, weight) {
  const duration = (5.7 + 0.43 * id) * (0.85 + 0.15 * weight);
  const cycle = Math.floor(t / duration),
    u = t / duration - cycle;
  const seed = Math.abs(Math.sin((cycle + 1) * 9.173 + id * 5.34));
  const window = (a, b, c, d) => smooth(u, a, b) * (1 - smooth(u, c, d));
  const look = window(0.07, 0.23, 0.56, 0.78);
  const attention = window(0.16, 0.37, 0.54, 0.84);
  const inspect =
    cycle !== 0 && seed < 0.56 ? attention * Math.min(0.95, 0.81 / weight) : 0;
  const adjust =
    seed > 0.69 ? window(0.2, 0.33, 0.46, 0.65) * 0.76 : 0.18 * inspect;
  const scan =
    (cycle % 2 ? -1 : 1) * (0.14 + seed * 0.22) * look * (1 - inspect);
  const relax =
    0.35 + 0.23 * Math.sin(1.47 * t) + 0.41 * window(0.29, 0.49, 0.68, 0.9);
  return { inspect, adjust, scan, relax };
}

// The boots sit at different depths in the three source skins. Measure
// the underside of each in its own bind space once per operator.
function soles(root, legs) {
  root.traverse((mesh) => {
    if (!mesh.isSkinnedMesh) return;
    const { skinIndex, skinWeight, position } = mesh.geometry.attributes;
    for (const leg of legs) {
      const i = mesh.skeleton.bones.indexOf(leg.hand);
      if (i < 0) continue;
      const bind = mesh.skeleton.boneInverses[i]
          .clone()
          .multiply(mesh.bindMatrix),
        point = vec();
      for (let j = 0; j < position.count; j++) {
        if (skinIndex.getX(j) !== i || skinWeight.getX(j) < 0.8) continue;
        const depth = -point.fromBufferAttribute(position, j).applyMatrix4(bind)
          .y;
        if (depth > 0.06 && depth < 0.14)
          leg.depth = Math.max(leg.depth || 0, depth);
      }
    }
  });
}

function plant(root, rig, pose, s, load, inspect, shift) {
  const { hips, legs } = pose;
  const parent = hips.parent;
  const floor = parent.worldToLocal(root.getWorldPosition(vec())).y;
  const splay = s.spread + 0.009 * load;
  hips.position.set(
    s.bias + 0.75 * shift.x,
    0.895 + 0.48 * shift.y - 0.008 * load - 0.005 * inspect,
    0.75 * shift.z,
  );
  hips.rotation.set(
    0.65 * shift.pitch - 0.011 * load,
    s.twist + 0.55 * shift.yaw,
    s.roll + 0.48 * shift.roll,
    "YXZ",
  );
  for (const leg of legs) {
    const sign = leg.side;
    leg.goal = vec(sign * splay, floor + (leg.depth || 0.1), sign * s.step);
    // Prevent extension pops by solving the permitted hip height before
    // placing either boot. Both legs share the same pelvis correction.
    const hip = leg.upper.position.clone().applyQuaternion(hips.quaternion);
    const span = leg.goal.clone().sub(hip).sub(hips.position);
    const limit =
      leg.elbow.position.length() + leg.hand.position.length() - 0.004;
    const rise = Math.sqrt(
      Math.max(0, limit * limit - span.x * span.x - span.z * span.z),
    );
    hips.position.y = Math.min(hips.position.y, leg.goal.y - hip.y + rise);
  }
  parent.updateWorldMatrix(true, true);
  const orientation = parent.getWorldQuaternion(new Quaternion()),
    scale = parent.getWorldScale(vec()).x;
  for (const leg of legs) {
    const sign = leg.side;
    leg.upper.quaternion.identity();
    leg.elbow.quaternion.identity();
    leg.hand.quaternion.identity();
    leg.upper.updateWorldMatrix(true, true);
    leg.error =
      solve(
        leg,
        leg.goal.applyMatrix4(parent.matrixWorld),
        vec(sign * s.knee, 0.1, -1).applyQuaternion(orientation),
        orientation
          .clone()
          .multiply(
            new Quaternion().setFromAxisAngle(
              up,
              -sign * 0.22 + s.twist * 0.39,
            ),
          ),
      ) / scale;
  }
  rig.bootError = Math.max(legs[0].error, legs[1].error);
}

export function readyPose(root, rig, gun, seconds, id = 0, seat = 0) {
  if (!rig) return { posture: {}, check: 0 };
  if (!poses.has(root)) {
    const pose = feet(root);
    if (pose) soles(root, pose.legs);
    poses.set(root, pose);
  }
  const pose = poses.get(root),
    s = stances[id] || stances[0];
  const weight = gun.grips?.weight || 1;
  const clock = seconds * [1, 1.06, 0.91][id % 3] + 1.63 * id + seat * 1.87;
  const shift = sampleIdle(clock);
  const { inspect, adjust, scan, relax } = gesture(clock, id, weight);
  const load = MathUtils.clamp((weight - 0.72) / 0.62, 0, 1);
  const { head, spine } = rig;
  if (pose) plant(root, rig, pose, s, load, inspect, shift);
  const raised = id === 0;
  const breath = Math.sin(clock * 1.52 - 0.38);
  spine.rotateX(
    0.61 * shift.spinePitch - 0.031 * load - 0.046 * inspect + 0.038,
  );
  spine.rotateY(
    s.chest +
      0.55 * shift.spineYaw +
      0.18 * scan +
      (raised ? -0.068 : 0.075) * inspect,
  );
  spine.rotateZ(0.67 * shift.spineRoll + 0.014 * adjust - 0.7 * s.roll);
  head.rotateX(
    0.57 * shift.headPitch - 0.226 * inspect - 0.046 * adjust + 0.016,
  );
  head.rotateY(
    s.gaze +
      0.48 * shift.headYaw +
      0.81 * scan +
      (raised ? -0.46 : 0.18) * inspect,
  );
  head.rotateZ(0.63 * shift.headRoll - 0.042 * inspect + 0.022 * breath);
  root.updateMatrixWorld(true);
  const turn = 0.44 * (shift.yaw + shift.spineYaw) + 0.18 * scan;
  const drift = 0.5 * shift.spinePitch + 0.38 * shift.pitch;
  if (raised && pose)
    return {
      posture: { guardSolve, adjust, turn, drift, breath, relax },
      check: inspect,
    };
  const patrol = id === 1;
  const posture = {
    pitch: drift + (patrol ? -0.381 : -0.046) - 0.109 * load + 0.022 * breath,
    adjust,
    carryYaw: (patrol ? 0.294 : 0.414) + turn,
    carryRoll:
      (patrol ? 0.166 : -0.096) + 0.47 * (shift.roll + shift.spineRoll),
  };
  return { posture, check: inspect };
}
