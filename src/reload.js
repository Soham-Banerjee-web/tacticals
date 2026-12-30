import { tuneWeapon } from "./sim.js";
import { sound } from "./audio.js";
const smooth = (t) => {
  const a = Math.min(1, Math.max(0, t));
  return a * a * (3 - 2 * a);
};
const rigs = new WeakMap();
export function animateReload(root, p, first = false, stroke = 0) {
  let rig = rigs.get(root);
  if (!rig) {
    rig = { last: 0 };
    for (const key of ["Magazine", "Cover", "Bolt", "Belt", "SupportArm"]) {
      const o = root.getObjectByName(key);
      if (o) rig[key] = { o, p: o.position.clone(), r: o.rotation.clone() };
    }
    rigs.set(root, rig);
  }
  root.reloadPose = null;
  if (!p.reload && !rig.last) {
    if (rig.Bolt)
      rig.Bolt.o.position.z =
        rig.Bolt.p.z + [0.041, 0.028, 0.071, 0.051][p.k.w] * stroke;
    return 0;
  }
  const t = p.reload ? Math.max(0, 1 - p.reload / tuneWeapon(p.k).reload) : 0;
  const range = (a, b) => smooth((t - a) / (b - a)),
    hold = (a, b, c, d) => range(a, b) * (1 - range(c, d));
  const empty = p.ammo === 0 || p.k.w >= 2;
  const lift = hold(0, 0.18, 0.83, 1),
    grab = hold(0.07, 0.22, 0.62, 0.73),
    drop = hold(0.22, 0.42, 0.46, 0.62),
    rack = +empty * hold(0.69, 0.79, 0.81, 0.87),
    latch = hold(0.1, 0.25, 0.62, 0.72),
    reach = +empty * hold(0.61, 0.76, 0.83, 0.95);
  // Arc the magazine out to the support side and rock it back into the well.
  const rock = p.k.w === 0 && !p.k.sak;
  const rotate = hold(0.17, 0.33, 0.51, 0.65);
  const seat = hold(0.57, 0.615, 0.625, 0.67);
  const outward = (rock ? 0.089 : 0.065) * drop;
  function move(key, x, y, z, rx = 0, rz = 0) {
    const node = rig[key];
    if (!node) return;
    const { o, p, r } = node;
    o.position.set(p.x + x, p.y + y, p.z + z);
    o.rotation.set(r.x + rx, r.y, r.z + rz);
  }
  move(
    "Magazine",
    -outward,
    -0.226 * drop + 0.012 * seat,
    0.03 * drop,
    (rock ? 0.36 : 0.16) * rotate,
    -0.15 * drop,
  );
  move(
    "Belt",
    -outward,
    -0.226 * drop + 0.012 * seat,
    0.03 * drop,
    (rock ? 0.36 : 0.16) * rotate,
    -0.15 * drop,
  );
  move("Cover", 0, 0, 0, -1.25 * latch);
  move("Bolt", 0, 0, 0.073 * rack);
  move(
    "SupportArm",
    -outward - 0.03 * reach,
    -0.092 * grab - 0.226 * drop + 0.058 * reach + 0.012 * seat,
    0.18 * grab + 0.249 * reach + 0.073 * rack,
    0.1 * rotate,
    -0.085 * rotate,
  );
  if (root.grips) {
    const n = root.grips.nodes;
    // Follow the actual moving part in weapon space, including the AK magazine arc.
    const mag = root.worldToLocal(
      n.MagazineSocket.getWorldPosition(n.MagazineSocket.position.clone()),
    );
    mag.x -= 0.032;
    mag.z += 0.064;
    mag.y += 0.005;
    const handle = n.RightHandGrip.position
      .clone()
      .set(-0.044, 0.065, 0.02 + 0.073 * rack);
    if (rig.Bolt?.o.geometry) {
      const bolt = rig.Bolt.o;
      if (!bolt.geometry.boundingBox) bolt.geometry.computeBoundingBox();
      bolt.geometry.boundingBox.getCenter(handle);
      root.worldToLocal(bolt.localToWorld(handle));
      handle.x -= 0.039;
      handle.z += 0.066;
    }
    const target = n.LeftHandGrip.position.clone();
    target.x -= 0.027;
    target.y += 0.007;
    target.z += 0.064;
    target.lerp(mag, grab).lerp(handle, reach);
    root.reloadPose = { point: target, amount: 1, grab };
    if (rig.SupportArm) {
      const v = rig.SupportArm.o.position;
      rig.SupportArm.o.rotation.set(0, 0, 0);
      v.copy(target).sub(n.LeftHandGrip.position);
      v.x += 0.027;
      v.y -= 0.007;
      v.z -= 0.064;
    }
  }
  if (first && t > rig.last)
    for (const [mark, key] of [
      [0.22, "eject"],
      [0.62, "insert"],
      [0.81, "rack"],
    ])
      if ((key !== "rack" || empty) && rig.last < mark && t >= mark) sound(key);
  rig.last = t;
  return lift;
}
