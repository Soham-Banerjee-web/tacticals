import * as T from "three";
import { View } from "./src/render.js";
import { kit, tuneWeapon } from "./src/sim.js";
import { loadAndNormalizeModel } from "./src/assets.js";
import { attachmentPack } from "./src/fittings.js";
import { nearCover } from "./src/presentation.js";
import { alignmentError } from "./src/alignment.js";

window.run = async function (capture, onlyCapture = false) {
  const names = ["ar", "sak", "smg", "sniper", "lmg", "minimi"];
  const guns = await Promise.all(
    names.map((key) =>
      loadAndNormalizeModel(
        "./assets/" + key + ".glb",
        ASSET_MANIFEST[key].target,
        "auto",
        "weapon",
      ),
    ),
  );
  for (const model of guns) {
    const weapon = new T.Group();
    weapon.userData.muzzle = model.muzzle.clone();
    const eye = { x: 0, y: 1.6, z: 0 };
    const actor = { yaw: 0, pitch: 0, ads: 0, sprint: 0 };
    const panel = { x: 0, base: 0, z: -0.3, w: 1, h: 2, d: 0.08 };
    const world = { id: 4, boxes: [panel] };
    const state = {};
    const approach = () => {
      weapon.rotation.set(0, 0, 0);
      weapon.position.set(0, 0, 0);
      nearCover(world, actor, eye, weapon, state, 1 / 60);
    };
    for (let i = 0; i < 20; i++) approach();
    if (!(weapon.position.z > 0.1 && weapon.rotation.x > 0.6))
      throw Error("Did not clear close cover");
    actor.ads = 1;
    approach();
    if (weapon.position.length() || weapon.quaternion.angleTo(new T.Quaternion()) > 1e-6)
      throw Error("Cover moved the ADS axis");
    actor.ads = 0;
    panel.z = -3;
    for (let i = 0; i < 60; i++) approach();
    if (!(state.near < 0.0001)) throw Error("Stuck near cover");
    panel.x = 0.135;
    panel.w = 0.04;
    panel.z = -0.3;
    approach();
    if (!(state.near > 0.12)) throw Error("Shoulder clearance missed edge");
  }
  const models = Object.fromEntries(names.map((k, i) => [k, guns[i]]));
  models.attachments = await attachmentPack(
    await (await fetch("./assets/attachments.glb")).arrayBuffer(),
  );
  const rig = Object.create(View.prototype);
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(58, 16 / 9, 0.008, 10);
  const renderer = capture
    ? new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
    : null;
  const canvas = document.createElement("canvas"),
    ctx = canvas.getContext("2d");
  const shots = [0, 9, 20, 37, 52, 68, 79, 93];
  const width = 320,
    height = 180;
  canvas.width = width * shots.length;
  canvas.height = height * 6;
  renderer?.setSize(width, height);
  const keyLight = new T.DirectionalLight(0xffdfc3, 3.3),
    fill = new T.DirectionalLight(0xbfdeff, 2.55);
  keyLight.position.set(-2, 3, -1);
  fill.position.set(1, 3, 1);
  scene.background = new T.Color(0x919da9);
  scene.add(keyLight, fill, new T.HemisphereLight(0xcde1ff, 0xe0b78e, 0.85));
  document.body.innerHTML = '<div id="scope"></div>';
  const noop = () => {};
  Object.assign(rig, {
    cam: cam.clone(),
    stage: scene,
    handcam: cam,
    world: { update: noop },
    effects: noop,
    drawWorld: noop,
    shotLight: noop,
    assets: { models },
    units: [],
    crowd: { actors: [], start: noop, finish: noop },
    objectives: [],
    instances: [],
    knife: new T.Object3D(),
    flame: new T.Sprite(),
    shadows: { instanceMatrix: {} },
    kick: 0,
    shake: 0,
    config: { bob: 100, shake: 100, motion: 100, fov: 76 },
    r: {
      info: { reset: noop },
      clear: noop,
      clearDepth: noop,
      render: (s, c) => s.updateMatrixWorld(true),
    },
  });
  const pictures = [];
  const counts = {
    frames: 0,
    arms: 0,
    endLeaks: 0,
    maxReach: 0,
    minReach: 2,
    adsError: 0,
    worst: 0,
  };
  for (let i = 0; i < 6; i++) {
    for (const grip of onlyCapture ? [i % 2] : [0, 1]) {
      const k = {
        ...kit(),
        w: [0, 0, 1, 2, 3, 3][i],
        sak: +(i === 1),
        minimi: +(i === 5),
        operator: i % 3,
        optic: 1,
      };
      k.mods[0] = true;
      k.mods[1] = !!grip;
      k.mods[2] = grip === 1;
      const p = {
        k,
        ammo: 0,
        h: 1.8,
        yaw: 0,
        pitch: 0,
        motion: 0,
        pose: 0,
        seq: 0,
        x: 0,
        z: 0,
        y: 0,
        hp: 100,
        roll: 0,
        ads: 0,
        dip: 0,
        sprint: 0,
        slash: 0,
        streak: 0,
      };
      rig.handMotion = undefined;
      for (const shape of onlyCapture
        ? [16 / 9]
        : [9 / 16, 4 / 3, 16 / 9, 20 / 9]) {
        cam.aspect = shape;
        for (let j = 0; j < (onlyCapture ? 101 : 160); j++) {
          const u = j / 100;
          p.yaw = 0.068 * Math.sin(u * 18);
          p.pitch = 0.038 * Math.sin(u * 17);
          p.motion = +(shape !== 16 / 9 || j >= 101);
          p.seq = u * 19;
          p.reload = j > 0 && j < 100 ? (1 - u) * tuneWeapon(k).reload : 0;
          p.ads = j < 101 ? 0 : j < 124 ? Math.min(1, (j - 101) / 9) : 0;
          p.sprint = +(j > 124 && j < 139);
          p.slide = +(j > 138 && j < 149);
          p.vault = j > 149 ? 0.5 : 0;
          rig.play(
            { players: [p], t: j / 60, m: { boxes: [], id: 4 } },
            0,
            j / 60,
            1 / 60,
          );
          counts.frames++;
          const g = rig.held;
          if (p.ads === 1)
            counts.adsError = Math.max(counts.adsError, alignmentError(g, cam));
          for (const arm of g.children) {
            if (!arm.sleeve) continue;
            const { joint, side } = arm.sleeve;
            const wrist = joint.getWorldPosition(new T.Vector3());
            counts.arms++;
            const base = new T.Vector3(side * 0.211, -0.204, 0.126);
            counts.maxReach = Math.max(counts.maxReach, wrist.distanceTo(base));
            counts.minReach = Math.min(counts.minReach, wrist.distanceTo(base));
            const tip = arm.skeleton
              .getBoneByName("ShoulderSeam")
              .getWorldPosition(new T.Vector3());
            if (!tip.toArray().every(Number.isFinite))
              throw Error("Nonfinite transform");
            const radius = 0.093;
            const margin = Math.max(
              tip.z + cam.near - radius,
              Math.abs(tip.y) + tip.z * 0.555 - radius * 1.15,
              Math.abs(tip.x) +
                tip.z * 0.555 * shape -
                radius * Math.hypot(1, 0.555 * shape),
            );
            if (margin < 0) {
              counts.endLeaks++;
              counts.worst = Math.min(counts.worst, margin);
            }
          }
          if (
            capture &&
            shape === 16 / 9 &&
            grip === i % 2 &&
            shots.includes(j)
          ) {
            renderer.render(scene, cam);
            ctx.drawImage(
              renderer.domElement,
              width * shots.indexOf(j),
              height * i,
            );
          }
        }
      }
    }
  }
  if (capture)
    pictures.push(canvas.toDataURL("image/jpeg", 0.94).split(",")[1]);
  return { pictures, ...counts };
};
