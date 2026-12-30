import * as T from "three";
import { KitBatch } from "./models.js";
import {
  articulatedGlove,
  assignHandWeights,
  articulate,
  wristOffset,
  handBasis,
} from "./gauntlet.js";

// Source packs contain a one-bone mitten on each wrist. Keep the authored
// body, sleeves and clips. Replace only the glove faces and join the new
// hand data into the same indexed skin. No separate hand draws or mixers.
export function rigGloves(mesh, operator) {
  const old = mesh.skeleton,
    geo = mesh.geometry;
  const { position, skinIndex, skinWeight } = geo.attributes;
  if (!old || !skinIndex || !skinWeight || !geo.index || geo.userData.gloves)
    return;
  const joints = old.bones.slice(),
    inv = old.boneInverses.map((m) => m.clone());
  const sides = [-1, 1].map((side) => {
    const label = side < 0 ? "Left" : "Right";
    const hand = joints.findIndex((b) => b.name === label + "Hand");
    return { side, hand, label };
  });
  if (
    joints.length + 36 > 255 ||
    sides.some(
      ({ hand }) => hand < 0 || joints[hand].children.some((b) => b.isBone),
    )
  )
    return;
  let count = position.count;
  const index = [],
    source = geo.index.array;
  const isHand = (i) =>
    skinIndex.getX(i) === sides[0].hand || skinIndex.getX(i) === sides[1].hand;
  for (let i = 0; i < source.length; i += 3) {
    const a = source[i],
      b = source[i + 1],
      c = source[i + 2];
    if (!isHand(a) && !isHand(b) && !isHand(c)) index.push(a, b, c);
  }
  const inserts = [];
  for (const { side, hand, label } of sides) {
    const b = new KitBatch(),
      origin = new T.Vector3();
    const variant = ["soldier", "nikto", "velikan"].indexOf(operator);
    const { bones, owners, sleeve } = articulatedGlove(
      b,
      origin,
      side,
      variant,
      false,
    );
    const frame = new T.Bone();
    frame.name = label + "Contact";
    frame.quaternion.copy(handBasis(side)).invert();
    frame.position
      .copy(wristOffset(side))
      .negate()
      .applyQuaternion(frame.quaternion);
    frame.add(bones[0], bones[sleeve]);
    joints[hand].add(frame);
    frame.updateMatrix();
    const bind = inv[hand].clone().invert().multiply(frame.matrix);
    const mat = mesh.bindMatrix.clone().invert().multiply(bind);
    const remap = [];
    for (const bone of bones) {
      let local = bind.clone();
      for (let node = bone; node !== frame; node = node.parent) {
        // Bind locals have no rotation or scale below the wrist frame.
        const m = new T.Matrix4().makeTranslation(
          node.position.x,
          node.position.y,
          node.position.z,
        );
        local.multiply(m);
      }
      remap.push(joints.length);
      joints.push(bone);
      inv.push(local.invert());
    }
    // Weld the indexed insert, preserving separate normals and influences.
    b.a.forEach((part, n) => {
      part.applyMatrix4(mat);
      const a = part.attributes;
      const key = new Map();
      for (let i = 0; i < a.position.count; i++) {
        const v = [
          a.position.getX(i),
          a.position.getY(i),
          a.position.getZ(i),
          a.normal.getX(i),
          a.normal.getY(i),
          a.normal.getZ(i),
        ].join("/");
        let id = key.get(v);
        if (id === undefined) {
          id = count++;
          key.set(v, id);
          inserts.push({ id, n, i, a, remap, owners });
        }
        index.push(id);
      }
      part.dispose();
    });
  }
  const data = {};
  for (const [key, source] of Object.entries(geo.attributes)) {
    const array = new source.array.constructor(count * source.itemSize);
    array.set(source.array);
    const attr = new T.BufferAttribute(
      array,
      source.itemSize,
      source.normalized,
    );
    data[key] = attr;
    geo.setAttribute(key, attr);
  }
  const colors = new Uint8Array(count * 4);
  const jointIds = new Uint16Array(4),
    blend = new Float32Array(4);
  for (const { id, n, i, a, remap, owners } of inserts) {
    for (const k of ["position", "normal", "uv"]) data[k].copyAt(id, a[k], i);
    jointIds.fill(0);
    blend.fill(0);
    assignHandWeights(owners, n, i, jointIds, blend, 0, remap);
    data.skinIndex.setXYZW(id, ...jointIds);
    // Packed atlases use normalized byte weights. The attribute setter
    // encodes the floating point influence into the correct storage type.
    data.skinWeight.setXYZW(id, ...blend);
    for (let d = 0; d < 3; d++)
      colors[id * 4 + d] = Math.round(255 * a.color.getComponent(i, d));
    colors[id * 4 + 3] = 255;
  }
  geo.setAttribute("thread", new T.Uint8BufferAttribute(colors, 4, true));
  geo.setIndex(index);
  geo.userData.gloves = true;
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  mesh.bind(new T.Skeleton(joints, inv), mesh.bindMatrix);
  old.dispose();
}

// Undo the wrist's rest orientation in the same frame as the IK solver.
// Keep the glove centred on the selected contact as the wrist rolls.
export function flexGlove(arm, gun, weapon, wrist, kick, adjust = 0) {
  const side = arm.hand.name === "RightHand" ? 1 : -1;
  const frame = (arm.contact ??= arm.hand.children.find((n) =>
    n.name.endsWith("Contact"),
  ));
  if (!frame) return;
  // The actors have different rest heights and the breathing layer
  // scales the chest. Cancel their inherited nonuniform scale here, so
  // the cuff stays on the wrist and the palm tracks its contact in metres.
  frame.matrixAutoUpdate = false;
  const offset = wrist.clone().sub(wristOffset(side));
  const shift = (arm.contactShift ??= new T.Matrix4());
  frame.matrix
    .copy(arm.hand.matrixWorld)
    .invert()
    .multiply(weapon)
    .multiply(shift.makeTranslation(offset.x, offset.y, offset.z));
  frame.matrixWorldNeedsUpdate = true;
  articulate(frame.children[0], side, gun.grips, gun.reloadPose, kick, adjust);
  frame.updateWorldMatrix(false, true);
}
