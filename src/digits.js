import {
  Euler,
  Quaternion,
  Bone,
  Matrix4,
  Vector3,
  Skeleton,
  MathUtils,
} from "three";

// The packed operator atlases have one rigid hand weight, unlike common
// Mixamo armatures. Add five small flexion groups per glove. This is a
// soft deformation of the supplied mitt, not a replacement mesh.
export function rigGloves(mesh, operator) {
  const old = mesh.skeleton,
    geo = mesh.geometry;
  const { position, skinIndex, skinWeight } = geo.attributes;
  if (!old || !skinIndex || !skinWeight || geo.userData.gloves) return;
  const joints = old.bones.slice(),
    inv = old.boneInverses.map((x) => x.clone());
  if (joints.length + 10 > 255) return;
  for (const side of ["Left", "Right"]) {
    const hand = old.bones.findIndex((b) => b.name === side + "Hand");
    if (hand < 0 || old.bones[hand].children.some((c) => c.isBone)) continue;
    const sign = side === "Left" ? -1 : 1;
    const pts = [];
    for (let i = 0; i < position.count; i++) {
      if (skinIndex.getX(i) !== hand || skinWeight.getX(i) < 0.96) continue;
      const point = new Vector3()
        .fromBufferAttribute(position, i)
        .applyMatrix4(mesh.bindMatrix)
        .applyMatrix4(old.boneInverses[hand]);
      // Leave cuffs and palm untouched. Coordinates are in wrist rest space.
      if (point.y < -0.018) pts.push({ i, point });
    }
    if (pts.length < 16) continue;
    const distal = pts.filter(({ point }) => point.y < -0.072);
    if (distal.length < 4) continue;
    const center = distal
      .reduce((v, p) => v.add(p.point), new Vector3())
      .divideScalar(distal.length);
    const handSlice = pts.filter(({ point }) => point.y > -0.104);
    if (handSlice.length < 2) continue;
    const inner = Math.max(...handSlice.map(({ point }) => -sign * point.x));
    const outer = Math.min(...handSlice.map(({ point }) => -sign * point.x));
    const tendon = inner - Math.min(0.032, (inner - outer) * 0.29);
    const groups = Array.from({ length: 5 }, () => []);
    // The legacy atlas used a relaxed, open palm. Pre-bend its distal
    // rows in socket space so the tips curl back around each contact
    // surface, leaving the cuff and original joint transforms untouched.
    const dominant = side === "Right";
    const tension =
      operator === "soldier" ? 0.78 : operator === "nikto" ? 0.49 : 0.58;
    const neutral = new Quaternion().setFromEuler(
      dominant ? new Euler(1.34, -0.21, -0.15) : new Euler(1.37, 0.24, 0.44),
    );
    const reverse = neutral.clone().invert();
    const wrist = dominant
      ? new Vector3(0.033, 0.014, 0.075)
      : new Vector3(-0.03, 0.017, 0.072);
    const toVertex = mesh.bindMatrix
      .clone()
      .invert()
      .multiply(inv[hand].clone().invert());
    for (const { i, point: q } of pts) {
      const thumb = -sign * q.x > tendon && q.y > -0.104;
      const finger = thumb
        ? 4
        : MathUtils.clamp(Math.floor(2 + (q.z - center.z) / 0.022), 0, 3);
      const w = thumb
        ? MathUtils.smoothstep(-sign * q.x, tendon, inner)
        : MathUtils.smoothstep(-q.y, 0.049, 0.118);
      if (w > 0.001) groups[finger].push({ i, w });
      const contact = q.clone().applyQuaternion(neutral).add(wrist);
      const t = MathUtils.smoothstep(-q.y, 0.056, 0.157);
      if (dominant) {
        const loop = MathUtils.smoothstep(-q.y, 0.098, 0.165);
        // Preserve a longer reach for the index finger on the trigger.
        const index = MathUtils.smoothstep(contact.y, 0.009, 0.028);
        contact.x -= 0.035 * t * (1 - 0.44 * index);
        contact.z += (0.016 * t + 0.045 * loop) * (1 - 0.48 * index);
        contact.y -= 0.009 * w;
      } else {
        const turn = MathUtils.smoothstep(-q.y, 0.104, 0.151);
        const top = MathUtils.smoothstep(contact.y, 0.01, 0.06);
        const pad = MathUtils.smoothstep(-q.y, 0.018, 0.084);
        contact.x -= 0.017 * pad + 0.013 * turn;
        contact.y +=
          (0.023 * turn - 0.011 * pad) * (1 - top) - 0.053 * top * pad;
        contact.z += 0.018 * t;
      }
      const neutralPoint = q.clone().applyQuaternion(neutral).add(wrist);
      contact.lerp(neutralPoint, 1 - tension);
      contact.sub(wrist).applyQuaternion(reverse).applyMatrix4(toVertex);
      position.setXYZ(i, contact.x, contact.y, contact.z);
    }
    const base = inv[hand].clone().invert();
    for (let j = 0; j < groups.length; j++) {
      const b = new Bone();
      b.name = side + (j === 4 ? "Thumb" : "Digit" + (j + 1));
      b.position.set(
        j === 4 ? -sign * tendon : center.x,
        j === 4 ? -0.043 : -0.065,
        center.z + (j === 4 ? 0 : (j - 1.5) * 0.022),
      );
      old.bones[hand].add(b);
      b.updateMatrix();
      const n = joints.length;
      joints.push(b);
      inv.push(new Matrix4().multiplyMatrices(base, b.matrix).invert());
      for (const { i, w } of groups[j]) {
        skinIndex.setXYZW(i, hand, n, 0, 0);
        skinWeight.setXYZW(i, 1 - w, w, 0, 0);
      }
    }
  }
  if (joints.length === old.bones.length) return;
  position.needsUpdate = true;
  geo.userData.gloves = true;
  skinIndex.needsUpdate = skinWeight.needsUpdate = true;
  mesh.bind(new Skeleton(joints, inv), mesh.bindMatrix);
  old.dispose();
}
export function flexGlove(arm, gun, kick) {
  const side = arm.hand.name === "RightHand" ? 1 : -1;
  const fingers = (arm.digits ??= arm.hand.children.filter((n) =>
    /^(Left|Right)(Digit\d|Thumb)$/.test(n.name),
  ));
  if (fingers.length !== 5) return;
  const grip = gun.grips;
  const release = side === 1 ? 0 : gun.reloadPose?.open || 0;
  for (let j = 0; j < 5; j++) {
    const pull = side === 1 && j === 0 ? kick * 0.2 : 0;
    const curl =
      side === 1
        ? 0.045 + grip.rake * 0.23
        : (grip.afg ? 0.114 : 0.045) - release * 0.24;
    fingers[j].rotation.z = side * (j === 4 ? curl * 0.64 : -curl - pull);
  }
}
