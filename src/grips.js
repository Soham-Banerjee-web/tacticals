import { handBasis, wristOffset } from "./gauntlet.js";
import { flexGlove } from "./digits.js";
import {
  Vector3,
  Quaternion,
  Matrix4,
  Euler,
  Object3D,
  MathUtils,
} from "three";
const V = (...a) => new Vector3(...a),
  Q = () => new Quaternion(),
  clamp = MathUtils.clamp;
// Palm centre, handguard, stock height, magazine, weight and grip rake in gun space.
export const fits = {
  ar: [
    [0, -0.013, 0.015],
    [0, 0.049, -0.295],
    0.04,
    [0, -0.066, -0.114],
    1,
    0.14,
    [0, 0.014, -0.031],
  ],
  sak: [
    [0, -0.023, 0.04],
    [0, 0.052, -0.275],
    0.052,
    [0, -0.061, -0.105],
    0.93,
    0.17,
    [0, 0.013, -0.017],
  ],
  smg: [
    [0, 0.006, 0.037],
    [0, 0.027, -0.215],
    0.044,
    [0, -0.085, -0.096],
    0.72,
    0.08,
    [0, 0.039, -0.018],
  ],
  sniper: [
    [0, -0.004, 0.024],
    [0, 0.037, -0.236],
    0.029,
    [0, -0.057, -0.104],
    1.22,
    0.11,
    [0, 0.024, -0.032],
  ],
  lmg: [
    [0, -0.019, 0.014],
    [0, 0.031, -0.243],
    0.047,
    [0, -0.09, -0.115],
    1.34,
    0.2,
    [0, 0.014, -0.034],
  ],
  minimi: [
    [0, -0.019, 0.017],
    [0, 0.016, -0.215],
    0.043,
    [0, -0.057, -0.095],
    1.28,
    0.19,
    [0, 0.004, -0.021],
  ],
};
export function sockets(root, key, asset, k) {
  const [right, left, h, mag, weight, rake, trigger] = fits[key];
  const afg = root.getObjectByName("Norko");
  const guard = V(...left);
  const rise = asset.seat?.rise ?? 1;
  guard.y *= rise;
  guard.z += k.barrel === 2 ? 0.025 : k.barrel === 1 ? -0.012 : 0;
  const fore = afg
    ? afg.position
        .clone()
        .add(
          V(
            0,
            -0.009,
            (0.009 + (k.barrel === 2 ? 0.009 : k.barrel === 1 ? -0.007 : 0)) *
              afg.scale.z,
          ),
        )
    : guard;
  const magazine = root.getObjectByName("Magazine");
  const magPoint = V(...mag);
  if (magazine?.geometry) {
    const geo = magazine.geometry;
    if (!geo.boundingBox) geo.computeBoundingBox();
    geo.boundingBox.getCenter(magPoint);
    root.worldToLocal(magazine.localToWorld(magPoint));
  }
  const points = {
    RightHandGrip: V(...right).multiply(V(1, right[1] > 0 ? rise : 1, 1)),
    LeftHandGrip: fore.clone(),
    ShoulderStock: V(
      0,
      asset.seat ? h * 1.06 : h,
      asset.box.max.z - 0.012 + (k.stockType ? 0.009 : 0),
    ),
    TriggerPoint: V(...trigger).multiply(V(1, rise, 1)),
    SightAlignment: root.userData.sight?.clone() || asset.rail.clone(),
    MagazineSocket: magPoint,
    MuzzleSocket: root.userData.muzzle?.clone() || asset.muzzle.clone(),
    ForegripSocket: fore.clone(),
  };
  const nodes = {};
  for (const [name, p] of Object.entries(points)) {
    const node = new Object3D();
    node.name = name;
    node.position.copy(p);
    root.add(node);
    if (name === "MagazineSocket" && magazine) magazine.attach(node);
    nodes[name] = node;
  }
  // A socket is a node so live edits and glTF attachments share one coordinate space.
  // Match the pad on the second knuckle to the trigger face after
  // applying the weapon-specific cant of the dominant palm.
  const knuckle = V(0.039, 0.026, -0.014),
    rest = V(0.005, 0.026, -0.041).sub(knuckle);
  const target = points.TriggerPoint.clone().sub(points.RightHandGrip);
  target.x = 0.005;
  target.applyAxisAngle(V(1, 0, 0), rake * 0.72).sub(knuckle);
  const indexFit = {
    scale: clamp(target.length() / rest.length(), 0.91, 1.11),
    rotation: Q().setFromUnitVectors(rest.normalize(), target.normalize()),
  };
  return (root.grips = { nodes, weight, rake, key, afg: !!afg, indexFit });
}
const rigs = new WeakMap();
export function arms(root) {
  if (rigs.has(root)) return rigs.get(root);
  const bones = [];
  root.traverse((o) => {
    if (o.isBone) bones.push([o.name.toLowerCase().replace(/[^a-z]/g, ""), o]);
  });
  function limb(side) {
    const letter = side[0],
      pick = (...names) =>
        bones.find(([n]) =>
          names.some(
            (a) =>
              n.endsWith(side + a) ||
              n.endsWith(a + letter) ||
              (n.endsWith(letter + a) && n.startsWith("bip")),
          ),
        )?.[1];
    const hand = pick("hand", "wrist"),
      elbow = pick("elbow", "forearm", "lowerarm"),
      upper = pick("arm", "upperarm", "uparm");
    if (!hand || !upper || !elbow || upper === elbow) return null;
    return {
      hand,
      elbow,
      upper,
      shoulder: pick("shoulder", "clavicle") || upper,
    };
  }
  const rig = { right: limb("right"), left: limb("left") };
  rigs.set(root, rig);
  return rig;
}
function at(node) {
  return node.getWorldPosition(V());
}
function aim(bone, end, goal) {
  const from = at(bone);
  const rotation = Q().setFromUnitVectors(
    at(end).sub(from).normalize(),
    goal.clone().sub(from).normalize(),
  );
  rotation.multiply(bone.getWorldQuaternion(Q()));
  bone.quaternion.copy(
    bone.parent.getWorldQuaternion(Q()).invert().multiply(rotation),
  );
  bone.updateWorldMatrix(false, true);
}
// Law-of-cosines solution with a stable outboard elbow pole. Bone lengths never change.
export function hinge(base, goal, pole, a, b) {
  const axis = goal.clone().sub(base),
    length = clamp(axis.length(), Math.abs(a - b) + 0.0001, a + b - 0.0001);
  axis.normalize();
  const x = (a * a - b * b + length * length) / (2 * length);
  const bend = pole.clone().addScaledVector(axis, -pole.dot(axis));
  if (bend.lengthSq() < 1e-7) bend.set(0, 0, 1).cross(axis);
  return base
    .clone()
    .addScaledVector(axis, x)
    .addScaledVector(bend.normalize(), Math.sqrt(Math.max(0, a * a - x * x)));
}
export function solve(limb, wrist, pole, orientation) {
  const { upper, elbow, hand } = limb,
    base = at(upper),
    mid = at(elbow);
  const bend = hinge(
    base,
    wrist,
    pole,
    base.distanceTo(mid),
    mid.distanceTo(at(hand)),
  );
  aim(upper, elbow, bend);
  aim(elbow, hand, wrist);
  hand.quaternion.copy(
    hand.parent.getWorldQuaternion(Q()).invert().multiply(orientation),
  );
  hand.updateWorldMatrix(false, true);
  return at(hand).distanceTo(wrist);
}
export function carry(
  root,
  gun,
  p = {},
  inspection = 0,
  lift = 0,
  take = null,
) {
  const rig = arms(root);
  if (!gun.grips || !rig.left || !rig.right) return false;
  if (p.guardSolve) return p.guardSolve(root, gun, rig, p, inspection);
  if (gun.parent !== rig.right.hand) rig.right.hand.add(gun);
  const { nodes: n, weight, rake } = gun.grips;
  const world = root.matrixWorld,
    inv = world.clone().invert(),
    rot = root.getWorldQuaternion(Q()),
    scale = root.getWorldScale(V());
  const R = at(rig.right.upper).applyMatrix4(inv),
    L = at(rig.left.upper).applyMatrix4(inv);
  gun.grips.performance = take;
  const ads = take?.aim ?? (p.ads || 0),
    sprint = take?.run ?? (p.sprint || 0),
    prone = p.pose === 2 ? 1 : 0;
  const ready = 1 - (1 - ads) * (1 - prone) * (1 - (p.pose === 1 ? 0.44 : 0));
  const kick = clamp((p.action || 0) / 0.09, 0, 1);
  const adjust = p.adjust || 0;
  const [armPitch, armYaw, armRoll] = take?.spec.shoulder || [
    0.48, 0.31, -0.42,
  ];
  const swap = take?.swap || 0;
  const v = take?.v;
  const pitch =
    clamp(p.pitch || 0, -0.76, 0.76) * 0.84 -
    (0.31 * (1 - ready)) / weight +
    armPitch * sprint -
    0.63 * swap +
    (v ? v[4] * 0.092 + v[2] * 0.043 : 0) +
    0.5 * inspection +
    0.31 * lift +
    (0.047 * kick) / weight +
    0.065 * adjust;
  const yaw =
    (p.legYaw - p.yaw || 0) * prone +
    (p.carryYaw || 0) +
    0.32 * (1 - ready) +
    armYaw * sprint -
    0.126 * swap +
    (v ? v[5] * 0.064 : 0) +
    0.16 * inspection +
    0.15 * lift;
  const orientation = Q().setFromEuler(
    new Euler(
      pitch,
      yaw,
      (p.carryRoll || 0) -
        0.09 * (1 - ready) -
        0.46 * lift +
        0.32 * inspection -
        -armRoll * sprint +
        0.31 * swap +
        (v ? v[6] * 0.109 : 0),
      "YXZ",
    ),
  );
  const stock = R.clone().lerp(L, 0.14 + 0.13 * ready);
  stock.y +=
    -0.019 + 0.104 * ready + 0.024 * adjust - 0.079 * sprint - 0.092 * lift;
  stock.z -= 0.052 - 0.028 * ready - 0.018 * kick;
  if (v) {
    stock.x += v[1] * 0.016;
    stock.y += v[2] * 0.02 - 0.086 * swap;
    stock.z += v[3] * 0.027 + 0.016 * swap;
  }
  const pos = stock
    .clone()
    .sub(n.ShoulderStock.position.clone().applyQuaternion(orientation));
  const minY = prone ? 0.09 : 0.01;
  pos.y += Math.max(
    0,
    minY -
      pos.y -
      n.MuzzleSocket.position.clone().applyQuaternion(orientation).y,
  );
  const right = n.RightHandGrip.position.clone().add(wristOffset(1));
  const left = n.LeftHandGrip.position.clone().add(wristOffset(-1));
  const local = gun.reloadPose;
  left.z += 0.029 * adjust;
  if (local?.point) left.lerp(local.point, local.amount);
  if (local?.right) right.copy(local.right);
  // Keep the bore pointed at the target. Seat the stock deeper in the
  // shoulder pocket as the support arm approaches its extension limit.
  const reach =
    at(rig.left.upper).distanceTo(at(rig.left.elbow)) +
    at(rig.left.elbow).distanceTo(at(rig.left.hand));
  const delta = left.clone().applyQuaternion(orientation).add(pos).sub(L);
  gun.seating = Math.max(0, delta.length() - reach / scale.x + 0.008);
  pos.addScaledVector(delta.normalize(), -gun.seating);
  gun.swing = new Euler().setFromQuaternion(orientation, "YXZ").y - yaw;
  const q = rot.clone().multiply(orientation);
  const matrix = new Matrix4().compose(pos.applyMatrix4(world), q, scale);
  const rightError = solve(
    rig.right,
    right.clone().applyMatrix4(matrix),
    V(0.7 + (take?.elbowR || 0), -1, 0.25).applyQuaternion(rot),
    q.clone().multiply(handBasis(1, rake)),
  );
  const leftError = solve(
    rig.left,
    left.clone().applyMatrix4(matrix),
    V(-0.65 + (take?.elbowL || 0), -1, 0.2).applyQuaternion(rot),
    q.clone().multiply(handBasis(-1, rake, local?.grab || 0)),
  );
  flexGlove(rig.right, gun, matrix, right, kick);
  flexGlove(rig.left, gun, matrix, left, kick, adjust);
  gun.matrixAutoUpdate = false;
  gun.matrix.copy(gun.parent.matrixWorld).invert().multiply(matrix);
  gun.updateMatrixWorld(true);
  gun.fitError = Math.max(leftError, rightError) / scale.x;
  return true;
}
