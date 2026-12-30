import { clone } from "three/addons/utils/SkeletonUtils.js";

import * as T from "three";
import { loadAndNormalizeModel, equipped } from "./src/assets.js";
import { carry, arms } from "./src/grips.js";
import { attachmentPack } from "./src/fittings.js";
import { animateReload } from "./src/reload.js";
import { kit, tuneWeapon } from "./src/sim.js";

window.run = async function (capture = false) {
  const names = [
    "soldier",
    "nikto",
    "velikan",
    "ar",
    "sak",
    "smg",
    "sniper",
    "lmg",
    "minimi",
  ];
  const all = await Promise.all(
    names.map((n, i) =>
      loadAndNormalizeModel(
        "./assets/" + n + ".glb",
        ASSET_MANIFEST[n].target,
        "auto",
        i < 3 ? "actor" : "weapon",
      ),
    ),
  );
  const parts = await attachmentPack(
    await (await fetch("./assets/attachments.glb")).arrayBuffer(),
  );
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(32, 1, 0.008, 20),
    r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  const light = new T.DirectionalLight(0xfff7e9, 2);
  light.position.set(2, 4, -4);
  scene.background = new T.Color(0x747e88);
  scene.add(light, new T.HemisphereLight(0xffffff, 0xc5cbd5, 2.1));
  const canvas = document.createElement("canvas"),
    ctx = canvas.getContext("2d");
  canvas.width = 1500;
  canvas.height = 1170;
  const info = [];
  let weighted = 0,
    cycles = 0,
    contacts = 0,
    maxCenterError = 0;
  function assertWeights(root) {
    const fingers = new Set();
    root.traverse((m) => {
      if (!m.isSkinnedMesh) return;
      const a = m.geometry.attributes;
      for (let i = 0; i < a.position.count; i++) {
        if (!a.thread?.getW(i)) continue;
        let sum = 0;
        for (let j = 0; j < 4; j++) {
          const weight = a.skinWeight.getComponent(i, j);
          sum += weight;
          const node = m.skeleton.bones[a.skinIndex.getComponent(i, j)];
          if (
            weight > 0.001 &&
            /Digit|Thumb|PIP|DIP|Opposition/.test(node?.name)
          )
            fingers.add(node.name);
        }
        if (!Number.isFinite(sum) || Math.abs(sum - 1) > 0.005)
          throw Error("Vertex weights " + i + " sum to " + sum);
        weighted++;
      }
    });
    if (fingers.size !== 28)
      throw Error("Missing glove joints " + fingers.size);
  }
  function verifyGrip(root, actor) {
    const rig = arms(root);
    for (let i = 0; i < 6; i++) {
      const k = {
        ...kit(),
        w: [0, 0, 1, 2, 3, 3][i],
        sak: +(i === 1),
        minimi: +(i === 5),
        operator: actor,
      };
      for (const afg of [true, false]) {
        k.mods[1] = afg;
        const gun = equipped(all[i + 3], k, false, parts);
        for (const ammo of [0, 3]) {
          const p = { k, ammo, ads: 0, reload: 0 };
          const rightAction = [0, 1, 3].includes(i);
          for (const t of [0, 0.14, 0.29, 0.44, 0.55, 0.71, 0.8, 0.94, 1]) {
            p.reload = t > 0 ? (1 - t) * tuneWeapon(k).reload : 0;
            const lift = animateReload(gun, p);
            carry(root, gun, p, 0, lift);
            if (!Number.isFinite(gun.fitError) || gun.fitError > 0.001)
              throw Error("Invalid wrist in " + names[i + 3] + " " + t);
            if (t === 0.8 && (!ammo || k.w >= 2)) {
              const move = rightAction
                ? gun.reloadPose.charge
                : gun.reloadPose.reach;
              if (move < 0.99)
                throw Error("Handle out of reach " + names[i + 3]);
            }
            if (t === 0 || t === 1) {
              for (const [side, bone] of [
                ["Left", rig.left],
                ["Right", rig.right],
              ]) {
                const center = bone.hand
                  .getObjectByName(side + "Palm")
                  .getWorldPosition(new T.Vector3());
                const target = gun.grips.nodes[
                  side + "HandGrip"
                ].getWorldPosition(new T.Vector3());
                const error = center.distanceTo(target);
                if (!Number.isFinite(error) || error > 0.001)
                  throw Error("Palm outside socket " + error);
                maxCenterError = Math.max(error, maxCenterError);
                contacts++;
              }
            }
          }
          cycles++;
        }
        gun.removeFromParent();
      }
    }
  }
  for (let j = 0; j < 3; j++) {
    const { clips } = all[j],
      root = clone(all[j].root),
      mix = new T.AnimationMixer(root);
    scene.add(root);
    r.setSize(500, 390);
    cam.aspect = 500 / 390;
    cam.fov = 27;
    cam.updateProjectionMatrix();
    mix.clipAction(clips.idle).play();
    mix.update(0.07);
    root.updateMatrixWorld(true);
    assertWeights(root);
    verifyGrip(root, j);
    for (let i = 0; capture && i < 3; i++) {
      const idx = i === 0 ? 0 : 2 * j + i - 1;
      const k = {
        ...kit(),
        w: [0, 0, 1, 2, 3, 3][idx],
        sak: +(idx === 1),
        minimi: +(idx === 5),
        operator: j,
      };
      k.mods[1] = i === 2;
      const gun = equipped(all[idx + 3], k, false, parts);
      const p = { k, ammo: 0, reload: 0, ads: 0 };
      const t = i === 2 ? 0.325 : 0;
      p.reload = t ? (1 - t) * tuneWeapon(k).reload : 0;
      root.updateMatrixWorld(true);
      const tilt = animateReload(gun, p);
      carry(root, gun, p, 0, tilt);
      const aim = gun.localToWorld(
        new T.Vector3(0, i === 2 ? -0.045 : 0, -0.125),
      );
      const angle = [0.6, -1.13, 0.96][i];
      cam.position
        .set(Math.sin(angle), 0.097, -Math.cos(angle))
        .multiplyScalar(i === 2 ? 1.28 : 1)
        .add(aim);
      cam.lookAt(aim);
      r.render(scene, cam);
      ctx.drawImage(r.domElement, 500 * i, 390 * j);
      if (!Number.isFinite(gun.fitError) || gun.fitError > 0.001)
        throw Error("Grip IK failed " + gun.fitError);
      info.push([
        names[j],
        names[idx + 3],
        gun.fitError,
        r.info.render.triangles,
      ]);
      gun.removeFromParent();
    }
    scene.remove(root);
  }
  return {
    pictures: capture
      ? [canvas.toDataURL("image/jpeg", 0.98).split(",")[1]]
      : [],
    info,
    cycles,
    weighted,
    contacts,
    maxCenterError,
  };
};
