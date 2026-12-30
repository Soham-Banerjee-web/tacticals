// The upright carry is intentionally one-handed. Build it from the wrist up,
// allowing the elbow to find a natural angle under each weapon's mass.
// During play, the standard two-handed shoulder solver takes over.
import { Vector3, Quaternion, Matrix4, Euler } from "three";
import { solve } from "./grips.js";
import { handBasis, wristOffset, articulate } from "./gauntlet.js";
import { flexGlove } from "./digits.js";

const v = (...xyz) => new Vector3(...xyz);
const rotation = (x, y, z) =>
  new Quaternion().setFromEuler(new Euler(x, y, z, "YXZ"));

// Elevation and cant (radians), then grip out, drop and lead from the
// shoulder (metres). Keep long barrels clear of the face while turning.
const patrol = {
  ar: [1.184, 0.038, 0.142, 0.107, 0.209],
  sak: [1.138, 0.066, 0.143, 0.098, 0.215],
  smg: [1.244, -0.019, 0.128, 0.042, 0.211],
  sniper: [1.018, 0.073, 0.16, 0.158, 0.242],
  lmg: [1.084, 0.044, 0.149, 0.146, 0.244],
  minimi: [1.096, 0.037, 0.143, 0.139, 0.236],
};

export function guardSolve(root, gun, rig, p, inspection) {
  const { right, left } = rig;
  const { nodes, rake, key } = gun.grips;
  const [pitch, roll, spread, drop, lead] = patrol[key] || patrol.ar;
  const { breath, adjust, turn, drift, relax } = p;
  const frame = root.matrixWorld,
    scale = root.getWorldScale(v());
  const rot = root.getWorldQuaternion(new Quaternion());
  const point = (node) => root.worldToLocal(node.getWorldPosition(v()));
  const aim = rotation(
    pitch + 0.022 * breath + 0.043 * adjust - 0.096 * inspection + drift,
    -1.446 + 0.089 * turn + 0.097 * inspection,
    roll - 0.064 * adjust + 0.16 * inspection + 0.024 * breath,
  );
  const mount = point(right.upper).add(
    v(
      spread + 0.018 * inspection - 0.013 * adjust,
      -drop + 0.011 * breath + 0.02 * inspection + 0.009 * adjust,
      -lead - 0.024 * inspection + 0.012 * adjust,
    ),
  );
  const anchor = nodes.RightHandGrip.position;
  const origin = mount
    .sub(anchor.clone().applyQuaternion(aim))
    .applyMatrix4(frame);
  const q = rot.clone().multiply(aim);
  const matrix = new Matrix4().compose(origin, q, scale);
  const wrist = anchor.clone().add(wristOffset(1));
  const err = solve(
    right,
    wrist.clone().applyMatrix4(matrix),
    v(0.15, -1, 0.12).applyQuaternion(rot),
    q.clone().multiply(handBasis(1, rake)),
  );
  flexGlove(right, gun, matrix, wrist, 0);
  if (gun.parent !== right.hand) right.hand.add(gun);
  gun.matrixAutoUpdate = false;
  gun.matrix.copy(right.hand.matrixWorld).invert().multiply(matrix);
  gun.updateMatrixWorld(true);

  // The off hand relaxes next to the belt, thumb leading. Its cuff and palm
  // follow a virtual contact at the end of the forearm, independent of the rifle.
  const free = point(left.upper).add(
    v(-0.081 + 0.031 * relax, -0.54 + 0.045 * relax, -0.105 - 0.082 * relax),
  );
  const basis = rot
    .clone()
    .multiply(rotation(-1.303 + 0.17 * relax, 0.4, 0.126 - 0.28 * relax));
  const goal = free.applyMatrix4(frame);
  const off = solve(
    left,
    goal,
    v(-0.57, -0.19, 1).applyQuaternion(rot),
    basis.clone().multiply(handBasis(-1, 0.15, 1)),
  );
  const reach = wristOffset(-1);
  const proxy = new Matrix4()
    .compose(goal, basis, scale)
    .multiply(new Matrix4().makeTranslation(-reach.x, -reach.y, -reach.z));
  flexGlove(left, gun, proxy, reach, 0);
  if (left.contact) {
    articulate(left.contact.children[0], -1, null, {
      grab: 1,
      open: 1.14 - 0.24 * relax + 0.055 * breath,
    });
    left.contact.updateWorldMatrix(false, true);
  }
  gun.fitError = Math.max(err, off) / scale.x;
  gun.seating = gun.swing = 0;
  return true;
}
