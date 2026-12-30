import { stride, restoreLegs } from "./src/stride.js";
import { anatomy, restore, animateBody } from "./src/motion.js";
import * as T from "three";
import { loadAndNormalizeModel, equipped, gunKey } from "./src/assets.js";

import { attachmentPack } from "./src/fittings.js";
import { animateReload, animateHands } from "./src/reload.js";
import { kit, tuneWeapon } from "./src/sim.js";

window.run = async function (capture) {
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
  let groupsUsed = 0,
    turnSamples = 0;
  for (let i = 0; i < 3; i++) {
    const { root: g, clips } = all[i];
    const mix = new T.AnimationMixer(g);
    mix.clipAction(clips.idle).play();
    const actor = { g, body: g, rig: anatomy(g) };
    const p = { y: 0, grounded: true, pose: 0, sprint: 0 };
    let feet = 0;
    for (let frame = 0; frame < 120; frame++) {
      restoreLegs(actor);
      restore(actor.rig);
      mix.update(1 / 60);
      animateBody(actor.rig, null, null, frame / 60, 1 / 60, false);
      g.rotation.y = Math.PI * Math.min(frame / 74, 1);
      stride(actor, p, { id: 4, boxes: [] }, 1 / 60, 0, 0);
      for (let j = 0; j < 2; j++) {
        const leg = actor.gait.legs[j];
        if (!Number.isFinite(leg.error) || leg.error > 0.005)
          throw Error("Bad ankle " + names[i] + " " + frame + " " + leg.error);
        if (leg.lift > 0.03) feet |= 1 << j;
      }
      turnSamples++;
    }
    if (feet !== 3) throw Error("One or both boots failed to step");

    all[i].root.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      const weights = o.geometry.attributes.skinWeight;
      const ix = o.geometry.attributes.skinIndex;
      const groups = new Set();
      for (let j = 0; j < ix.count; j++) {
        for (let s = 0; s < 4; s++)
          if (weights.getComponent(j, s) > 0.001)
            groups.add(o.skeleton.bones[ix.getComponent(j, s)].name);
      }
      const count = Array.from(groups).filter((b) =>
        /Digit|Thumb/.test(b),
      ).length;
      if (count !== 10)
        throw Error(names[i] + " has " + count + " weighted glove groups");
      groupsUsed += count;
    });
  }
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 1164;
  const ctx = canvas.getContext("2d");
  const pictures = [];
  const camW = 300,
    camH = 194;
  r.setSize(camW, camH);
  cam.fov = 58;
  cam.aspect = camW / camH;
  cam.updateProjectionMatrix();
  let samples = 0;
  for (let i = 0; i < 6; i++) {
    const k = {
      ...kit(),
      w: [0, 0, 1, 2, 3, 3][i],
      sak: +(i === 1),
      minimi: +(i === 5),
      skin: i % 2 === 0 ? 4 : 0,
      operator: i % 3,
    };
    k.mods[1] = i % 2 === 1;
    const gun = equipped(all[i + 3], k, true, parts);
    scene.add(gun);
    for (let j = 0; j < 101; j++) {
      const p = {
        k,
        ads: 0,
        ammo: 0,
        streak: 2,
        reload: j === 0 ? 0 : (1 - j / 100) * tuneWeapon(k).reload,
      };
      const lift = animateReload(gun, p, true, 0);
      gun.position.set(
        0.178 - 0.035 * lift,
        -0.246 + 0.144 * lift,
        -0.372 - 0.157 * lift,
      );
      gun.rotation.set(
        0.048 + 0.265 * lift,
        0.118 + 0.31 * lift,
        -0.065 - 0.51 * lift,
      );
      animateHands(gun, p, j / 60, 1 / 60, 0, 0, 0, 1);
      gun.updateMatrixWorld(true);
      gun.traverse((m) => {
        if (!m.matrixWorld.elements.every(Number.isFinite))
          throw Error("Nonfinite " + m.name);
      });
      const col = [0, 27, 53, 78].indexOf(j);
      if (col === 0 || (capture && col >= 0)) {
        r.render(scene, cam);
        ctx.drawImage(r.domElement, col * camW, i * camH);
      }
      samples++;
    }
    scene.remove(gun);
  }
  if (capture) pictures.push(canvas.toDataURL("image/jpeg", 0.9).split(",")[1]);
  return { pictures, samples, groupsUsed, turnSamples };
};
